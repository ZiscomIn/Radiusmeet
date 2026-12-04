package app.radiusmeet.android;

import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.android.installreferrer.api.InstallReferrerClient;
import com.android.installreferrer.api.InstallReferrerStateListener;
import com.android.installreferrer.api.ReferrerDetails;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Task 46: shared profile links.
 *  - App links (https://radiusmeet.web.app/p/CODE) and radiusmeet://p/CODE open the app; the code
 *    is handed to JS (window.RadiusMeetShareNative.takeLaunchCode(), or a "radiusmeet-share" event
 *    when the app is already open).
 *  - First start after a Play install: reads the Play Install Referrer ("share=CODE") once.
 *  - shareText(): Android share sheet. saveImage(): saves a PNG to Pictures/RadiusMeet.
 */
@CapacitorPlugin(name = "RadiusMeetShare")
public class ShareLinkBridge extends Plugin {
    private static final Pattern CODE = Pattern.compile("(?:/p/|share=)([A-Za-z0-9]{10})(?![A-Za-z0-9])");
    private static final String PREFS = "radiusmeet_share";
    private volatile String launchCode = "";
    private volatile String referrerCode = "";
    private WebView webView;

    @Override
    public void load() {
        webView = getBridge().getWebView();
        webView.addJavascriptInterface(new JsBridge(), "RadiusMeetShareNative");
        if (getActivity() != null) launchCode = codeFrom(getActivity().getIntent());
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        referrerCode = prefs.getString("referrerCode", "");
        if (!prefs.getBoolean("referrerChecked", false)) readInstallReferrer(prefs);
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        String code = codeFrom(intent);
        if (code.isEmpty()) return;
        launchCode = code;
        dispatch(code);
    }

    static String codeFrom(Intent intent) {
        if (intent == null || intent.getData() == null) return "";
        Uri u = intent.getData();
        String s = u.toString();
        if ("radiusmeet".equals(u.getScheme()) && "p".equals(u.getHost()) && u.getLastPathSegment() != null) {
            s = "/p/" + u.getLastPathSegment();
        }
        Matcher m = CODE.matcher(s);
        return m.find() ? m.group(1) : "";
    }

    private void dispatch(String code) {
        if (webView == null) return;
        webView.post(() -> webView.evaluateJavascript(
            "window.dispatchEvent(new CustomEvent('radiusmeet-share',{detail:'" + code + "'}))", null));
    }

    private void readInstallReferrer(SharedPreferences prefs) {
        try {
            InstallReferrerClient client = InstallReferrerClient.newBuilder(getContext()).build();
            client.startConnection(new InstallReferrerStateListener() {
                @Override
                public void onInstallReferrerSetupFinished(int code) {
                    try {
                        if (code == InstallReferrerClient.InstallReferrerResponse.OK) {
                            ReferrerDetails d = client.getInstallReferrer();
                            String ref = Uri.decode(d.getInstallReferrer() == null ? "" : d.getInstallReferrer());
                            Matcher m = CODE.matcher(ref);
                            if (m.find()) {
                                referrerCode = m.group(1);
                                prefs.edit().putString("referrerCode", referrerCode).apply();
                                dispatch(referrerCode);
                            }
                        }
                        if (code != InstallReferrerClient.InstallReferrerResponse.SERVICE_DISCONNECTED) {
                            prefs.edit().putBoolean("referrerChecked", true).apply();
                        }
                    } catch (Exception ignored) {
                    } finally {
                        client.endConnection();
                    }
                }

                @Override
                public void onInstallReferrerServiceDisconnected() {}
            });
        } catch (Exception ignored) {
        }
    }

    private class JsBridge {
        @JavascriptInterface
        public String takeLaunchCode() {
            String c = launchCode;
            launchCode = "";
            return c;
        }

        /** The install referrer code is handed out once. */
        @JavascriptInterface
        public String takeReferrerCode() {
            String c = referrerCode;
            if (!c.isEmpty()) {
                referrerCode = "";
                getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("referrerCode", "").apply();
            }
            return c;
        }

        @JavascriptInterface
        public void shareText(String text) {
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("text/plain");
            send.putExtra(Intent.EXTRA_TEXT, text);
            Intent chooser = Intent.createChooser(send, "Share my profile");
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(chooser);
        }

        @JavascriptInterface
        public String saveImage(String base64Png, String name) {
            try {
                byte[] bytes = Base64.decode(base64Png, Base64.DEFAULT);
                ContentValues v = new ContentValues();
                v.put(MediaStore.Images.Media.DISPLAY_NAME, name);
                v.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/RadiusMeet");
                } else {
                    return "Saving needs Android 10 or newer. Take a screenshot instead.";
                }
                Uri uri = getContext().getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                if (uri == null) return "Could not save the QR code.";
                try (OutputStream out = getContext().getContentResolver().openOutputStream(uri)) {
                    if (out == null) return "Could not save the QR code.";
                    out.write(bytes);
                }
                return "QR code saved to Pictures/RadiusMeet.";
            } catch (Exception e) {
                return "Could not save the QR code.";
            }
        }
    }
}
