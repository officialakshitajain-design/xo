package app.xo.assistant;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import org.json.JSONException;
import org.json.JSONObject;

/** Shows a notification at the time the person chose. It opens nothing until they tap it. */
public class AlarmReceiver extends BroadcastReceiver {
    private static final String CHANNEL = "reminders";

    @Override
    public void onReceive(Context context, Intent intent) {
        try {
            Schedule schedule = new Schedule(context);
            Uri data = intent.getData();
            if (data == null || !"xo".equals(data.getScheme())) {
                schedule.setAll();
                return;
            }
            JSONObject entry = schedule.take(data.getSchemeSpecificPart());
            if (entry != null) notify(context, entry);
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    private void notify(Context context, JSONObject entry) throws JSONException {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL, "Reminders and timed messages", NotificationManager.IMPORTANCE_HIGH));
        boolean message = entry.getString("type").equals("whatsapp");
        String id = entry.getString("id");
        Intent open = message ? new Intent(Intent.ACTION_VIEW, Uri.parse(entry.getString("link"))) : new Intent(context, MainActivity.class);
        PendingIntent tap = PendingIntent.getActivity(context, id.hashCode(), open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE);
        manager.notify(id, 1, new Notification.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.note)
            .setContentTitle(message ? "Time to message " + entry.getString("title") : entry.getString("title"))
            .setContentText(message ? "Tap to open WhatsApp. Your message is filled in." : "Reminder from XO")
            .setCategory(Notification.CATEGORY_REMINDER)
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setContentIntent(tap)
            .setAutoCancel(true)
            .build());
    }
}
