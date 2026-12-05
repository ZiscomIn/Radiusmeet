package app.radiusmeet.android;

import android.app.Activity;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.ConsumeParams;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Java port of android-bridge/BillingBridge.kt, registered as a Capacitor plugin so the
 * JS interface "RadiusMeetBillingNative" is added before the first page load.
 * The Promise wrapper window.RadiusMeetBilling is installed by src/lib/billing.ts.
 *   purchase(productId, cb)  -> { purchaseToken, productId, orderId }   (does NOT consume)
 *   consume(token, cb)       -> called only AFTER the credits were granted (BUG-007)
 *   listUnconsumed(cb)       -> paid purchases not consumed yet
 */
@CapacitorPlugin(name = "RadiusMeetBilling")
public class BillingBridge extends Plugin implements PurchasesUpdatedListener {

    private BillingClient billingClient;
    private String pendingJsCallback;
    private WebView webView;
    /** BUG-050b: product id -> Play localized formatted price, filled after billing connects. */
    private final Map<String, String> prices = new ConcurrentHashMap<>();
    private static final String[] PRODUCT_IDS = {
        "radiusmeet_credits_starter", "radiusmeet_credits_plus", "radiusmeet_credits_night"
    };

    @Override
    public void load() {
        webView = getBridge().getWebView();
        webView.addJavascriptInterface(new JsBridge(), "RadiusMeetBillingNative");
        startBilling();
    }

    private Activity act() {
        return getActivity();
    }

    private void startBilling() {
        billingClient = BillingClient.newBuilder(getContext())
            .setListener(this)
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .enableAutoServiceReconnection()
            .build();
        connect();
    }

    private void connect() {
        billingClient.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(BillingResult result) {
                if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) loadPrices();
            }

