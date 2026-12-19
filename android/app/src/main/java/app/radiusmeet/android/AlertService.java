package app.radiusmeet.android;

import android.app.*;
import android.content.Intent;
import android.os.Build;
import com.google.firebase.messaging.*;
import androidx.core.app.NotificationCompat;
import java.util.Map;

public class AlertService extends FirebaseMessagingService {
    static volatile boolean visible;
    @Override public void onMessageReceived(RemoteMessage message) {
        Map<String,String> data = message.getData();
        String uid = getSharedPreferences("alerts", 0).getString("uid", "");
        if (visible || uid.isEmpty() || !uid.equals(data.get("uid"))) return;
        String kind = data.get("kind");
        String body = "request".equals(kind) ? "New friend request"
            : "accepted".equals(kind) ? "You have a new friend" : "New message";
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(new NotificationChannel("friends", "Friends and messages",
                NotificationManager.IMPORTANCE_HIGH));
        }
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent tap = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification alert = new NotificationCompat.Builder(this, "friends")
            .setSmallIcon(android.R.drawable.stat_notify_chat).setContentTitle("Radius Meet")
            .setContentText(body).setContentIntent(tap).setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH).build();
        try { manager.notify(data.get("event"), 1, alert); } catch (SecurityException ignored) {}
    }
}
