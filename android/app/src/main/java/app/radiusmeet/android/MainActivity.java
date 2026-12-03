package app.radiusmeet.android;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Registered before the WebView loads, so window.RadiusMeetBillingNative exists on first page load (BUG-026).
        registerPlugin(BillingBridge.class);
        super.onCreate(savedInstanceState);
    }
}
