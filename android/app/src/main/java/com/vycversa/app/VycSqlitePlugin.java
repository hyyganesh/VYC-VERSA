package com.vycversa.app;

import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import android.database.sqlite.SQLiteStatement;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.channels.FileChannel;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

@CapacitorPlugin(name = "VycSqlite")
public class VycSqlitePlugin extends Plugin {

    private static final String DB_NAME = "vyc_versa.db";
    private static final int INITIAL_NATIVE_VERSION = 1;
    private VycDbOpenHelper dbHelper;
    private final Object dbLock = new Object();

    private static class VycDbOpenHelper extends SQLiteOpenHelper {
        VycDbOpenHelper(Context context) {
            super(context, DB_NAME, null, INITIAL_NATIVE_VERSION);
        }

        @Override
        public void onConfigure(SQLiteDatabase db) {
            super.onConfigure(db);
            db.setForeignKeyConstraintsEnabled(true);
            try {
                db.enableWriteAheadLogging();
            } catch (Throwable ignored) {
                // Fall back to default journal mode if WAL unavailable
            }
        }

        @Override
        public void onCreate(SQLiteDatabase db) {
            // Schema DDL is driven via TypeScript sequential migrations in schema_migrations
        }

        @Override
        public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
            // Managed by TypeScript sequential migrations in schema_migrations
        }
    }

    private SQLiteDatabase getDb() {
        synchronized (dbLock) {
            if (dbHelper == null) {
                dbHelper = new VycDbOpenHelper(getContext().getApplicationContext());
            }
            return dbHelper.getWritableDatabase();
        }
    }

    private void closeDbHelper() {
        synchronized (dbLock) {
            if (dbHelper != null) {
                try {
                    dbHelper.close();
                } catch (Throwable ignored) {
                }
                dbHelper = null;
            }
        }
    }

    @Override
    protected void handleOnDestroy() {
        closeDbHelper();
        super.handleOnDestroy();
    }

    private static Object[] toBindArgs(JSArray params) {
        if (params == null || params.length() == 0) {
            return new Object[0];
        }
        Object[] out = new Object[params.length()];
        for (int i = 0; i < params.length(); i++) {
            Object val = params.opt(i);
            if (val == null || val == JSONObject.NULL) {
                out[i] = null;
            } else if (val instanceof Boolean) {
                out[i] = ((Boolean) val) ? 1 : 0;
            } else {
                out[i] = val;
            }
        }
        return out;
    }

    private static String[] toStringArgs(JSArray params) {
        if (params == null || params.length() == 0) {
            return new String[0];
        }
        String[] out = new String[params.length()];
        for (int i = 0; i < params.length(); i++) {
            Object val = params.opt(i);
            if (val == null || val == JSONObject.NULL) {
                out[i] = null;
            } else if (val instanceof Boolean) {
                out[i] = ((Boolean) val) ? "1" : "0";
            } else {
                out[i] = String.valueOf(val);
            }
        }
        return out;
    }

    private static List<String> splitSqlStatements(String script) {
        List<String> statements = new ArrayList<>();
        if (script == null || script.trim().isEmpty()) {
            return statements;
        }
        StringBuilder current = new StringBuilder();
        boolean inSingleQuote = false;
        boolean inDoubleQuote = false;
        boolean inLineComment = false;

        for (int i = 0; i < script.length(); i++) {
            char c = script.charAt(i);
            char next = (i + 1 < script.length()) ? script.charAt(i + 1) : '\0';

            if (inLineComment) {
                if (c == '\n') {
                    inLineComment = false;
                    current.append(c);
                }
                continue;
            }

            if (!inSingleQuote && !inDoubleQuote && c == '-' && next == '-') {
                inLineComment = true;
                i++;
                continue;
            }

            if (c == '\'' && !inDoubleQuote) {
                if (inSingleQuote && next == '\'') {
                    current.append("''");
                    i++;
                    continue;
                }
                inSingleQuote = !inSingleQuote;
            } else if (c == '"' && !inSingleQuote) {
                inDoubleQuote = !inDoubleQuote;
            }

            if (c == ';' && !inSingleQuote && !inDoubleQuote) {
                String trimmed = current.toString().trim();
                if (!trimmed.isEmpty()) {
                    statements.add(trimmed);
                }
                current.setLength(0);
            } else {
                current.append(c);
            }
        }

        String tail = current.toString().trim();
        if (!tail.isEmpty()) {
            statements.add(tail);
        }
        return statements;
    }

    @PluginMethod
    public void execute(PluginCall call) {
        String statements = call.getString("statements", "");
        if (statements == null || statements.trim().isEmpty()) {
            JSObject ret = new JSObject();
            ret.put("executed", 0);
            call.resolve(ret);
            return;
        }

        synchronized (dbLock) {
            SQLiteDatabase db = getDb();
            List<String> list = splitSqlStatements(statements);
            int executed = 0;
            db.beginTransaction();
            try {
                for (String stmt : list) {
                    if (stmt.toUpperCase().startsWith("PRAGMA ")) {
                        Cursor c = db.rawQuery(stmt, null);
                        c.close();
                    } else {
                        db.execSQL(stmt);
                    }
                    executed++;
                }
                db.setTransactionSuccessful();
                JSObject ret = new JSObject();
                ret.put("executed", executed);
                call.resolve(ret);
            } catch (Exception ex) {
                call.reject("SQLite execute failed: " + ex.getMessage(), ex);
            } finally {
                db.endTransaction();
            }
        }
    }

    @PluginMethod
    public void run(PluginCall call) {
        String sql = call.getString("sql", "");
        if (sql == null || sql.trim().isEmpty()) {
            call.reject("SQL statement is required.");
            return;
        }
        JSArray params = call.getArray("params", new JSArray());
        synchronized (dbLock) {
            SQLiteDatabase db = getDb();
            try {
                Object[] bindArgs = toBindArgs(params);
                String upper = sql.trim().toUpperCase();
                if (upper.startsWith("INSERT") || upper.startsWith("REPLACE")) {
                    SQLiteStatement compiled = db.compileStatement(sql);
                    try {
                        bindStatementArgs(compiled, bindArgs);
                        long rowId = compiled.executeInsert();
                        JSObject ret = new JSObject();
                        ret.put("changes", rowId >= 0 ? 1 : 0);
                        ret.put("lastInsertRowId", rowId);
                        call.resolve(ret);
                    } finally {
                        compiled.close();
                    }
                } else if (upper.startsWith("UPDATE") || upper.startsWith("DELETE")) {
                    SQLiteStatement compiled = db.compileStatement(sql);
                    try {
                        bindStatementArgs(compiled, bindArgs);
                        int changes = compiled.executeUpdateDelete();
                        JSObject ret = new JSObject();
                        ret.put("changes", changes);
                        ret.put("lastInsertRowId", 0);
                        call.resolve(ret);
                    } finally {
                        compiled.close();
                    }
                } else {
                    if (bindArgs.length > 0) {
                        db.execSQL(sql, bindArgs);
                    } else {
                        db.execSQL(sql);
                    }
                    JSObject ret = new JSObject();
                    ret.put("changes", 0);
                    ret.put("lastInsertRowId", 0);
                    call.resolve(ret);
                }
            } catch (Exception ex) {
                call.reject("SQLite run failed: " + ex.getMessage(), ex);
            }
        }
    }

    @PluginMethod
    public void query(PluginCall call) {
        String sql = call.getString("sql", "");
        if (sql == null || sql.trim().isEmpty()) {
            call.reject("SQL query is required.");
            return;
        }
        JSArray params = call.getArray("params", new JSArray());
        synchronized (dbLock) {
            SQLiteDatabase db = getDb();
            Cursor cursor = null;
            try {
                cursor = db.rawQuery(sql, toStringArgs(params));
                JSArray rows = new JSArray();
                String[] colNames = cursor.getColumnNames();
                while (cursor.moveToNext()) {
                    JSObject row = new JSObject();
                    for (int i = 0; i < colNames.length; i++) {
                        int type = cursor.getType(i);
                        if (type == Cursor.FIELD_TYPE_NULL) {
                            row.put(colNames[i], JSONObject.NULL);
                        } else if (type == Cursor.FIELD_TYPE_INTEGER) {
                            row.put(colNames[i], cursor.getLong(i));
                        } else if (type == Cursor.FIELD_TYPE_FLOAT) {
                            row.put(colNames[i], cursor.getDouble(i));
                        } else if (type == Cursor.FIELD_TYPE_BLOB) {
                            row.put(colNames[i], Base64.encodeToString(cursor.getBlob(i), Base64.NO_WRAP));
                        } else {
                            row.put(colNames[i], cursor.getString(i));
                        }
                    }
                    rows.put(row);
                }
                JSObject ret = new JSObject();
                ret.put("rows", rows);
                call.resolve(ret);
            } catch (Exception ex) {
                call.reject("SQLite query failed: " + ex.getMessage(), ex);
            } finally {
                if (cursor != null) {
                    cursor.close();
                }
            }
        }
    }

    @PluginMethod
    public void executeBatch(PluginCall call) {
        JSArray ops = call.getArray("operations", new JSArray());
        synchronized (dbLock) {
            SQLiteDatabase db = getDb();
            int totalChanges = 0;
            db.beginTransaction();
            try {
                for (int i = 0; i < ops.length(); i++) {
                    JSONObject op = ops.optJSONObject(i);
                    if (op == null) continue;
                    String sql = op.optString("sql", "");
                    if (sql.trim().isEmpty()) continue;
                    JSONArray rawParams = op.optJSONArray("params");
                    JSArray params = rawParams != null ? JSArray.from(jsonArrayToObjects(rawParams)) : new JSArray();
                    Object[] bindArgs = toBindArgs(params);
                    if (bindArgs.length > 0) {
                        db.execSQL(sql, bindArgs);
                    } else {
                        db.execSQL(sql);
                    }
                    totalChanges++;
                }
                db.setTransactionSuccessful();
                JSObject ret = new JSObject();
                ret.put("statements", totalChanges);
                call.resolve(ret);
            } catch (Exception ex) {
                call.reject("SQLite batch transaction failed: " + ex.getMessage(), ex);
            } finally {
                db.endTransaction();
            }
        }
    }

    @PluginMethod
    public void backup(PluginCall call) {
        String label = call.getString("label", "manual");
        String safeLabel = label != null ? label.replaceAll("[^a-zA-Z0-9_-]", "_") : "manual";
        synchronized (dbLock) {
            try {
                SQLiteDatabase db = getDb();
                Cursor c = db.rawQuery("PRAGMA wal_checkpoint(TRUNCATE)", null);
                c.close();
                closeDbHelper();

                File dbFile = getContext().getDatabasePath(DB_NAME);
                File backupDir = new File(getContext().getFilesDir(), "vyc_backups");
                if (!backupDir.exists()) {
                    backupDir.mkdirs();
                }
                File outFile = new File(backupDir, "vyc_versa_" + safeLabel + "_" + System.currentTimeMillis() + ".db");
                copyFile(dbFile, outFile);

                JSObject ret = new JSObject();
                ret.put("path", outFile.getAbsolutePath());
                ret.put("size", outFile.length());
                call.resolve(ret);
            } catch (Exception ex) {
                call.reject("SQLite backup failed: " + ex.getMessage(), ex);
            }
        }
    }

    @PluginMethod
    public void restore(PluginCall call) {
        String path = call.getString("path", "");
        if (path == null || path.trim().isEmpty()) {
            call.reject("Backup file path is required.");
            return;
        }
        synchronized (dbLock) {
            try {
                File src = new File(path);
                if (!src.exists() || !src.isFile()) {
                    call.reject("Backup file does not exist.");
                    return;
                }
                closeDbHelper();
                File dbFile = getContext().getDatabasePath(DB_NAME);
                copyFile(src, dbFile);
                File walFile = new File(dbFile.getAbsolutePath() + "-wal");
                File shmFile = new File(dbFile.getAbsolutePath() + "-shm");
                if (walFile.exists()) walFile.delete();
                if (shmFile.exists()) shmFile.delete();
                getDb();

                JSObject ret = new JSObject();
                ret.put("restored", true);
                call.resolve(ret);
            } catch (Exception ex) {
                call.reject("SQLite restore failed: " + ex.getMessage(), ex);
            }
        }
    }

    private static void bindStatementArgs(SQLiteStatement stmt, Object[] args) {
        stmt.clearBindings();
        for (int i = 0; i < args.length; i++) {
            int idx = i + 1;
            Object v = args[i];
            if (v == null) {
                stmt.bindNull(idx);
            } else if (v instanceof Integer) {
                stmt.bindLong(idx, ((Integer) v).longValue());
            } else if (v instanceof Long) {
                stmt.bindLong(idx, (Long) v);
            } else if (v instanceof Float) {
                stmt.bindDouble(idx, ((Float) v).doubleValue());
            } else if (v instanceof Double) {
                stmt.bindDouble(idx, (Double) v);
            } else {
                stmt.bindString(idx, String.valueOf(v));
            }
        }
    }

    private static Object[] jsonArrayToObjects(JSONArray arr) throws JSONException {
        Object[] out = new Object[arr.length()];
        for (int i = 0; i < arr.length(); i++) {
            out[i] = arr.get(i);
        }
        return out;
    }

    private static void copyFile(File src, File dst) throws Exception {
        try (FileInputStream in = new FileInputStream(src);
             FileOutputStream out = new FileOutputStream(dst);
             FileChannel inChan = in.getChannel();
             FileChannel outChan = out.getChannel()) {
            outChan.transferFrom(inChan, 0, inChan.size());
        }
    }
}
