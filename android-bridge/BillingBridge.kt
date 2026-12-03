package app.radiusmeet.android

import android.app.Activity
import android.webkit.JavascriptInterface
import android.webkit.WebView
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.ConsumeParams
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.PurchasesUpdatedListener
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams
import org.json.JSONArray
import org.json.JSONObject

/**
 * Exposes window.RadiusMeetBilling to the WebView (contract in src/lib/billing.ts):
 *   purchase(productId)    -> { purchaseToken, productId, orderId }   (does NOT consume)
 *   consume(purchaseToken) -> called by the app only AFTER the credits were granted
 *   listUnconsumed()       -> paid purchases not consumed yet (so the app can retry granting)
 *
 * Never consume before the grant: if the app or server fails, the purchase stays
 * unconsumed and is retried; the backend acknowledges it so Google does not auto-refund.
 * Product IDs must match Play Console + src/lib/billing.ts
 */
class BillingBridge(private val activity: Activity) : PurchasesUpdatedListener {

    private var billingClient: BillingClient? = null
    private var pendingJsCallback: String? = null
    private var webView: WebView? = null

    fun attachToWebView(wv: WebView) {
        webView = wv
        wv.addJavascriptInterface(JsBridge(), "RadiusMeetBillingNative")
        // Install JS wrapper that returns Promises
        wv.post {
            wv.evaluateJavascript(INSTALL_JS, null)
        }
        startBilling()
    }

