package app.radiusmeet.android;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.webkit.GeolocationPermissions;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

public class MainActivity extends BridgeActivity {
    @Override public void onStart() {
        super.onStart();
        AlertService.visible = true;
    }

    @Override public void onStop() {
        AlertService.visible = false;
        super.onStop();
    }

    private static final int COARSE_REQ = 4611;
    private String pendingGeoOrigin;
    private GeolocationPermissions.Callback pendingGeoCallback;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Registered before the WebView loads, so window.RadiusMeetBillingNative exists on first page load (BUG-026).
        registerPlugin(AlertBridge.class);
        registerPlugin(BillingBridge.class);
        // Task 46: shared profile links (app links, radiusmeet://, Play Install Referrer, share sheet).
        registerPlugin(ShareLinkBridge.class);
        // BUG-062: native coarse location (NETWORK provider) for WebViews that never return a fix.
        registerPlugin(CoarseLocationBridge.class);
        super.onCreate(savedInstanceState);
        // BUG-061: Capacitor's default prompt requires FINE + COARSE; we only declare COARSE (task 91).
        getBridge().getWebView().setWebChromeClient(new BridgeWebChromeClient(getBridge()) {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.ACCESS_COARSE_LOCATION)
                        == PackageManager.PERMISSION_GRANTED) {
                    callback.invoke(origin, true, false);
                } else {
                    pendingGeoOrigin = origin;
                    pendingGeoCallback = callback;
                    ActivityCompat.requestPermissions(MainActivity.this,
                            new String[] { Manifest.permission.ACCESS_COARSE_LOCATION }, COARSE_REQ);
                }
            }
        });
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == CoarseLocationBridge.PERM_REQ) {
            CoarseLocationBridge.onPermissionResult(grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED);
        }
        if (requestCode == COARSE_REQ && pendingGeoCallback != null) {
            boolean ok = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            pendingGeoCallback.invoke(pendingGeoOrigin, ok, false);
            pendingGeoCallback = null;
            pendingGeoOrigin = null;
        }
    }
}
