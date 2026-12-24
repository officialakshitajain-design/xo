package app.xo.assistant;

import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.provider.AlarmClock;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.Calendar;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The only door between XO's screens and the phone. `act` is reached only through the
 * permission gate. Everything is checked again here, so the page can ask for these few
 * things and nothing else.
 */
public class Bridge {
    private final MainActivity activity;

    Bridge(MainActivity activity) {
        this.activity = activity;
    }

    private interface Work {
        Object run() throws Exception;
    }

    /** Exceptions cannot cross to the page, so every answer is {value} or {error}. */
    private String answer(String secret, Work work) {
        JSONObject reply = new JSONObject();
        try {
            try {
                // Android shows this door to every frame in the window. Only XO's own page knows the secret.
                if (!activity.secret.equals(secret)) throw new IllegalArgumentException("Only XO itself can do that.");
                Object value = work.run();
                reply.put("value", value == null ? JSONObject.NULL : value);
            } catch (ActivityNotFoundException e) {
                reply.put("error", "This phone has no app for that.");
            } catch (IllegalArgumentException e) {
                reply.put("error", e.getMessage());
            } catch (Exception e) {
                reply.put("error", "The phone could not do that. " + e.getMessage());
            }
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
        return reply.toString();
    }

    @JavascriptInterface
    public String act(String secret, String what, String details) {
        return answer(secret, () -> {
            JSONObject d = new JSONObject(details);
            switch (what) {
                case "link": openLink(d.getString("link")); break;
                case "app": openApp(d.getString("package"), d.optString("link"), d.optString("name")); break;
                case "copy": copy(d.getString("text")); break;
                case "alarm": setAlarm(d.getString("title"), d.getLong("at")); break;
                case "schedule": schedule(d); break;
                case "file": receiveFile(d); break;
                default: throw new IllegalArgumentException("XO does not know that action.");
            }
            return null;
        });
    }

    @JavascriptInterface
    public String apps(String secret) {
        return answer(secret, () -> {
            JSONArray list = new JSONArray();
            Set<String> seen = new HashSet<>();
            Intent launcher = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
            List<ResolveInfo> found = activity.getPackageManager().queryIntentActivities(launcher, 0);
            for (ResolveInfo info : found) {
                String id = info.activityInfo.packageName;
                if (id.equals(activity.getPackageName()) || !seen.add(id)) continue;
                list.put(new JSONObject().put("package", id).put("name", String.valueOf(info.loadLabel(activity.getPackageManager()))));
            }
            return list;
        });
    }

    @JavascriptInterface
    public String upcoming(String secret) {
        return answer(secret, () -> new Schedule(activity).list());
    }

    @JavascriptInterface
    public String cancel(String secret, String id) {
        return answer(secret, () -> {
            new Schedule(activity).cancel(id);
            return null;
        });
    }

    @JavascriptInterface
    public String listen(String secret) {
        return answer(secret, () -> {
            activity.runOnUiThread(activity::listen);
            return null;
        });
    }

    @JavascriptInterface
    public String openAppSettings(String secret) {
        return answer(secret, () -> {
            activity.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + activity.getPackageName())));
            return null;
        });
    }

    @JavascriptInterface
    public String ready(String secret) {
        return answer(secret, activity::takeWaiting);
    }

    private void openLink(String link) {
        Uri uri = Uri.parse(link);
        if ("tel".equals(uri.getScheme())) activity.startActivity(new Intent(Intent.ACTION_DIAL, uri)); // opens the dialler, never calls
        else if ("https".equals(uri.getScheme())) activity.startActivity(new Intent(Intent.ACTION_VIEW, uri));
        else throw new IllegalArgumentException("XO does not open that kind of link.");
    }

    private void openApp(String id, String link, String name) {
        Intent launch = id.isEmpty() ? null : activity.getPackageManager().getLaunchIntentForPackage(id);
        if (launch != null) activity.startActivity(launch);
        else if (!link.isEmpty()) openLink(link);
        else throw new IllegalArgumentException(name + " is not on this phone.");
    }

    private void copy(String text) {
        activity.getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("XO task", text));
    }

    private void setAlarm(String title, long at) {
        long ahead = at - System.currentTimeMillis();
        if (ahead <= 0) throw new IllegalArgumentException("That time has already passed.");
        if (ahead >= 86400000L) throw new IllegalArgumentException("The Clock app can only take an alarm for the next 24 hours.");
        Calendar time = Calendar.getInstance();
        time.setTimeInMillis(at);
        activity.startActivity(new Intent(AlarmClock.ACTION_SET_ALARM)
            .putExtra(AlarmClock.EXTRA_HOUR, time.get(Calendar.HOUR_OF_DAY))
            .putExtra(AlarmClock.EXTRA_MINUTES, time.get(Calendar.MINUTE))
            .putExtra(AlarmClock.EXTRA_MESSAGE, title)
            .putExtra(AlarmClock.EXTRA_SKIP_UI, false));
    }

    private void schedule(JSONObject d) throws JSONException {
        String link = d.optString("link");
        if (!link.isEmpty() && !link.startsWith("https://wa.me/")) throw new IllegalArgumentException("XO does not open that kind of link.");
        new Schedule(activity).add(d.getString("type"), d.getString("title"), d.getLong("at"), link);
        activity.runOnUiThread(activity::askToNotify);
    }

    /** A finished video or backup arrives in pieces, then the phone's share screen opens. */
    private void receiveFile(JSONObject d) throws JSONException, IOException {
        String name = d.getString("name").replaceAll("[^A-Za-z0-9 ._-]", "_").replaceAll("^\\.+", "_");
        File folder = new File(activity.getCacheDir(), "shared");
        int index = d.getInt("index");
        if (index == 0) {
            folder.mkdirs();
            File[] old = folder.listFiles();
            if (old != null) for (File f : old) f.delete();
        }
        File file = new File(folder, name);
        try (FileOutputStream out = new FileOutputStream(file, index > 0)) {
            out.write(Base64.decode(d.getString("data"), Base64.DEFAULT));
        }
        if (index + 1 < d.getInt("total")) return;
        Uri uri = new Uri.Builder().scheme("content").authority(SharedFiles.AUTHORITY).appendPath(name).build();
        Intent send = new Intent(Intent.ACTION_SEND).setType(d.optString("type", "application/octet-stream"))
            .putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        send.setClipData(ClipData.newRawUri(name, uri));
        activity.startActivity(Intent.createChooser(send, "Share or save"));
    }
}