    private fun startBilling() {
        val client = BillingClient.newBuilder(activity)
            .setListener(this)
            .enablePendingPurchases(
                PendingPurchasesParams.newBuilder().enableOneTimeProducts().build()
            )
            .build()
        billingClient = client
        client.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) {
                // ready when OK
            }
            override fun onBillingServiceDisconnected() {
                // retry later if needed
            }
        })
    }

    private fun launchPurchase(productId: String, callbackId: String) {
        pendingJsCallback = callbackId
        val client = billingClient
        if (client == null || !client.isReady) {
            failJs(callbackId, "Billing not ready")
            return
        }
        val productList = listOf(
            QueryProductDetailsParams.Product.newBuilder()
                .setProductId(productId)
                .setProductType(BillingClient.ProductType.INAPP)
                .build()
        )
        val params = QueryProductDetailsParams.newBuilder()
            .setProductList(productList)
            .build()
        client.queryProductDetailsAsync(params) { result, detailsList ->
            if (result.responseCode != BillingClient.BillingResponseCode.OK || detailsList.isEmpty()) {
                failJs(callbackId, "Product not found: $productId (${result.debugMessage})")
                return@queryProductDetailsAsync
            }
            val details: ProductDetails = detailsList[0]
            val offerToken = details.oneTimePurchaseOfferDetails?.offerToken
            if (offerToken == null) {
                failJs(callbackId, "No offer for $productId")
                return@queryProductDetailsAsync
            }
            val productParams = BillingFlowParams.ProductDetailsParams.newBuilder()
                .setProductDetails(details)
                .setOfferToken(offerToken)
                .build()
            val flowParams = BillingFlowParams.newBuilder()
                .setProductDetailsParamsList(listOf(productParams))
                .build()
            client.launchBillingFlow(activity, flowParams)
        }
    }

    override fun onPurchasesUpdated(result: BillingResult, purchases: MutableList<Purchase>?) {
        val callbackId = pendingJsCallback ?: return
        pendingJsCallback = null
        if (result.responseCode == BillingClient.BillingResponseCode.USER_CANCELED) {
            failJs(callbackId, "cancelled")
            return
        }
        if (result.responseCode != BillingClient.BillingResponseCode.OK || purchases.isNullOrEmpty()) {
            failJs(callbackId, result.debugMessage ?: "purchase failed")
            return
        }
        val purchase = purchases[0]
        if (purchase.purchaseState == Purchase.PurchaseState.PENDING) {
            // Paid later (cash / bank). listUnconsumed() picks it up once it completes.
            failJs(callbackId, "pending: payment is pending at Google Play")
            return
        }
        // Do NOT consume here. The app calls consume() after the credits are granted.
        val productId = purchase.products.firstOrNull() ?: ""
        val payload = JSONObject()
            .put("purchaseToken", purchase.purchaseToken)
            .put("productId", productId)
            .put("orderId", purchase.orderId ?: "")
            .toString()
        resolveJs(callbackId, payload)
    }

    private fun consumeToken(token: String, callbackId: String) {
        val client = billingClient
        if (client == null || !client.isReady) {
            failJs(callbackId, "Billing not ready")
            return
        }
        val params = ConsumeParams.newBuilder().setPurchaseToken(token).build()
        client.consumeAsync(params) { result, _ ->
            if (result.responseCode == BillingClient.BillingResponseCode.OK ||
                result.responseCode == BillingClient.BillingResponseCode.ITEM_NOT_OWNED
            ) {
                resolveJs(callbackId, "true")
            } else {
                failJs(callbackId, result.debugMessage ?: "consume failed")
            }
        }
    }

    private fun queryUnconsumed(callbackId: String) {
        val client = billingClient
        if (client == null || !client.isReady) {
            failJs(callbackId, "Billing not ready")
            return
        }
        val params = QueryPurchasesParams.newBuilder()
            .setProductType(BillingClient.ProductType.INAPP)
            .build()
        client.queryPurchasesAsync(params) { result, list ->
            if (result.responseCode != BillingClient.BillingResponseCode.OK) {
                failJs(callbackId, result.debugMessage ?: "query failed")
                return@queryPurchasesAsync
            }
            val arr = JSONArray()
            for (p in list) {
                if (p.purchaseState != Purchase.PurchaseState.PURCHASED) continue
                arr.put(
                    JSONObject()
                        .put("purchaseToken", p.purchaseToken)
                        .put("productId", p.products.firstOrNull() ?: "")
                        .put("orderId", p.orderId ?: "")
                )
            }
            resolveJs(callbackId, arr.toString())
        }
    }

    private fun resolveJs(callbackId: String, jsonPayload: String) {
        val js = "window.__rmBillingResolve && window.__rmBillingResolve('$callbackId', $jsonPayload);"
        webView?.post { webView?.evaluateJavascript(js, null) }
    }

    private fun failJs(callbackId: String, message: String) {
        val safe = message.replace("\\", "\\\\").replace("'", "\\'")
        val js = "window.__rmBillingReject && window.__rmBillingReject('$callbackId', '$safe');"
        webView?.post { webView?.evaluateJavascript(js, null) }
    }

    inner class JsBridge {
        @JavascriptInterface
        fun purchase(productId: String, callbackId: String) {
            activity.runOnUiThread { launchPurchase(productId, callbackId) }
        }

        @JavascriptInterface
        fun consume(purchaseToken: String, callbackId: String) {
            activity.runOnUiThread { consumeToken(purchaseToken, callbackId) }
        }

        @JavascriptInterface
        fun listUnconsumed(callbackId: String) {
            activity.runOnUiThread { queryUnconsumed(callbackId) }
        }
    }

    companion object {
        private val INSTALL_JS = """
            (function() {
              if (window.RadiusMeetBilling && window.RadiusMeetBilling.__native) return;
              var pending = {};
              window.__rmBillingResolve = function(id, data) {
                if (pending[id]) { pending[id].resolve(data); delete pending[id]; }
              };
              window.__rmBillingReject = function(id, msg) {
                if (pending[id]) { pending[id].reject(new Error(msg || 'error')); delete pending[id]; }
              };
              function call(method, args) {
                return new Promise(function(resolve, reject) {
                  var id = 'cb_' + Date.now() + '_' + Math.random().toString(36).slice(2);
                  pending[id] = { resolve: resolve, reject: reject };
                  var n = window.RadiusMeetBillingNative;
                  if (!n) { delete pending[id]; reject(new Error('Native bridge missing')); return; }
                  n[method].apply(n, args.concat([id]));
                });
              }
              window.RadiusMeetBilling = {
                __native: true,
                purchase: function(productId) { return call('purchase', [productId]); },
                consume: function(purchaseToken) { return call('consume', [purchaseToken]); },
                listUnconsumed: function() { return call('listUnconsumed', []); }
              };
            })();
        """.trimIndent()
    }
}
