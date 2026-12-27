package art.pocket.yidu;

import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.util.function.Consumer;

/** No links, frames, remote requests or external file access on this stage. */
final class LocalPages extends WebViewClient {
    static final String ORIGIN = "https://Yidu.invalid/".toLowerCase(java.util.Locale.ROOT);
    private final Consumer<WebView> retry;
    private final Runnable ready;
    LocalPages(Consumer<WebView> retry,Runnable ready) { this.retry=retry;this.ready=ready; }

    @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        return true;
    }

    @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        if ("data".equals(request.getUrl().getScheme())) return null;
        return new WebResourceResponse("text/plain", "utf-8", 403, "Local content only", null, null);
    }

    @Override public void onPageFinished(WebView view, String url) {
        view.evaluateJavascript("typeof window.showcase === 'object'", result -> {
            if (!"true".equals(result)) view.post(() -> retry.accept(view));
            else ready.run();
        });
    }

    @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
        retry.accept(view);
        return true;
    }
}
