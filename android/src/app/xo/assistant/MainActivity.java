package app.xo.assistant;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognizerIntent;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.UUID;
import org.json.JSONException;
import org.json.JSONObject;

/** Shows XO's own files, packed inside the app. It never loads a web page into this window. */
public class MainActivity extends Activity {
    static final String HOME = "https://appassets.androidplatform.net/";
    private static final int PICK_FILE = 1;
    private static final int HEAR = 2;
    private static final int NOTIFY = 3;

    private WebView web;
    private ValueCallback<Uri[]> filePicked;
    private JSONObject waiting = new JSONObject();
    private boolean pageReady;
    /** Written only into XO's own main page. A frame inside it, such as a prototype, cannot read it. */
    final String secret = UUID.randomUUID().toString();

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        setContentView(web);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new Picker());
        web.addJavascriptInterface(new Bridge(this), "XOPhone");
        read(getIntent());
        web.loadUrl(HOME + "index.html");
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        read(intent);
        if (pageReady) tell(takeWaiting());
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    /** Words shared from another app, or a press of the phone's assistant button. */
    private void read(Intent intent) {
        if (intent == null || (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        try {
            if (Intent.ACTION_ASSIST.equals(intent.getAction())) waiting.put("talk", true);
            String shared = Intent.ACTION_SEND.equals(intent.getAction()) ? intent.getStringExtra(Intent.EXTRA_TEXT) : null;
            if (shared != null) waiting.put("shared", shared.substring(0, Math.min(shared.length(), 4000)));
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    /** The page calls this once it can receive events. */
    JSONObject takeWaiting() {
        pageReady = true;
        JSONObject now = waiting;
        waiting = new JSONObject();
        return now;
    }

    void tell(JSONObject detail) {
        // JSONObject.quote makes a safe string, so spoken or shared words can never become code.
        web.evaluateJavascript("window.dispatchEvent(new CustomEvent('xophone',{detail:JSON.parse(" + JSONObject.quote(detail.toString()) + ")}))", null);
    }

    void tell(String name, String value) {
        try {
            tell(new JSONObject().put(name, value));
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    void listen() {
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-IN")
            .putExtra(RecognizerIntent.EXTRA_PROMPT, "Tell XO what to do");
        if (intent.resolveActivity(getPackageManager()) == null) {
            tell("problem", "This phone has no speech input. You can use the microphone on your keyboard.");
            return;
        }
        startActivityForResult(intent, HEAR);
    }

    void askToNotify() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, NOTIFY);
        }
    }

    @Override
    public void onRequestPermissionsResult(int request, String[] names, int[] results) {
        if (request == NOTIFY && results.length > 0 && results[0] != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            tell("problem", "It is saved, but XO cannot remind you until notifications are allowed. Turn them on in Settings, under Reminders on this phone.");
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request == PICK_FILE && filePicked != null) {
            filePicked.onReceiveValue(pickedFiles(result, data));
            filePicked = null;
        } else if (request == HEAR && result == RESULT_OK && data != null) {
            ArrayList<String> heard = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            if (heard != null && !heard.isEmpty()) tell("heard", heard.get(0));
        }
    }

    /** Android returns several chosen files in a different place than one file. */
    private static Uri[] pickedFiles(int result, Intent data) {
        if (result != RESULT_OK || data == null || data.getClipData() == null) return WebChromeClient.FileChooserParams.parseResult(result, data);
        Uri[] files = new Uri[data.getClipData().getItemCount()];
        for (int i = 0; i < files.length; i++) files[i] = data.getClipData().getItemAt(i).getUri();
        return files;
    }

    private class Picker extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> picked, FileChooserParams params) {
            if (filePicked != null) filePicked.onReceiveValue(null);
            filePicked = picked;
            try {
                Intent pick = params.createIntent();
                if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                startActivityForResult(pick, PICK_FILE);
            } catch (android.content.ActivityNotFoundException e) {
                filePicked = null;
                return false;
            }
            return true;
        }
    }

    private class Pages extends WebViewClient {
        /** Links XO shows, such as the Gemini key page, open in the browser when tapped. */
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            if (!request.isForMainFrame()) return !request.getUrl().toString().equals(HOME + "preview.html"); // a frame never opens anything
            if (request.hasGesture() && "https".equals(request.getUrl().getScheme())) {
                startActivity(new Intent(Intent.ACTION_VIEW, request.getUrl()));
            }
            return true;
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            if (!request.getUrl().toString().startsWith(HOME)) return null;
            String path = request.getUrl().getPath().substring(1);
            try {
                return new WebResourceResponse(type(path), "utf-8", 200, "OK", Collections.singletonMap("Cache-Control", "no-store"), open(path, request.isForMainFrame()));
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
        }
    }

    private InputStream open(String path, boolean main) throws IOException {
        InputStream file = getAssets().open("app/" + path);
        if (!main || !path.equals("index.html")) return file;
        ByteArrayOutputStream all = new ByteArrayOutputStream();
        byte[] part = new byte[8192];
        try (InputStream in = file) {
            for (int n = in.read(part); n > 0; n = in.read(part)) all.write(part, 0, n);
        }
        String page = new String(all.toByteArray(), StandardCharsets.UTF_8);
        return new ByteArrayInputStream(page.replaceFirst("<head>", "<head><meta name=\"xo-phone\" content=\"" + secret + "\">").getBytes(StandardCharsets.UTF_8));
    }

    static String type(String path) {
        String end = path.substring(path.lastIndexOf('.') + 1);
        switch (end) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "svg": return "image/svg+xml";
            case "png": return "image/png";
            case "wasm": return "application/wasm";
            case "woff2": return "font/woff2";
            case "webmanifest": return "application/manifest+json";
            default: return "text/plain";
        }
    }
}
