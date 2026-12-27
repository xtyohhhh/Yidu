package art.pocket.yidu;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.webkit.JavascriptInterface;

import org.json.JSONException;
import org.json.JSONObject;

import java.time.LocalDate;

/** Only used by StageDocument, with no network permission and no external frames. */
public final class DiaryBridge {
    private final MainActivity activity;
    private final DiaryDb db;
    private final SharedPreferences prefs;
    DiaryBridge(MainActivity activity) {
        this.activity=activity;
        this.db=DiaryDb.get(activity);
        this.prefs=activity.getSharedPreferences("coast",Context.MODE_PRIVATE);
    }

    // WebView invokes JavascriptInterface methods off the main thread.
    @JavascriptInterface public String readBook() {
        try { return db.read(); }
        catch (JSONException | RuntimeException e) { return ""; }
    }
    @JavascriptInterface public String writeDays(long revision, String changes) {
        try { return db.commit(revision, new JSONObject(changes)) ? "ok" : "stale"; }
        catch (JSONException | RuntimeException e) { return "error"; }
    }
    @JavascriptInterface public int setting() { return prefs.getInt("default_light",-1); }
    @JavascriptInterface public boolean setSetting(int value) {
        return value>=-1 && value<=2 && prefs.edit().putInt("default_light",value).commit();
    }
    @JavascriptInterface public void openEditor(String day, String id, String kind) {
        open(day,false,id,kind);
    }
    @JavascriptInterface public void openList(String day, boolean readOnly) {
        open(day,readOnly,null,null);
    }
    private void open(String day, boolean readOnly, String id, String kind) {
        if(day==null||!day.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}"))return;
        Intent page=new Intent(activity,RecordsActivity.class).putExtra("day",day)
            .putExtra("read",readOnly||!LocalDate.now().toString().equals(day));
        if(id!=null)page.putExtra("id",id).putExtra("kind",kind);
        activity.runOnUiThread(()->activity.openPage(page));
    }
}
