package art.pocket.yidu;

import android.annotation.SuppressLint;
import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import android.content.Intent;
import org.json.JSONObject;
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
public final class MainActivity extends ComponentActivity {
    private WebView stage;
    private boolean pageOpen;
    private boolean sending;
    private String pending;
    private final ActivityResultLauncher<Intent> editor=registerForActivityResult(
            new ActivityResultContracts.StartActivityForResult(),result -> {
                pageOpen=false;
                Intent data=result.getData();
                if(result.getResultCode()==RESULT_OK&&data!=null){
                    pending=data.getStringExtra("change");
                    sendPending();
                }
            });

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        if (saved!=null) pending=saved.getString("pending");
        getOnBackPressedDispatcher().addCallback(this,new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() { back(); }
        });
        openStage();
    }

    void openPage(Intent page) {
        if(isFinishing()||isDestroyed()||pageOpen)return;
        pageOpen=true;
        editor.launch(page);
    }

    private void sendPending(){
        if(stage==null||pending==null||sending)return;
        sending=true;
        String change=pending;
        // Pass edits as JSON string data, never as executable source.
        String script="!!(window.showcase && window.showcase.accept(JSON.parse("+
            JSONObject.quote(change)+")))";
        stage.evaluateJavascript(script,res->{
            sending=false;
            if("true".equals(res)&&change.equals(pending))pending=null;
        });
    }

    @Override protected void onSaveInstanceState(Bundle out){
        if(pending!=null)out.putString("pending",pending);
        super.onSaveInstanceState(out);
    }

    private void back(){
        if(stage==null){finish();return;}
        stage.evaluateJavascript("window.showcase && window.showcase.back()",reply->{
            if(!"true".equals(reply))finish();
        });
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
        stage.setWebViewClient(new LocalPages(this::showRetry,this::sendPending));
        stage.addJavascriptInterface(new Artwork(getApplicationContext()), "PocketArt");
        stage.addJavascriptInterface(new DiaryBridge(this),"PocketDiary");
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
        if (stage != null) {stage.onResume(); sendPending();}
    }

    private void closeStage() {
        if (stage == null) return;
        if (stage.getParent() instanceof ViewGroup parent) parent.removeView(stage);
        stage.removeJavascriptInterface("PocketArt");
        stage.removeJavascriptInterface("PocketDiary");
        stage.destroy();
        stage = null;
        sending = false;
    }

    @Override protected void onDestroy() {
        closeStage();
        super.onDestroy();
    }
}
