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
    private String runId;
    private InputConnection connection;
    private String failure;

    public void onCreate(Bundle args) {
        super.onCreate(args);
        action = args.getString("action");
        runId = args.getString("runId");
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
        result.putString("capture", runId + ":" + action);
        sendStatus(1, result);
    }
    // Drive the actual installed manager with a deliberately obsolete event count.
    // The probe APK compiles against the SDK only, so resolve RN classes in the host.
    private void owner(EditText field, int count, String value, boolean stale) throws Exception {
        ClassLoader loader = getTargetContext().getClassLoader();
        Class<?> manager = loader.loadClass("com.fullstackds.input.SettledInputManager");
        Class<?> view = loader.loadClass("com.facebook.react.views.textinput.ReactEditText");
        Class<?> array = loader.loadClass("com.facebook.react.bridge.ReadableArray");
        Class<?> values = loader.loadClass("com.facebook.react.bridge.JavaOnlyArray");
        if (Boolean.valueOf(stale).equals(view.getMethod("canUpdateWithEventCount", int.class).invoke(field, count))) {
            throw new IllegalStateException("Unexpected command freshness");
        }
        Object command = values.getMethod("of", Object[].class)
            .invoke(null, (Object)new Object[] {count, value, -1, -1});
        manager.getMethod("receiveCommand", view, String.class, array)
            .invoke(manager.getConstructor().newInstance(), field, "setTextAndSelection", command);
    }
    private InputConnection currentConnection(EditText field) throws Exception {
        // The adapter owns this field. Observe the connection installed by
        // Android during focus, without replacing it from the test thread.
        java.lang.reflect.Field active = field.getClass().getDeclaredField("activeConnection");
        active.setAccessible(true);
        return (InputConnection)active.get(field);
    }

    private boolean rightArrow(EditText field) {
        int key = android.view.KeyEvent.KEYCODE_DPAD_RIGHT;
        boolean handled = field.dispatchKeyEvent(new android.view.KeyEvent(android.view.KeyEvent.ACTION_DOWN, key));
        field.dispatchKeyEvent(new android.view.KeyEvent(android.view.KeyEvent.ACTION_UP, key));
        return handled;
    }

    void edit(String op, String text) {
        boolean second = "cancelSecond".equals(action) || "backspace".equals(action);
        EditText field = fields.get(second ? 1 : 0);
        if (connection == null) {
            runOnMainSync(() -> field.requestFocusFromTouch());
            waitForIdleSync();
            for (int i = 0; i < 100 && connection == null && failure == null; i++) {
                runOnMainSync(() -> {
                    try {
                        if (field.isFocused()) connection = currentConnection(field);
                    } catch (Exception ex) { failure = ex.toString(); }
                });
                if (connection == null) SystemClock.sleep(100);
            }
            if (failure != null) throw new IllegalStateException(failure);
            if (connection == null) throw new IllegalStateException("No active input connection after focus");
        }
        runOnMainSync(() -> {
            try {
                if (currentConnection(field) != connection) throw new IllegalStateException("Connection changed before " + op);
                boolean ok;
                Bundle raw = new Bundle();
                switch (op) {
                    case "receiveClipboard": {
                        // Dispatch Android's clipboard payload without reading or overwriting a system clipboard.
                        android.content.ClipData clip = android.content.ClipData.newPlainText("Code", text);
                        android.view.ContentInfo content = new android.view.ContentInfo.Builder(
                            clip, android.view.ContentInfo.SOURCE_CLIPBOARD).build();
                        ok = field.performReceiveContent(content) == null;
                        break;
                    }
                    case "autofill":
                        field.autofill(android.view.autofill.AutofillValue.forText(text));
                        ok = text.contentEquals(field.getText());
                        break;
                    case "arrow":
                        ok = rightArrow(field);
                        break;
                    case "pendingArrow":
                    case "refocus": {
                        InputConnection prior = connection;
                        if (!fields.get(1).requestFocusFromTouch() || field.isFocused()) {
                            throw new IllegalStateException("No blur");
                        }
                        prior.closeConnection();
                        if (!field.requestFocusFromTouch()) throw new IllegalStateException("No refocus");
                        if ("pendingArrow".equals(op)) {
                            if (currentConnection(field) != null || !field.isFocused()) {
                                throw new IllegalStateException("Connection gap not reached");
                            }
                            if (!rightArrow(field)) throw new IllegalStateException("Arrow not handled");
                        }
                        connection = field.onCreateInputConnection(new EditorInfo());
                        if (connection == null || connection == prior || !connection.beginBatchEdit()) {
                            throw new IllegalStateException("No refocused batch");
                        }
                        connection.endBatchEdit();
                        ok = true;
                        break;
                    }
                    case "commitDetach":
                    case "commitRestart": {
                        InputConnection prior = connection;
                        if (!prior.beginBatchEdit() || !prior.commitText(text, 1)) {
                            throw new IllegalStateException("Batch commit rejected");
                        }
                        if ("commitDetach".equals(op)) {
                            android.view.ViewGroup parent = (android.view.ViewGroup)field.getParent();
                            int index = parent.indexOfChild(field);
                            parent.removeViewAt(index);
                            if (field.isAttachedToWindow()) throw new IllegalStateException("Still attached");
                            parent.addView(field, index);
                            if (!field.isAttachedToWindow() || !field.requestFocusFromTouch()) {
                                throw new IllegalStateException("No reattachment");
                            }
                        }
                        connection = field.onCreateInputConnection(new EditorInfo());
                        if (connection == null || connection == prior) throw new IllegalStateException("No replacement");
                        if (prior.endBatchEdit()) throw new IllegalStateException("Retired batch still active");
                        ok = true;
                        break;
                    }
                    case "ownerBatch":
                        if (!connection.beginBatchEdit()) throw new IllegalStateException("No owner batch");
                        owner(field, 0, text, false);
                        connection.endBatchEdit();
                        ok = text.contentEquals(field.getText());
                        break;
                    case "restart": {
                        boolean batchRequested = "batchCancel".equals(action);
                        boolean beganBatch = batchRequested && connection.beginBatchEdit();
                        if (batchRequested && !beganBatch) {
                            throw new IllegalStateException("No batch before restart");
                        }
                        raw.putBoolean("beganBatch", beganBatch);
                        InputConnection prior = connection;
                        connection = field.onCreateInputConnection(new EditorInfo());
                        if (connection == null || connection == prior) throw new IllegalStateException("No replacement");
                        ok = true;
                        break;
                    }
                    case "closeDuringComposition": {
                        InputConnection prior = connection;
                        connection = field.onCreateInputConnection(new EditorInfo());
                        if (connection == null || connection == prior) throw new IllegalStateException("No replacement");
                        ok = connection.setComposingText(text, 1);
                        prior.closeConnection();
                        break;
                    }
                    case "staleOwner":
                        ok = connection.setComposingText(text, 1);
                        owner(field, 0, "", true);
                        break;
                    case "composeModern":
                        ok = connection.setComposingText(text, 1, new android.view.inputmethod.TextAttribute.Builder().build());
                        break;
                    case "commitModern":
                        ok = connection.commitText(text, 1, new android.view.inputmethod.TextAttribute.Builder().build());
                        break;
                    case "reconnect":
                        InputConnection previous = connection;
                        connection = field.onCreateInputConnection(new EditorInfo());
                        if (connection == null || connection == previous || !connection.beginBatchEdit()) {
                            throw new IllegalStateException("Expected a distinct active batch");
                        }
                        if (previous.commitText("9", 1)) throw new IllegalStateException("Stale commit accepted");
                        android.view.inputmethod.TextAttribute attributes = new android.view.inputmethod.TextAttribute.Builder().build();
                        if (previous.commitText("9", 1, attributes)) throw new IllegalStateException("Stale modern commit accepted");
                        if (previous.setComposingText("9", 1, attributes)) throw new IllegalStateException("Stale modern composition accepted");
                        if (previous.setComposingRegion(0, 0, attributes)) throw new IllegalStateException("Stale modern region accepted");
                        if (previous.replaceText(0, 0, "9", 1, attributes)) throw new IllegalStateException("Stale replacement accepted");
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
                raw.putString("operation", op);
                raw.putString("view", field.getClass().getName());
                raw.putBoolean("active", currentConnection(field) == connection);
                raw.putString("text", field.getText().toString());
                raw.putInt("spanStart", BaseInputConnection.getComposingSpanStart(field.getText()));
                raw.putInt("spanEnd", BaseInputConnection.getComposingSpanEnd(field.getText()));
                raw.putString("capture", runId + ":" + action);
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
            } else if ("closeDuringComposition".equals(action)) {
                edit("closeDuringComposition", "1");
                edit("commit", "");
            } else if ("staleFinish".equals(action) || "staleCancel".equals(action)) {
                edit("staleOwner", "1");
                edit("staleFinish".equals(action) ? "finish" : "commit", "");
            } else if ("modern".equals(action)) {
                edit("composeModern", "1");
                edit("commitModern", "2");
            } else if ("reconnect".equals(action)) {
                edit("reconnect", "1");
                edit("outer", "2");
            } else if ("nested".equals(action)) {
                edit("nested", "1");
                edit("outer", "2");
            } else if ("invalid".equals(action)) {
                edit("commit", "12a456");
            } else if ("receiveClipboard".equals(action) || "autofill".equals(action)) {
                edit(action, "123456");
            } else if ("arrow".equals(action)) {
                edit("arrow", "");
            } else if ("pendingArrow".equals(action) || "refocus".equals(action)) {
                edit("compose", "7");
                edit(action, "7");
            } else if ("commitDetach".equals(action) || "ownerBatch".equals(action) || "commitRestart".equals(action)) {
                edit(action, "4");
            } else if ("restartFinish".equals(action) || "restartCancel".equals(action) || "batchCancel".equals(action)) {
                edit("compose", "7");
                edit("restart", "7");
                edit("restartFinish".equals(action) ? "finish" : "commit", "");
            } else if ("insert".equals(action)) {
                edit("commit", "123456");
            } else throw new IllegalArgumentException(action);
            out.putString("probe", "captured:" + action + ":" + runId);
            finish(Activity.RESULT_OK,out);
        } catch (Throwable ex) {
            out.putString("failure",ex.toString());
            finish(Activity.RESULT_CANCELED,out);
        }
    }
}
