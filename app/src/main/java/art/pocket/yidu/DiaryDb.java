package art.pocket.yidu;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;

import org.json.JSONException;
import org.json.JSONObject;

import java.time.LocalDate;
import java.util.Iterator;

/** One row per local date. A rollover and its incoming tasks commit together. */
final class DiaryDb extends SQLiteOpenHelper {
    private static DiaryDb instance;
    static synchronized DiaryDb get(Context context) {
        if (instance == null) instance = new DiaryDb(context.getApplicationContext());
        return instance;
    }
    private DiaryDb(Context context) { super(context, "coast.db", null, 1); }

    @Override public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE days(day TEXT PRIMARY KEY NOT NULL, document TEXT NOT NULL)");
        db.execSQL("CREATE TABLE ledger(rev INTEGER NOT NULL)");
        db.execSQL("INSERT INTO ledger VALUES(0)");
    }
    @Override public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        throw new IllegalStateException("Missing non-destructive diary migration");
    }

    private static long revision(SQLiteDatabase db) {
        try (Cursor row = db.rawQuery("SELECT rev FROM ledger", null)) {
            if (!row.moveToFirst()) throw new IllegalStateException("Missing revision");
            return row.getLong(0);
        }
    }

    synchronized String read() throws JSONException {
        SQLiteDatabase db = getReadableDatabase();
        JSONObject days = new JSONObject();
        try (Cursor rows = db.rawQuery("SELECT day, document FROM days ORDER BY day", null)) {
            while (rows.moveToNext()) days.put(rows.getString(0), new JSONObject(rows.getString(1)));
        }
        return new JSONObject().put("v", 1).put("rev", revision(db)).put("days",days).toString();
    }

    synchronized JSONObject page(String day) throws JSONException {
        try (Cursor row = getReadableDatabase().rawQuery(
                "SELECT document FROM days WHERE day=?", new String[]{day})) {
            return row.moveToFirst() ? new JSONObject(row.getString(0)) : new JSONObject();
        }
    }

    synchronized boolean commit(long expected, JSONObject delta) throws JSONException {
        SQLiteDatabase db = getWritableDatabase();
        db.beginTransaction();
        try {
            if (revision(db) != expected) return false;
            Iterator<String> keys = delta.keys();
            while (keys.hasNext()) {
                String day = keys.next();
                if (!day.equals(LocalDate.parse(day).toString())) throw new JSONException("Invalid date");
                if (delta.isNull(day)) {
                    db.delete("days","day=?",new String[]{day});
                } else {
                    JSONObject doc = delta.getJSONObject(day);
                    doc.getJSONArray("items");
                    doc.getInt("mood");
                    ContentValues values = new ContentValues();
                    values.put("day",day);
                    values.put("document",doc.toString());
                    if (db.insertWithOnConflict("days",null,values,SQLiteDatabase.CONFLICT_REPLACE) < 0) {
                        throw new IllegalStateException("Diary write failed");
                    }
                }
            }
            db.execSQL("UPDATE ledger SET rev=rev+1");
            db.setTransactionSuccessful();
            return true;
        } finally {
            db.endTransaction();
        }
    }
}
