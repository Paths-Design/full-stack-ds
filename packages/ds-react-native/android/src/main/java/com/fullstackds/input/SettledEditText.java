package com.fullstackds.input;

import android.annotation.TargetApi;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.KeyEvent;
import android.view.inputmethod.BaseInputConnection;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputConnection;
import android.view.inputmethod.InputConnectionWrapper;
import android.view.inputmethod.TextAttribute;
import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.uimanager.ThemedReactContext;
import com.facebook.react.uimanager.UIManagerHelper;
import com.facebook.react.uimanager.events.Event;
import com.facebook.react.uimanager.events.EventDispatcher;
import com.facebook.react.views.textinput.ReactEditText;

final class SettledEditText extends ReactEditText {
  boolean applyingOwner;
  private int depth;
  private int batchDepth;
  private InputConnection activeConnection;
  private boolean detached;
  private boolean committedWhileDetaching;
  private int restartStart = -1;
  private int restartEnd;
  private String delivered = "";

  SettledEditText(ThemedReactContext context) {
    super(context);
    addTextChangedListener(new TextWatcher() {
      public void beforeTextChanged(CharSequence s,int start,int count,int after) {}
      public void onTextChanged(CharSequence s,int start,int before,int count) {}
      public void afterTextChanged(Editable text) {
        restartStart = -1;
        settle();
      }
    });
  }
  void rememberOwner(String value) {
    // The parent can update during an IME batch. Record only the text that
    // the command actually installed, never an unrelated in-flight edit.
    if (value != null && value.contentEquals(getText())) delivered = value;
  }
  private void settle() {
    if (applyingOwner || detached || restartStart >= 0 || depth > 0 || batchDepth > 0) return;
    Editable text = getText();
    if (BaseInputConnection.getComposingSpanStart(text) >= 0
        || BaseInputConnection.getComposingSpanEnd(text) >= 0) return;
    String next = text.toString();
    if (next.equals(delivered)) return;
    delivered = next;
    int count = incrementAndGetEventCounter();
    ThemedReactContext context = (ThemedReactContext)getContext();
    EventDispatcher dispatcher = UIManagerHelper.getEventDispatcherForReactTag(context,getId());
    if (dispatcher != null) dispatcher.dispatchEvent(new SettledEvent(context.getSurfaceId(),getId(),next,count));
  }
  private interface Operation { boolean run(); }
  private boolean transaction(Operation op) {
    depth++;
    try { return op.run(); }
    finally { depth--; settle(); }
  }
  private boolean canNavigate() {
    Editable text = getText();
    return !detached && restartStart < 0 && isFocused() && !applyingOwner && depth == 0
        && BaseInputConnection.getComposingSpanStart(text) < 0
        && BaseInputConnection.getComposingSpanEnd(text) < 0;
  }

  private void navigate(String key) {
    ThemedReactContext context = (ThemedReactContext)getContext();
    EventDispatcher dispatcher = UIManagerHelper.getEventDispatcherForReactTag(context, getId());
    if (dispatcher != null) {
      dispatcher.dispatchEvent(new NavigationEvent(context.getSurfaceId(), getId(), key));
    }
  }

  @Override public boolean onKeyDown(int key, KeyEvent event) {
    // During connection replacement the editable temporarily has no spans.
    // Do not let the platform move focus or edit the unmarked preedit either.
    if (restartStart >= 0 && (key == KeyEvent.KEYCODE_DPAD_LEFT
        || key == KeyEvent.KEYCODE_DPAD_RIGHT || key == KeyEvent.KEYCODE_DEL)) return true;
    if (canNavigate() && batchDepth == 0) {
      if (key == KeyEvent.KEYCODE_DEL && length() == 0) {
        navigate("Backspace");
        return true;
      }
      if (key == KeyEvent.KEYCODE_DPAD_LEFT || key == KeyEvent.KEYCODE_DPAD_RIGHT) {
        navigate(key == KeyEvent.KEYCODE_DPAD_LEFT ? "ArrowLeft" : "ArrowRight");
        return true;
      }
    }
    return super.onKeyDown(key, event);
  }

