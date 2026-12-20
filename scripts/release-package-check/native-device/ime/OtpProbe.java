package probe.otp;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.BaseInputConnection;
import android.view.inputmethod.InputConnection;
import android.widget.EditText;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;

/** Runs inside the debug-signed packed consumer. Status records are observations only. */
public final class OtpProbe extends Instrumentation {
    private final List<EditText> fields = new ArrayList<>();
    private final List<String> labels = new ArrayList<>();
    private Activity activity;
    private String action;
    private InputConnection connection;
    private String failure;

    public void onCreate(Bundle args) {
        super.onCreate(args);
        action = args.getString("action");
        start();
    }
    void walk(View v) {
        if (v instanceof EditText) fields.add((EditText)v);
        else if (v instanceof TextView) labels.add(((TextView)v).getText().toString());
        if (v instanceof ViewGroup) {
            ViewGroup group = (ViewGroup)v;
            for (int i = 0; i < group.getChildCount(); i++) walk(group.getChildAt(i));
        }
    }
    void inspect(String phase) {
        Bundle result = new Bundle();
        runOnMainSync(() -> {
            fields.clear();
            labels.clear();
            walk(activity.getWindow().getDecorView());
            result.putString("phase", phase);
            result.putString("labels", new JSONArray(labels).toString());
            List<String> digits = new ArrayList<>();
            for (EditText field : fields) digits.add(field.getText().toString());
            result.putString("digits",new JSONArray(digits).toString());
            result.putInt("focus",fields.indexOf(activity.getCurrentFocus()));
        });
        if (fields.size() != 6) throw new IllegalStateException("Expected six inputs, got " + fields.size());
        sendStatus(1, result);
    }
    void edit(String op, String text) {
        runOnMainSync(() -> {
            try {
                boolean second = "cancelSecond".equals(action) || "backspace".equals(action);
                EditText field = fields.get(second ? 1 : 0);
                if (connection == null) {
                    field.requestFocusFromTouch();
                    connection = field.onCreateInputConnection(new EditorInfo());
                }
                boolean ok;
                switch (op) {
                    case "reconnect":
                        InputConnection previous = connection;
                        connection = field.onCreateInputConnection(new EditorInfo());
                        if (connection == null || connection == previous || !connection.beginBatchEdit()) {
                            throw new IllegalStateException("Expected a distinct active batch");
                        }
                        previous.closeConnection();
                        ok = connection.commitText(text, 1);
                        break;
                    case "nested":
                        ok = connection.beginBatchEdit() && connection.beginBatchEdit()
                            && connection.commitText(text, 1) && connection.endBatchEdit();
                        break;
                    case "outer":
                        // The final endBatchEdit returns false when no batch remains.
                        ok = connection.setSelection(0, field.length()) && connection.commitText(text, 1);
                        connection.endBatchEdit();
                        break;
                    case "delete": ok = connection.deleteSurroundingText(1, 0); break;
                    case "compose": ok = connection.setComposingText(text, 1); break;
                    case "finish": ok = connection.finishComposingText(); break;
                    case "commit": ok = connection.commitText(text, 1); break;
                    default: throw new IllegalArgumentException(op);
                }
                if (!ok) failure = "InputConnection rejected " + op;
                Bundle raw = new Bundle();
                raw.putString("operation", op);
                raw.putString("text", field.getText().toString());
                raw.putInt("spanStart", BaseInputConnection.getComposingSpanStart(field.getText()));
                raw.putInt("spanEnd", BaseInputConnection.getComposingSpanEnd(field.getText()));
                sendStatus(2, raw);
            } catch (Exception ex) { failure = ex.toString(); }
        });
        if (failure != null) throw new IllegalStateException(failure);
        SystemClock.sleep(2000);
        inspect(op + ":" + text);
    }
    public void onStart() {
        Bundle out = new Bundle();
        try {
            Intent intent = getTargetContext().getPackageManager().getLaunchIntentForPackage("com.fsdspackedconsumer");
            activity = startActivitySync(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            for (int n = 0; n < 80; n++) {
                SystemClock.sleep(500);
                runOnMainSync(() -> {
                    fields.clear(); labels.clear();
                    walk(activity.getWindow().getDecorView());
                });
                if (fields.size()==6) break;
            }
            inspect("initial");
            if ("control".equals(action)) {
                edit("commit", "2");
            } else if ("finish".equals(action)) {
                edit("compose", "1");
                edit("finish", "");
            } else if ("backspace".equals(action)) {
                edit("delete", "");
            } else if ("cancel".equals(action) || "cancelSecond".equals(action)) {
                edit("compose", "1");
                edit("commit", "");
            } else if ("compose".equals(action)) {
                edit("compose", "1");
                edit("commit", "2");
            } else if ("reconnect".equals(action)) {
                edit("reconnect", "1");
                edit("outer", "2");
            } else if ("nested".equals(action)) {
                edit("nested", "1");
                edit("outer", "2");
            } else if ("invalid".equals(action)) {
                edit("commit", "12a456");
            } else if ("insert".equals(action)) {
                edit("commit", "123456");
            } else throw new IllegalArgumentException(action);
            out.putString("probe", "captured");
            finish(Activity.RESULT_OK,out);
        } catch (Throwable ex) {
            out.putString("failure",ex.toString());
            finish(Activity.RESULT_CANCELED,out);
        }
    }
}
