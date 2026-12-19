package app.radiusmeet.android;

import android.Manifest;
import android.os.Build;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import com.google.firebase.messaging.FirebaseMessaging;

@CapacitorPlugin(name = "RadiusAlerts", permissions = {
    @Permission(alias = "alerts", strings = {Manifest.permission.POST_NOTIFICATIONS})
})
public class AlertBridge extends Plugin {
    @PluginMethod
    public void configure(PluginCall call) {
        String uid = call.getString("uid", "");
        getContext().getSharedPreferences("alerts", 0).edit().putString("uid", "").apply();
        if (uid.isEmpty()) {
            NotificationManagerCompat.from(getContext()).cancelAll();
            call.resolve();
            return;
        }
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("alerts") != PermissionState.GRANTED
                && call.getBoolean("prompt", false)) {
            requestPermissionForAlias("alerts", call, "registerDevice");
        } else registerDevice(call);
    }

    @PermissionCallback
    private void registerDevice(PluginCall call) {
        if (!NotificationManagerCompat.from(getContext()).areNotificationsEnabled()) {
            call.reject("Allow notifications in Android settings.");
            return;
        }
        try {
            FirebaseMessaging.getInstance().getToken().addOnCompleteListener(task -> {
                if (!task.isSuccessful()) {
                    call.reject("Could not register this phone.");
                    return;
                }
                getContext().getSharedPreferences("alerts", 0).edit().putString("uid", call.getString("uid")).apply();
                JSObject result = new JSObject();
                result.put("token", task.getResult());
                call.resolve(result);
            });
        } catch (IllegalStateException e) {
            call.reject("This build has no Android Firebase configuration.");
        }
    }
}
