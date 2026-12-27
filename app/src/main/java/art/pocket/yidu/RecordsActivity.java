package art.pocket.yidu;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.TimePickerDialog;
import android.content.Intent;
import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.widget.BaseAdapter;
import android.widget.Button;
import android.widget.EditText;
import android.widget.ListView;
import android.widget.RadioGroup;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

/** Native list, editing and time selection. The caller commits only after a successful result. */
public final class RecordsActivity extends Activity {
    private final List<JSONObject> rows=new ArrayList<>();
    private String day;
    private boolean direct, readOnly;
    private AlertDialog editor;
    private EditText entry;
    private RadioGroup kinds;
    private String editingId;
    private int at;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        day=getIntent().getStringExtra("day");
        if (day==null) { finish(); return; }
        direct=getIntent().hasExtra("id");
        readOnly=getIntent().getBooleanExtra("read",true);
        setContentView(R.layout.records);
        findViewById(R.id.paper).setOnApplyWindowInsetsListener((v,insets)->{
            if(android.os.Build.VERSION.SDK_INT>=30){
                var bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
                v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
            }
            return insets;
        });
        ((TextView)findViewById(R.id.date)).setText(day.replace('-','.'));
        findViewById(R.id.exit).setOnClickListener(v->finish());
        View create=findViewById(R.id.create);
        if(readOnly) create.setVisibility(View.INVISIBLE);
        create.setEnabled(false);
        new Thread(()->{
            try {
                JSONArray a=DiaryDb.get(this).page(day).optJSONArray("items");
                List<JSONObject> loaded=new ArrayList<>();
                if(a!=null)for(int i=0;i<a.length();i++)loaded.add(a.getJSONObject(i));
                Collections.reverse(loaded);
                loaded.sort(Comparator.comparingInt((JSONObject r)->r.optInt("at")).reversed());
                runOnUiThread(()->{if(!isFinishing()&&!isDestroyed()){rows.addAll(loaded);bind(state);}});
            } catch (JSONException|RuntimeException e) { runOnUiThread(this::failed); }
        },"ReadDay").start();
    }

    private void bind(Bundle saved) {
        ListView items=findViewById(R.id.entries);
        items.setAdapter(new DayAdapter());
        if(readOnly||rows.isEmpty())((TextView)findViewById(R.id.tip))
            .setText(rows.isEmpty()?R.string.quiet:R.string.read_only);
        if(readOnly)return;
        View create=findViewById(R.id.create);
        create.setEnabled(true);
        create.setOnClickListener(v->edit(null,null));
        items.setOnItemClickListener((p,v,pos,id)->edit(rows.get(pos),null));
        items.setOnItemLongClickListener((p,v,pos,id)->{actions(rows.get(pos));return true;});
        if(saved!=null&&saved.containsKey("draftId"))edit(find(saved.getString("draftId")),saved);
        else if(direct){
            String key=getIntent().getStringExtra("id");
            JSONObject row=find(key);
            if(row==null&&key!=null&&!key.isEmpty()){failed();return;}
            edit(row,null);
        }
    }

    private JSONObject find(String id){
        for(JSONObject item:rows)if(item.optString("id").equals(id))return item;
        return null;
    }

    private static String time(int m){return String.format(Locale.ROOT,"%02d:%02d",m/60,m%60);}
    private boolean isTask(JSONObject r){return "todo".equals(r.optString("kind"));}
    private void failed(){Toast.makeText(this,R.string.failed,Toast.LENGTH_SHORT).show();finish();}
    private void actions(JSONObject row){
        String st=row.optString("state");
        String[] choices=isTask(row)?new String[]{getString(R.string.edit),
            getString("done".equals(st)?R.string.undo:R.string.mark_done),
            getString("later".equals(st)?R.string.keep_today:R.string.later),getString(R.string.remove)}
            :new String[]{getString(R.string.edit),getString(R.string.remove)};
        new AlertDialog.Builder(this).setItems(choices,(d,i)->{
            if(i==0)edit(row,null);
            else if(i==choices.length-1)new AlertDialog.Builder(this).setTitle(R.string.confirm)
                .setMessage(row.optString("text")).setNegativeButton(android.R.string.cancel,null)
                .setPositiveButton(R.string.remove,(x,y)->send("remove",row.optString("id"),null)).show();
            else send(i==1?"toggle":"later",row.optString("id"),null);
        }).show();
    }

    private void edit(JSONObject row, Bundle saved) {
        editingId=row==null?"":row.optString("id");
        View form=LayoutInflater.from(this).inflate(R.layout.editor,null);
        entry=form.findViewById(R.id.text);
        kinds=form.findViewById(R.id.kinds);
        Button clock=form.findViewById(R.id.clock);
        boolean todo=row!=null?isTask(row):"todo".equals(getIntent().getStringExtra("kind"));
        at=row==null?LocalTime.now().toSecondOfDay()/60:row.optInt("at");
        if(saved!=null){
            at=saved.getInt("draftTime");todo=saved.getBoolean("draftTask");
            entry.setText(saved.getString("draftText"));
        }else if(row!=null)entry.setText(row.optString("text"));
        kinds.check(todo?R.id.task:R.id.note);
        clock.setText(getString(R.string.record_time,time(at)));
        clock.setOnClickListener(v->new TimePickerDialog(this,(d,h,m)->{
            at=h*60+m;
            clock.setText(getString(R.string.record_time,time(at)));
        },at/60,at%60,true).show());
        editor=new AlertDialog.Builder(this).setTitle(row==null?R.string.write:R.string.edit)
            .setView(form).setNegativeButton(android.R.string.cancel,(d,i)->{if(direct)finish();})
            .setPositiveButton(R.string.save,null).setOnCancelListener(d->{if(direct)finish();}).create();
        editor.setCanceledOnTouchOutside(false);
        editor.show();
        editor.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
            String text=entry.getText().toString().trim();
            if(text.isEmpty()){entry.setError(getString(R.string.guard));return;}
            send("save",editingId,text);
        });
    }

    private void send(String type,String id,String text){
        if(readOnly)return;
        try {
            JSONObject result=new JSONObject().put("type",type).put("day",day).put("id",id);
            if(text!=null)result.put("text",text).put("at",at)
                .put("kind",kinds.getCheckedRadioButtonId()==R.id.task?"todo":"note");
            setResult(RESULT_OK,new Intent().putExtra("change",result.toString()));
            finish();
        }catch(JSONException e){failed();}
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        if(editor!=null&&editor.isShowing()){
            state.putString("draftId",editingId);state.putInt("draftTime",at);
            state.putString("draftText",entry.getText().toString());
            state.putBoolean("draftTask",kinds.getCheckedRadioButtonId()==R.id.task);
        }
        super.onSaveInstanceState(state);
    }
    @Override protected void onDestroy(){
        if(editor!=null)editor.dismiss();
        super.onDestroy();
    }

    private static final class Holder {
        final TextView meta,content;
        Holder(View v){meta=v.findViewById(R.id.meta);content=v.findViewById(R.id.content);}
    }

    private final class DayAdapter extends BaseAdapter {
        @Override public int getCount(){return rows.size();}
        @Override public JSONObject getItem(int pos){return rows.get(pos);}
        @Override public long getItemId(int pos){return pos;}
        @Override public View getView(int pos,View item,ViewGroup parent) {
            if(item==null){
                item=getLayoutInflater().inflate(R.layout.row,parent,false);
                item.setTag(new Holder(item));
            }
            Holder h=(Holder)item.getTag();
            JSONObject row=getItem(pos);
            String st=row.optString("state");
            int label=!isTask(row)?R.string.note:"done".equals(st)?R.string.done:
                   "later".equals(st)?R.string.later:R.string.task;
            String origin=row.has("from")?getString(R.string.from_date,row.optString("from")):"";
            String caption=time(row.optInt("at"))+"　"+getString(label)+origin;
            h.meta.setText(caption);
            h.content.setText(row.optString("text"));
            return item;
        }
    }
}