  @Override public InputConnection onCreateInputConnection(EditorInfo attrs) {
    // ReactEditText synthesizes Backspace for an empty commit, including
    // cancellation of a composing span. Only navigate from an empty field.
    setOnKeyPress(false);
    // BaseInputConnection.closeConnection finishes spans on the shared Editable.
    // Retire the previous wrapper before a replacement can start composing.
    if (activeConnection != null) activeConnection.closeConnection();
    InputConnection base = super.onCreateInputConnection(attrs);
    // Restarting the keyboard can create the next connection before closing
    // the old one. Only the current connection can settle its own edits.
    activeConnection = null;
    batchDepth = 0;
    if (base == null) return null;
    if (restartStart >= 0 && isFocused() && !detached && restartEnd <= length()) {
      base.setComposingRegion(restartStart, restartEnd);
    }
    restartStart = -1;
    activeConnection = new InputConnectionWrapper(base, false) {
      private boolean pendingBackspace;
      private boolean closed;

      private boolean transaction(Operation operation) {
        return this == activeConnection && !closed && !detached
            && SettledEditText.this.transaction(operation);
      }

      private boolean deletion(Operation operation) {
        boolean empty = canNavigate() && length() == 0;
        boolean accepted = transaction(operation);
        if (accepted && empty && length() == 0 && canNavigate()) {
          if (batchDepth == 0) navigate("Backspace");
          else pendingBackspace = true;
        }
        return accepted;
      }

      @Override public boolean beginBatchEdit() {
        if (this != activeConnection || closed || detached) return false;
        if (!super.beginBatchEdit()) return false;
        batchDepth++;
        return true;
      }
      @Override public boolean endBatchEdit() {
        if (this != activeConnection || closed || batchDepth == 0) return false;
        try { return transaction(() -> super.endBatchEdit()); }
        finally {
          batchDepth = Math.max(0, batchDepth - 1);
          settle();
          if (batchDepth == 0 && pendingBackspace) {
            pendingBackspace = false;
            if (length() == 0 && canNavigate()) navigate("Backspace");
          }
        }
      }
      @Override public boolean setComposingText(CharSequence text,int cursor) {
        pendingBackspace = false;
        return transaction(() -> super.setComposingText(text,cursor));
      }
      @Override public boolean setComposingRegion(int start,int end) {
        return transaction(() -> super.setComposingRegion(start,end));
      }
      @Override public boolean finishComposingText() {
        return transaction(() -> super.finishComposingText());
      }
      @Override public boolean commitText(CharSequence text,int cursor) {
        if (text.length() == 0) return deletion(() -> super.commitText(text, cursor));
        pendingBackspace = false;
        return transaction(() -> super.commitText(text,cursor));
      }
      // InputConnectionWrapper delegates these overloads directly to the base
      // connection, bypassing the two-argument methods above.
      @TargetApi(33)
      @Override public boolean setComposingText(CharSequence text, int cursor, TextAttribute attributes) {
        pendingBackspace = false;
        return transaction(() -> super.setComposingText(text, cursor, attributes));
      }
      @TargetApi(33)
      @Override public boolean setComposingRegion(int start, int end, TextAttribute attributes) {
        return transaction(() -> super.setComposingRegion(start, end, attributes));
      }
      @TargetApi(33)
      @Override public boolean commitText(CharSequence text, int cursor, TextAttribute attributes) {
        if (text.length() == 0) return deletion(() -> super.commitText(text, cursor, attributes));
        pendingBackspace = false;
        return transaction(() -> super.commitText(text, cursor, attributes));
      }
      @TargetApi(34)
      @Override public boolean replaceText(int start, int end, CharSequence text, int cursor, TextAttribute attributes) {
        pendingBackspace = false;
        return transaction(() -> super.replaceText(start, end, text, cursor, attributes));
      }
      @Override public boolean deleteSurroundingText(int before,int after) {
        if (before > 0 && after == 0) return deletion(() -> super.deleteSurroundingText(before, after));
        return transaction(() -> super.deleteSurroundingText(before,after));
      }
      @Override public boolean deleteSurroundingTextInCodePoints(int before,int after) {
        if (before > 0 && after == 0) return deletion(() -> super.deleteSurroundingTextInCodePoints(before, after));
        return transaction(() -> super.deleteSurroundingTextInCodePoints(before,after));
      }
      @Override public boolean sendKeyEvent(KeyEvent event) {
        return transaction(() -> super.sendKeyEvent(event));
      }
      @Override public void closeConnection() {
        if (closed) return;
        // The retired connection cannot end its own batch. Flush committed
        // text once here, but never release an unfinished composing range.
        boolean interruptedCommit = this == activeConnection && batchDepth > 0
            && BaseInputConnection.getComposingSpanStart(getText()) < 0
            && BaseInputConnection.getComposingSpanEnd(getText()) < 0;
        closed = true;
        // Closing removes composing spans, including when focus moves away.
        // Preserve them until a replacement connects or a text edit invalidates
        // the saved range. An empty batch on refocus cannot confirm preedit.
        if (this == activeConnection) {
          restartStart = BaseInputConnection.getComposingSpanStart(getText());
          restartEnd = BaseInputConnection.getComposingSpanEnd(getText());
        }
        depth++;
        try { super.closeConnection(); }
        finally {
          depth--;
          if (this == activeConnection) {
            activeConnection = null;
            batchDepth = 0;
            if (interruptedCommit) {
              if (detached) committedWhileDetaching = true;
              else settle();
            }
          }
        }
      }
    };
    return activeConnection;
  }
  @Override public void onAttachedToWindow() {
    detached = false;
    super.onAttachedToWindow();
    // A permanently removed field must not dispatch an event. On reattachment
    // deliver only a committed batch that still differs from the current owner.
    if (committedWhileDetaching) {
      committedWhileDetaching = false;
      settle();
    }
  }
  @Override protected void onDetachedFromWindow() {
    detached = true;
    if (activeConnection != null) activeConnection.closeConnection();
    batchDepth = 0;
    super.onDetachedFromWindow();
  }
  private static final class NavigationEvent extends Event<NavigationEvent> {
    private final String key;

    NavigationEvent(int surface, int view, String key) {
      super(surface, view);
      this.key = key;
    }

    @Override public String getEventName() { return "topKeyPress"; }
    @Override public boolean canCoalesce() { return false; }
    @Override protected WritableMap getEventData() {
      WritableMap map = Arguments.createMap();
      map.putString("key", key);
      return map;
    }
  }

  private static final class SettledEvent extends Event<SettledEvent> {
    private final String text;
    private final int count;
    SettledEvent(int surface,int view,String text,int count) { super(surface,view); this.text=text; this.count=count; }
    @Override public String getEventName() { return "topSettledText"; }
    @Override public boolean canCoalesce() { return false; }
    @Override protected WritableMap getEventData() {
      WritableMap map=Arguments.createMap(); map.putInt("target",getViewTag()); map.putString("text",text); map.putInt("eventCount",count); return map;
    }
  }
}
