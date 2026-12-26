using System;
using UnityEngine;
using UnityEngine.UIElements;

namespace FullStackDS
{
    /// <summary>Blocking modal surface: the host is portalled to the panel root and
    /// fills it; the content panel is centered as a modal region with a backdrop
    /// overlay. While open the runtime traps focus inside the content and closes
    /// through the declared dismissal knobs (escape, backdrop click, close button).
    /// Presence is display-based: the content is hidden rather than unmounted.</summary>
    public sealed class ModalSurface
    {
        private bool current;
        private readonly string stateClass;
        private VisualElement previousFocus;
        private readonly VisualElementFocusRing tabOrder;
        public VisualElement Host { get; }
        public VisualElement Content { get; }
        public VisualElement Overlay { get; }
        public UnityEngine.UIElements.Button Trigger { get; }
        public bool Controlled { get; set; }
        public bool CloseOnEscape { get; set; } = true;
        public bool CloseOnOverlayClick { get; set; } = true;
        private bool dismissible = true;
        private string placement = "";

        /// <summary>Edge placement for a viewport-edge sheet: top/right/bottom/left;
        /// an empty value centers the panel (dialog).</summary>
        public string Placement
        {
            get => placement;
            set
            {
                placement = value ?? "";
                ApplyPlacement();
            }
        }

        private void ApplyPlacement()
        {
            Host.style.flexDirection = placement == "left" || placement == "right" ? FlexDirection.Row : FlexDirection.Column;
            Host.style.alignItems = placement == "" ? Align.Center : Align.Stretch;
            Host.style.justifyContent = placement == "right" ? Justify.FlexEnd
                : placement == "bottom" ? Justify.FlexEnd
                : placement == "left" || placement == "top" ? Justify.FlexStart
                : Justify.Center;
        }
        public bool Dismissible
        {
            get => dismissible;
            set
            {
                dismissible = value;
                Trigger.style.display = value ? DisplayStyle.Flex : DisplayStyle.None;
            }
        }
        public event Action<bool> ValueRequested;

        private ModalSurface(VisualElement host, VisualElement content, VisualElement overlay, UnityEngine.UIElements.Button trigger, string stateClass)
        {
            Host = host ?? throw new ArgumentNullException(nameof(host));
            Content = content ?? throw new ArgumentNullException(nameof(content));
            Overlay = overlay;
            Trigger = trigger ?? throw new ArgumentNullException(nameof(trigger));
            this.stateClass = stateClass;
            Theme.AddStyleSheet(host);
            // The runtime owns the blocking layout: fill the panel, center the
            // panel region, and keep the backdrop behind it.
            host.style.position = Position.Absolute;
            host.style.left = 0f;
            host.style.top = 0f;
            host.style.right = 0f;
            host.style.bottom = 0f;
            host.style.alignItems = Align.Center;
            host.style.justifyContent = Justify.Center;
            if (Overlay != null)
            {
                Overlay.style.position = Position.Absolute;
                Overlay.style.left = 0f;
                Overlay.style.top = 0f;
                Overlay.style.right = 0f;
                Overlay.style.bottom = 0f;
            }
            host.RegisterCallback<AttachToPanelEvent>(_ => Host.schedule.Execute(Portal));
            host.tabIndex = -1;
            tabOrder = new VisualElementFocusRing(content);
            host.RegisterCallback<KeyDownEvent>(OnKeyDown, TrickleDown.TrickleDown);
            host.RegisterCallback<NavigationMoveEvent>(OnNavigationMove, TrickleDown.TrickleDown);
            if (Overlay != null)
            {
                Overlay.RegisterCallback<PointerDownEvent>(evt =>
                {
                    if (current && CloseOnOverlayClick && evt.target == Overlay) RequestValue(false);
                });
            }
            Trigger.clicked += () => RequestValue(false);
            Dismissible = true;
            ApplyPlacement();
            SetValueWithoutNotify(false);
        }

        public static ModalSurface Attach(VisualElement host, VisualElement content, VisualElement overlay, UnityEngine.UIElements.Button trigger, string stateClass)
            => new ModalSurface(host, content, overlay, trigger, stateClass);

        private void Portal()
        {
            var panel = Host.panel;
            if (panel == null || Host.parent == panel.visualTree) return;
            if (Host.parent != null) Host.RemoveFromHierarchy();
            panel.visualTree.Add(Host);
            if (current) FocusFirst();
        }

        public bool Value
        {
            get => current;
            set
            {
                if (current == value) return;
                using (var evt = ChangeEvent<bool>.GetPooled(current, value))
                {
                    SetValueWithoutNotify(value);
                    evt.target = Host;
                    Host.SendEvent(evt);
                }
            }
        }

        public void RequestValue(bool next)
        {
            if (!Host.enabledInHierarchy || next == current) return;
            if (!Controlled) Value = next;
            ValueRequested?.Invoke(next);
        }

        public void SetValueWithoutNotify(bool next)
        {
            current = next;
            Host.EnableInClassList(stateClass, next);
            Host.style.display = next ? DisplayStyle.Flex : DisplayStyle.None;
            Content.style.display = next ? DisplayStyle.Flex : DisplayStyle.None;
            if (Overlay != null) Overlay.style.display = next ? DisplayStyle.Flex : DisplayStyle.None;
            // While open the host can hold focus itself, outside the tab order: a press on
            // blank space, or a panel with nothing to focus, keeps the keyboard inside.
            if (next) Host.focusable = true;
            if (next) FocusFirst(); else ReturnFocus();
            if (!next) Host.focusable = false;
        }

        private void FocusFirst()
        {
            var panel = Content.panel;
            // Portalling an open host focuses again and must not replace the opener.
            previousFocus ??= panel?.focusController?.focusedElement as VisualElement;
            // The hidden close button would take focus and lose it at the next layout.
            var first = Content.Query<VisualElement>()
                .Where(element => element.focusable && element.enabledInHierarchy && (Dismissible || element != Trigger))
                .First();
            (first ?? Host).Focus();
        }

        private void ReturnFocus()
        {
            if (previousFocus != null && previousFocus.panel != null && previousFocus.focusable) previousFocus.Focus();
            previousFocus = null;
        }

        private void OnKeyDown(KeyDownEvent evt)
        {
            if (!current) return;
            // A multiline field would type the tab that is about to move focus out of it.
            if (evt.keyCode == KeyCode.Tab) evt.StopPropagation();
            if (evt.keyCode != KeyCode.Escape) return;
            if (CloseOnEscape) RequestValue(false);
            evt.StopPropagation();
        }

        /// <summary>Tab moves focus through this event, not through the key event that
        /// precedes it: a panel sends both, and stopping the key event does not stop
        /// this one. The tab order is the panel's own, limited to the content.</summary>
        private void OnNavigationMove(NavigationMoveEvent evt)
        {
            if (!current) return;
            FocusChangeDirection direction;
            if (evt.direction == NavigationMoveEvent.Direction.Next) direction = VisualElementFocusChangeDirection.right;
            else if (evt.direction == NavigationMoveEvent.Direction.Previous) direction = VisualElementFocusChangeDirection.left;
            else return;
            // From an element outside the tab order the ring searches the whole panel,
            // so a result outside the content restarts from the ring's own end.
            var next = Inside(evt.target) ? tabOrder.GetNextFocusable((Focusable)evt.target, direction) : null;
            if (!Inside(next)) next = tabOrder.GetNextFocusable(null, direction);
            next?.Focus();
            evt.StopPropagation();
            Host.focusController?.IgnoreEvent(evt);
        }

        private bool Inside(object target) => target is VisualElement element && Content.Contains(element);
    }
}
