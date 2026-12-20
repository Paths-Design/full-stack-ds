package com.fullstackds.input;

import android.text.Editable;
import android.text.TextWatcher;
import android.view.KeyEvent;
import android.view.inputmethod.BaseInputConnection;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputConnection;
import android.view.inputmethod.InputConnectionWrapper;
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
  private boolean detached;
  private String delivered = "";

  SettledEditText(ThemedReactContext context) {
    super(context);
    addTextChangedListener(new TextWatcher() {
      public void beforeTextChanged(CharSequence s,int start,int count,int after) {}
      public void onTextChanged(CharSequence s,int start,int before,int count) {}
      public void afterTextChanged(Editable text) { settle(); }
    });
  }
  void rememberOwner() {
    if (applyingOwner || depth > 0 || batchDepth > 0) return;
    delivered = getText().toString();
  }
  private void settle() {
    if (applyingOwner || detached || depth > 0 || batchDepth > 0) return;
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
  @Override public InputConnection onCreateInputConnection(EditorInfo attrs) {
    InputConnection base = super.onCreateInputConnection(attrs);
    if (base == null) return null;
    return new InputConnectionWrapper(base,false) {
      @Override public boolean beginBatchEdit() {
        batchDepth++;
        return super.beginBatchEdit();
      }
      @Override public boolean endBatchEdit() {
        try { return transaction(() -> super.endBatchEdit()); }
        finally { batchDepth=Math.max(0,batchDepth-1); settle(); }
      }
      @Override public boolean setComposingText(CharSequence text,int cursor) {
        return transaction(() -> super.setComposingText(text,cursor));
      }
      @Override public boolean setComposingRegion(int start,int end) {
        return transaction(() -> super.setComposingRegion(start,end));
      }
      @Override public boolean finishComposingText() {
        return transaction(() -> super.finishComposingText());
      }
      @Override public boolean commitText(CharSequence text,int cursor) {
        return transaction(() -> super.commitText(text,cursor));
      }
      @Override public boolean deleteSurroundingText(int before,int after) {
        return transaction(() -> super.deleteSurroundingText(before,after));
      }
      @Override public boolean deleteSurroundingTextInCodePoints(int before,int after) {
        return transaction(() -> super.deleteSurroundingTextInCodePoints(before,after));
      }
      @Override public boolean sendKeyEvent(KeyEvent event) {
        return transaction(() -> super.sendKeyEvent(event));
      }
      @Override public void closeConnection() {
        depth++;
        try { super.closeConnection(); }
        finally { depth--; batchDepth=0; }
      }
    };
  }
  @Override public void onAttachedToWindow() { detached=false; super.onAttachedToWindow(); }
  @Override protected void onDetachedFromWindow() { detached=true; batchDepth=0; super.onDetachedFromWindow(); }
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