            @Override
            public void onBillingServiceDisconnected() {}
        });
    }

    /** BUG-050b: cache the Play-localized price of every credit pack for the wallet. */
    private void loadPrices() {
        List<QueryProductDetailsParams.Product> list = new ArrayList<>();
        for (String id : PRODUCT_IDS) {
            list.add(QueryProductDetailsParams.Product.newBuilder()
                .setProductId(id)
                .setProductType(BillingClient.ProductType.INAPP)
                .build());
        }
        QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder().setProductList(list).build();
        billingClient.queryProductDetailsAsync(params, (result, queryResult) -> {
            List<ProductDetails> details = queryResult == null ? null : queryResult.getProductDetailsList();
            if (result.getResponseCode() != BillingClient.BillingResponseCode.OK || details == null) return;
            for (ProductDetails d : details) {
                ProductDetails.OneTimePurchaseOfferDetails o = d.getOneTimePurchaseOfferDetails();
                if (o != null && o.getFormattedPrice() != null) prices.put(d.getProductId(), o.getFormattedPrice());
            }
        });
    }

    private boolean ready(String callbackId) {
        if (billingClient == null || !billingClient.isReady()) {
            if (billingClient != null) connect();
            failJs(callbackId, "Billing not ready");
            return false;
        }
        return true;
    }

    private void launchPurchase(String productId, String callbackId) {
        if (!ready(callbackId)) return;
        pendingJsCallback = callbackId;
        QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
            .setProductList(Collections.singletonList(
                QueryProductDetailsParams.Product.newBuilder()
                    .setProductId(productId)
                    .setProductType(BillingClient.ProductType.INAPP)
                    .build()))
            .build();
        billingClient.queryProductDetailsAsync(params, (result, queryResult) -> {
            List<ProductDetails> detailsList = queryResult == null ? null : queryResult.getProductDetailsList();
            if (result.getResponseCode() != BillingClient.BillingResponseCode.OK || detailsList == null || detailsList.isEmpty()) {
                pendingJsCallback = null;
                failJs(callbackId, "Product not found: " + productId + " (" + result.getDebugMessage() + ")");
                return;
            }
            ProductDetails details = detailsList.get(0);
            if (details.getOneTimePurchaseOfferDetails() == null) {
                pendingJsCallback = null;
                failJs(callbackId, "No offer for " + productId);
                return;
            }
            BillingFlowParams flow = BillingFlowParams.newBuilder()
                .setProductDetailsParamsList(Collections.singletonList(
                    BillingFlowParams.ProductDetailsParams.newBuilder()
                        .setProductDetails(details) // one-time products need no offer token (Billing 8)
                        .build()))
                .build();
            act().runOnUiThread(() -> billingClient.launchBillingFlow(act(), flow));
        });
    }

    @Override
    public void onPurchasesUpdated(BillingResult result, List<Purchase> purchases) {
        String callbackId = pendingJsCallback;
        if (callbackId == null) return;
        pendingJsCallback = null;
        if (result.getResponseCode() == BillingClient.BillingResponseCode.USER_CANCELED) {
            failJs(callbackId, "cancelled");
            return;
        }
        if (result.getResponseCode() != BillingClient.BillingResponseCode.OK || purchases == null || purchases.isEmpty()) {
            failJs(callbackId, result.getDebugMessage() != null ? result.getDebugMessage() : "purchase failed");
            return;
        }
        Purchase purchase = purchases.get(0);
        if (purchase.getPurchaseState() == Purchase.PurchaseState.PENDING) {
            failJs(callbackId, "pending: payment is pending at Google Play");
            return;
        }
        // Do NOT consume here. The app calls consume() after the credits are granted.
        try {
            JSONObject o = toJson(purchase);
            resolveJs(callbackId, o.toString());
        } catch (Exception e) {
            failJs(callbackId, "purchase failed");
        }
    }

    private JSONObject toJson(Purchase p) throws Exception {
        List<String> products = p.getProducts();
        return new JSONObject()
            .put("purchaseToken", p.getPurchaseToken())
            .put("productId", products.isEmpty() ? "" : products.get(0))
            .put("orderId", p.getOrderId() != null ? p.getOrderId() : "");
    }

    private void consumeToken(String token, String callbackId) {
        if (!ready(callbackId)) return;
        ConsumeParams params = ConsumeParams.newBuilder().setPurchaseToken(token).build();
        billingClient.consumeAsync(params, (result, t) -> {
            int code = result.getResponseCode();
            if (code == BillingClient.BillingResponseCode.OK || code == BillingClient.BillingResponseCode.ITEM_NOT_OWNED) {
                resolveJs(callbackId, "true");
            } else {
                failJs(callbackId, result.getDebugMessage() != null ? result.getDebugMessage() : "consume failed");
            }
        });
    }

    private void queryUnconsumed(String callbackId) {
        if (!ready(callbackId)) return;
        QueryPurchasesParams params = QueryPurchasesParams.newBuilder()
            .setProductType(BillingClient.ProductType.INAPP)
            .build();
        billingClient.queryPurchasesAsync(params, (result, list) -> {
            if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                failJs(callbackId, result.getDebugMessage() != null ? result.getDebugMessage() : "query failed");
                return;
            }
            JSONArray arr = new JSONArray();
            try {
                for (Purchase p : list) {
                    if (p.getPurchaseState() != Purchase.PurchaseState.PURCHASED) continue;
                    arr.put(toJson(p));
                }
            } catch (Exception e) {
                failJs(callbackId, "query failed");
                return;
            }
            resolveJs(callbackId, arr.toString());
        });
    }

    private static String jsString(String s) {
        return JSONObject.quote(s == null ? "" : s);
    }

    private void resolveJs(String callbackId, String jsonPayload) {
        String js = "window.__rmBillingResolve && window.__rmBillingResolve(" + jsString(callbackId) + ", " + jsonPayload + ");";
        webView.post(() -> webView.evaluateJavascript(js, null));
    }

    private void failJs(String callbackId, String message) {
        String js = "window.__rmBillingReject && window.__rmBillingReject(" + jsString(callbackId) + ", " + jsString(message) + ");";
        webView.post(() -> webView.evaluateJavascript(js, null));
    }

    public class JsBridge {
        @JavascriptInterface
        public void purchase(String productId, String callbackId) {
            act().runOnUiThread(() -> launchPurchase(productId, callbackId));
        }

        @JavascriptInterface
        public void consume(String purchaseToken, String callbackId) {
            act().runOnUiThread(() -> consumeToken(purchaseToken, callbackId));
        }

        /** BUG-050b: synchronous JSON object string { productId: formattedPrice }. */
        @JavascriptInterface
        public String pricesJson() {
            return new JSONObject(prices).toString();
        }

        @JavascriptInterface
        public void listUnconsumed(String callbackId) {
            act().runOnUiThread(() -> queryUnconsumed(callbackId));
        }
    }
}
