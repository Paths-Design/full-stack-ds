// @generated:start imports
import SwiftUI
// @generated:end

// @generated:start types
public enum CheckboxSize: String, CaseIterable {
    case sm
    case md
    case lg
}
// @generated:end

// @generated:start component
/// Emitted through the boolean-channel control path: the checked channel projects through the controllable-state pattern onto a native checkbox Toggle.
public struct Checkbox: View {
    @ControllableState private var checked: ControllableValue<Bool>
    private let disabled: Bool
    private let ariaLabel: String

    public init(
        checked: Binding<Bool>? = nil,
        defaultChecked: Bool = false,
        onChange: ((Bool) -> Void)? = nil,
        disabled: Bool = false,
        ariaLabel: String = ""
    ) {
        self._checked = ControllableState(controlled: checked, defaultValue: defaultChecked, onChange: onChange)
        self.disabled = disabled
        self.ariaLabel = ariaLabel
    }


    public var body: some View {
        Toggle(isOn: Binding(
            get: { checked.value },
            set: { checked.set($0) }
        )) {
            EmptyView()
        }
#if os(macOS)
        .toggleStyle(.checkbox)
#else
        .toggleStyle(CheckboxNativeCheckboxStyle())
#endif
        .accessibilityLabel(ariaLabel)
        .disabled(disabled)
    }
}
#if !os(macOS)
private struct CheckboxNativeCheckboxStyle: ToggleStyle {
    @Environment(\.isEnabled) private var isEnabled
    func makeBody(configuration: Configuration) -> some View {
        SwiftUI.Button {
            if isEnabled { configuration.isOn.toggle() }
        } label: {
            HStack {
                SwiftUI.Image(systemName: configuration.isOn ? "checkmark.square.fill" : "square")
                configuration.label
            }
        }
        .accessibilityRepresentation {
            Toggle(isOn: configuration.$isOn) { configuration.label }.toggleStyle(.switch)
        }
    }
}
#endif
// @generated:end
