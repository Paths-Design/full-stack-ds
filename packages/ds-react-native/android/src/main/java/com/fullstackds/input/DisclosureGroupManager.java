package com.fullstackds.input;

import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import com.facebook.react.uimanager.ThemedReactContext;
import com.facebook.react.views.view.ReactViewGroup;
import com.facebook.react.views.view.ReactViewManager;
import java.util.ArrayList;
import java.util.List;

/** Native focus order follows mounted headings, independent of JS registration order. */
public final class DisclosureGroupManager extends ReactViewManager {
  @Override public String getName() { return "FsdsDisclosureGroup"; }

  @Override public ReactViewGroup createViewInstance(ThemedReactContext context) {
    return new Group(context);
  }

  public static final class HeadingManager extends ReactViewManager {
    @Override public String getName() { return "FsdsDisclosureHeading"; }

    @Override public ReactViewGroup createViewInstance(ThemedReactContext context) {
      return new Heading(context);
    }
  }

  private static final class Heading extends ReactViewGroup {
    Heading(ThemedReactContext context) { super(context); }
  }

  private static final class Group extends ReactViewGroup {
    Group(ThemedReactContext context) { super(context); }

    private static void collect(ViewGroup parent, List<View> triggers) {
      for (int i = 0; i < parent.getChildCount(); i++) {
        View child = parent.getChildAt(i);
        if (child instanceof Group || child.getVisibility() != View.VISIBLE) continue;
        if (child instanceof Heading) {
          Heading heading = (Heading) child;
          if (heading.getChildCount() != 1) continue;
          View trigger = heading.getChildAt(0);
          if (trigger.isShown() && trigger.isFocusable() && trigger.isEnabled()) {
            triggers.add(trigger);
          }
        } else if (child instanceof ViewGroup) {
          collect((ViewGroup) child, triggers);
        }
      }
    }

    @Override public boolean dispatchKeyEvent(KeyEvent event) {
      int key = event.getKeyCode();
      if (event.getAction() != KeyEvent.ACTION_DOWN || !event.hasNoModifiers()
          || (key != KeyEvent.KEYCODE_DPAD_DOWN && key != KeyEvent.KEYCODE_DPAD_UP
              && key != KeyEvent.KEYCODE_MOVE_HOME && key != KeyEvent.KEYCODE_MOVE_END)) {
        return super.dispatchKeyEvent(event);
      }
      List<View> triggers = new ArrayList<>();
      collect(this, triggers);
      int current = triggers.indexOf(findFocus());
      if (current < 0) return super.dispatchKeyEvent(event);
      int count = triggers.size();
      int next;
      switch (key) {
        case KeyEvent.KEYCODE_MOVE_HOME: next = 0; break;
        case KeyEvent.KEYCODE_MOVE_END: next = count - 1; break;
        case KeyEvent.KEYCODE_DPAD_UP: next = (current + count - 1) % count; break;
        default: next = (current + 1) % count;
      }
      if (next != current) triggers.get(next).requestFocus();
      return true;
    }
  }
}
