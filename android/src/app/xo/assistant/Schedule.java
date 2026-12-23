package app.xo.assistant;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import java.util.Iterator;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Reminders and timed messages the person allowed. Kept on the phone, and set again after a restart. */
class Schedule {
    private static final Object LOCK = new Object(); // the screen and the alarm each make their own Schedule
    private final Context context;
    private final SharedPreferences saved;

    Schedule(Context context) {
        this.context = context;
        saved = context.getSharedPreferences("schedule", Context.MODE_PRIVATE);
    }

    void add(String type, String title, long at, String link) throws JSONException {
        if (!type.equals("reminder") && !type.equals("whatsapp")) throw new IllegalArgumentException("XO does not know that action.");
        if (at <= System.currentTimeMillis()) throw new IllegalArgumentException("That time has already passed.");
        String id = UUID.randomUUID().toString();
        JSONObject entry = new JSONObject().put("id", id).put("type", type).put("title", title).put("at", at).put("link", link);
        synchronized (LOCK) {
            save(read().put(id, entry));
        }
        set(id, at);
    }

    JSONArray list() throws JSONException {
        JSONArray list = new JSONArray();
        JSONObject all = read();
        for (Iterator<String> ids = all.keys(); ids.hasNext(); ) list.put(all.getJSONObject(ids.next()));
        return list;
    }

    void cancel(String id) throws JSONException {
        take(id);
        context.getSystemService(AlarmManager.class).cancel(alarm(id));
    }

    /** Removes an entry and returns it, so it can only fire once. Null if it was cancelled. */
    JSONObject take(String id) throws JSONException {
        synchronized (LOCK) {
            JSONObject all = read();
            JSONObject entry = all.optJSONObject(id);
            all.remove(id);
            save(all);
            return entry;
        }
    }

    /** After a restart the phone forgets its alarms. One that was missed fires straight away. */
    void setAll() throws JSONException {
        JSONArray all = list();
        for (int i = 0; i < all.length(); i++) set(all.getJSONObject(i).getString("id"), all.getJSONObject(i).getLong("at"));
    }

    private void set(String id, long at) {
        PendingIntent show = PendingIntent.getActivity(context, 0, new Intent(context, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        context.getSystemService(AlarmManager.class).setAlarmClock(new AlarmManager.AlarmClockInfo(at, show), alarm(id));
    }

    private PendingIntent alarm(String id) {
        Intent intent = new Intent(context, AlarmReceiver.class).setData(Uri.parse("xo:" + id));
        return PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private JSONObject read() throws JSONException {
        return new JSONObject(saved.getString("entries", "{}"));
    }

    private void save(JSONObject all) {
        saved.edit().putString("entries", all.toString()).commit();
    }
}
