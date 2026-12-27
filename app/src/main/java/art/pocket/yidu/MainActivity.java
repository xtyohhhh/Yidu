package art.pocket.yidu;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.TextView;

/** Full-screen stage for the bundled, offline animation. */
public final class MainActivity extends Activity {
    private WebView stage;

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        openStage();
    }

    @SuppressLint("SetJavaScriptEnabled") // LocalPages only serves packaged assets.
    private void openStage() {
        stage = new WebView(this);
        stage.setBackgroundColor(getColor(R.color.ink));
        stage.setOverScrollMode(View.OVER_SCROLL_NEVER);
        stage.setVerticalScrollBarEnabled(false);
        stage.setHorizontalScrollBarEnabled(false);
        WebSettings settings = stage.getSettings();
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setTextZoom(100);
        stage.setWebViewClient(new LocalPages(this::showRetry));
        stage.addJavascriptInterface(new Artwork(getApplicationContext()), "PocketArt");
        setContentView(stage);
        try {
            String html = StageDocument.assemble(getAssets()::open);
            stage.loadDataWithBaseURL(LocalPages.ORIGIN, html, "text/html", null, null);
        } catch (java.io.IOException unavailable) {
            showRetry(stage);
        }
    }

    private void showRetry(WebView failed) {
        if (failed != stage || isFinishing() || isDestroyed()) return;
        closeStage();
        TextView retry = new TextView(this);
        retry.setText(R.string.load_error);
        retry.setGravity(Gravity.CENTER);
        retry.setOnClickListener(v -> openStage());
        setContentView(retry);
    }

    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (!focus) return;
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController bars = getWindow().getInsetsController();
            if (bars == null) return;
            bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            bars.hide(WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }

    @Override protected void onPause() {
        if (stage != null) stage.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        if (stage != null) stage.onResume();
    }

    private void closeStage() {
        if (stage == null) return;
        if (stage.getParent() instanceof ViewGroup parent) parent.removeView(stage);
        stage.removeJavascriptInterface("PocketArt");
        stage.destroy();
        stage = null;
    }

    @Override protected void onDestroy() {
        closeStage();
        super.onDestroy();
    }
}
