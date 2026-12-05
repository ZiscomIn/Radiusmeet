package app.radiusmeet.android;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;

/**
 * BUG-062: some WebViews (MIUI, Android 11) never return a fix with COARSE only.
 * Native coarse location via LocationManager NETWORK/PASSIVE. Needs only ACCESS_COARSE_LOCATION.
 * Coordinates are rounded to 3 decimals here; JS rounds further to a ~1 km geohash.
 * JS: window.RadiusMeetGeoNative.request(id) -> window.__rmGeoResult(id, lat, lng, error)
 */
@CapacitorPlugin(name = "RadiusMeetGeo")
public class CoarseLocationBridge extends Plugin {
    static final int PERM_REQ = 4612;
    private static CoarseLocationBridge instance;
    private WebView webView;
    private final List<String> waiting = new ArrayList<>();
    private static final long MAX_AGE_MS = 30L * 60 * 1000;
    private static final long TIMEOUT_MS = 15000;

    @Override
    public void load() {
        instance = this;
        webView = getBridge().getWebView();
        webView.addJavascriptInterface(new JsBridge(), "RadiusMeetGeoNative");
    }

    static void onPermissionResult(boolean granted) {
        if (instance != null) instance.afterPermission(granted);
    }

    private boolean hasCoarse() {
        return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACCESS_COARSE_LOCATION)
            == PackageManager.PERMISSION_GRANTED;
    }

    private void start(String id) {
        if (hasCoarse()) {
            locate(id);
            return;
        }
        synchronized (waiting) {
            waiting.add(id);
            if (waiting.size() > 1) return;
        }
        ActivityCompat.requestPermissions(getActivity(),
            new String[] { Manifest.permission.ACCESS_COARSE_LOCATION }, PERM_REQ);
    }

    private void afterPermission(boolean granted) {
        List<String> ids;
        synchronized (waiting) {
            ids = new ArrayList<>(waiting);
            waiting.clear();
        }
        for (String id : ids) {
            if (granted) locate(id);
            else send(id, null, "User denied geolocation");
        }
    }

    @SuppressWarnings("MissingPermission")
    private void locate(String id) {
        LocationManager lm = (LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
        if (lm == null) {
            send(id, null, "Location not available");
            return;
        }
        Location best = null;
        try {
            for (String p : new String[] { LocationManager.NETWORK_PROVIDER, LocationManager.PASSIVE_PROVIDER }) {
                Location l = lm.getLastKnownLocation(p);
                if (l != null && (best == null || l.getTime() > best.getTime())) best = l;
            }
        } catch (Exception ignored) {}
        if (best != null && System.currentTimeMillis() - best.getTime() < MAX_AGE_MS) {
            send(id, best, null);
            return;
        }
        final Location stale = best;
        if (!lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
            if (stale != null) send(id, stale, null);
            else send(id, null, "Location is turned off");
            return;
        }
        final Handler h = new Handler(Looper.getMainLooper());
        final boolean[] done = { false };
        final LocationListener[] holder = new LocationListener[1];
        holder[0] = new LocationListener() {
            @Override public void onLocationChanged(Location l) {
                if (done[0]) return;
                done[0] = true;
                lm.removeUpdates(this);
                send(id, l, null);
            }
            @Override public void onStatusChanged(String p, int s, Bundle b) {}
            @Override public void onProviderEnabled(String p) {}
            @Override public void onProviderDisabled(String p) {}
        };
        h.post(() -> {
            try {
                lm.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 0L, 0f, holder[0], Looper.getMainLooper());
            } catch (Exception e) {
                done[0] = true;
                if (stale != null) send(id, stale, null);
                else send(id, null, "Could not get location");
            }
        });
        h.postDelayed(() -> {
            if (done[0]) return;
            done[0] = true;
            lm.removeUpdates(holder[0]);
            if (stale != null) send(id, stale, null);
            else send(id, null, "Timeout expired");
        }, TIMEOUT_MS);
    }

    private void send(String id, Location l, String err) {
        String safeId = id.replaceAll("[^A-Za-z0-9_-]", "");
        String js;
        if (l != null) {
            double lat = Math.round(l.getLatitude() * 1000) / 1000.0;
            double lng = Math.round(l.getLongitude() * 1000) / 1000.0;
            js = "window.__rmGeoResult&&window.__rmGeoResult('" + safeId + "'," + lat + "," + lng + ",null)";
        } else {
            js = "window.__rmGeoResult&&window.__rmGeoResult('" + safeId + "',null,null," + org.json.JSONObject.quote(err) + ")";
        }
        webView.post(() -> webView.evaluateJavascript(js, null));
    }

    private class JsBridge {
        @JavascriptInterface
        public void request(String id) {
            new Handler(Looper.getMainLooper()).post(() -> start(id == null ? "" : id));
        }
    }
}
