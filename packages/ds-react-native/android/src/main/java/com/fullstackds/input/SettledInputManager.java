package com.fullstackds.input;

import android.text.InputType;
import android.view.ViewGroup;
import com.facebook.react.bridge.ReadableArray;
import com.facebook.react.uimanager.ThemedReactContext;
import com.facebook.react.views.textinput.ReactEditText;
import com.facebook.react.views.textinput.ReactTextInputManager;
import java.util.HashMap;
import java.util.Map;

public final class SettledInputManager extends ReactTextInputManager {
  @Override public String getName() { return "FsdsSettledTextInput"; }
  @Override public ReactEditText createViewInstance(ThemedReactContext context) {
    SettledEditText input = new SettledEditText(context);
    input.setInputType(input.getInputType() & ~InputType.TYPE_TEXT_FLAG_MULTI_LINE);
    input.setReturnKeyType("done");
    input.setLayoutParams(new ViewGroup.LayoutParams(-2, -2));
    return input;
  }
  @Override public Map<String,Object> getExportedCustomDirectEventTypeConstants() {
    Map<String,Object> events = new HashMap<>(super.getExportedCustomDirectEventTypeConstants());
    Map<String,String> registration = new HashMap<>();
    registration.put("registrationName", "onSettledText");
    events.put("topSettledText", registration);
    return events;
  }
  @Override public void receiveCommand(ReactEditText view, String command, ReadableArray args) {
    if (!"setTextAndSelection".equals(command)) {
      super.receiveCommand(view, command, args);
      return;
    }
    SettledEditText input = (SettledEditText)view;
    // RN drops commands older than the latest native edit. Recording the
    // provisional native text for such a command would hide the real finish.
    if (args != null && !input.canUpdateWithEventCount(args.getInt(0))) return;
    input.applyingOwner = true;
    try { super.receiveCommand(view, command, args); }
    finally { input.applyingOwner = false; }
    if (args != null && !args.isNull(1)) input.rememberOwner(args.getString(1));
  }
}
