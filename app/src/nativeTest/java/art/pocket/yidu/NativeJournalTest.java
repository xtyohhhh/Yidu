package art.pocket.yidu;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.os.Looper;
import android.widget.EditText;
import android.widget.ListView;
import android.widget.RadioGroup;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.SQLiteMode;
import org.robolectric.shadows.ShadowAlertDialog;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

@RunWith(RobolectricTestRunner.class)
@Config(sdk=35)
@SQLiteMode(SQLiteMode.Mode.NATIVE)
public class NativeJournalTest {
    private static final String DAY="2026-01-23";

    @Test public void databaseTransactionsAndNativeScreens() throws Exception {
        var app=RuntimeEnvironment.getApplication();
        var main=Robolectric.buildActivity(MainActivity.class).get();
        DiaryBridge bridge=new DiaryBridge(main);
        assertTrue(bridge.setSetting(2));
        assertEquals(2,new DiaryBridge(main).setting());
        assertFalse(bridge.setSetting(6));
        JSONObject doc=new JSONObject().put("items",new JSONArray()
            .put(new JSONObject().put("id","a").put("at",80).put("text","早上").put("state","open").put("kind","note"))
            .put(new JSONObject().put("id","b").put("at",980).put("text","去书店").put("state","done").put("kind","todo")))
            .put("mood",1).put("end",JSONObject.NULL);
        long rev=new JSONObject(bridge.readBook()).getLong("rev");
        assertEquals("ok",bridge.writeDays(rev,new JSONObject().put(DAY,doc).toString()));
        assertEquals("stale",bridge.writeDays(rev,"{}"));
        String bad=new JSONObject().put(DAY,JSONObject.NULL).put("invalid-date",doc).toString();
        assertEquals("error",bridge.writeDays(rev+1,bad));
        JSONObject after=new JSONObject(bridge.readBook());
        assertEquals(rev+1,after.getLong("rev"));
        assertEquals(2,after.getJSONObject("days").getJSONObject(DAY).getJSONArray("items").length());

        Intent list=new Intent(app,RecordsActivity.class).putExtra("day",DAY).putExtra("read",false);
        try(var controller=Robolectric.buildActivity(RecordsActivity.class,list).setup()){
            RecordsActivity screen=controller.get();
            ListView entries=screen.findViewById(R.id.entries);
            awaitList(entries);
            assertEquals(2,entries.getCount());
            assertEquals("b",((JSONObject)entries.getItemAtPosition(0)).getString("id"));
            entries.performItemClick(entries.getAdapter().getView(0,null,entries),0,0);
            AlertDialog edit=ShadowAlertDialog.getLatestAlertDialog();
            assertTrue(edit.isShowing());
            EditText text=edit.findViewById(R.id.text);
            assertEquals("去书店",text.getText().toString());
            text.setText(" ");
            edit.getButton(AlertDialog.BUTTON_POSITIVE).performClick();
            assertFalse(screen.isFinishing());
            text.setText("书和海");
            ((RadioGroup)edit.findViewById(R.id.kinds)).check(R.id.note);
            edit.getButton(AlertDialog.BUTTON_POSITIVE).performClick();
            assertEquals(Activity.RESULT_OK,shadowOf(screen).getResultCode());
            JSONObject change=new JSONObject(shadowOf(screen).getResultIntent().getStringExtra("change"));
            assertEquals("b",change.getString("id"));
            assertEquals("note",change.getString("kind"));
            assertEquals("书和海",change.getString("text"));
            assertEquals(980,change.getInt("at"));
        }
        try(var controller=Robolectric.buildActivity(RecordsActivity.class,list.putExtra("read",true)).setup()){
            ListView entries=controller.get().findViewById(R.id.entries);
            awaitList(entries);
            assertNull(entries.getOnItemClickListener());
            assertNull(entries.getOnItemLongClickListener());
            assertFalse(controller.get().findViewById(R.id.create).isShown());
        }
        assertEquals("ok",bridge.writeDays(rev+1,new JSONObject().put(DAY,JSONObject.NULL).toString()));
        assertFalse(new JSONObject(bridge.readBook()).getJSONObject("days").has(DAY));
    }

    private static void awaitList(ListView entries) throws InterruptedException {
        for(int i=0; i<250 && entries.getAdapter()==null;i++){
            Thread.sleep(8);
            shadowOf(Looper.getMainLooper()).idle();
        }
        assertNotNull(entries.getAdapter());
    }
}
