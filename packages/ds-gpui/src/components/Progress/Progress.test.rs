// Generated mount witness for Progress. Do not hand-edit.
#[gpui::test]
fn mounts(cx: &mut gpui::TestAppContext) {
    let (_view, cx) = cx.add_window_view(|_, _| super::Progress::default().show_value(true));
    cx.run_until_parked();
    assert!(cx.debug_bounds("progress-root").is_some(), "generated Progress root part must reach layout");
}

#[gpui::test]
fn guarded_value_content(cx: &mut gpui::TestAppContext) {
    use gpui::prelude::*;
    use crate::content::NativeContent;
    let content = NativeContent::factory(|_, _| gpui::div().w(gpui::px(31.)).h(gpui::px(9.)).debug_selector(|| "caller-value".into()));
    let (view, cx) = cx.add_window_view(|_, _| super::Progress::default().label("fallback").show_value(true).content(content));
    cx.run_until_parked();
    assert!(cx.debug_bounds("progress-value").is_some());
    assert_eq!(cx.debug_bounds("caller-value").unwrap().size.width, gpui::px(31.));
    assert!(cx.debug_bounds("progress-label").is_none());
    view.update(cx, |view, cx| view.set_show_value(false, cx));
    cx.run_until_parked();
    assert!(cx.debug_bounds("progress-value").is_none());
    assert!(cx.debug_bounds("caller-value").is_none());
    view.update(cx, |view, cx| {
        view.set_show_value(true, cx);
        view.clear_content(cx);
    });
    cx.run_until_parked();
    assert!(cx.debug_bounds("caller-value").is_none());
    assert!(cx.debug_bounds("progress-label").is_some());
}
