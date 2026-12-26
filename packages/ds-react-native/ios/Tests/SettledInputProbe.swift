import UIKit

// Run on a fresh, focused field in the simulator consumer. Keep this probe out
// of the pod. The host must discard the field after the probe takes its events.
@MainActor
func probeSettledInput(_ field: UITextField) -> [String] {
    precondition(field.isFirstResponder && field.text == "")
    let view = field.superview!
    var events: [String] = []
    typealias Callback = @convention(block) (NSDictionary) -> Void
    let change: Callback = { event in
        events.append("edit \(event["eventCount"]!) \(event["text"]!)")
    }
    let key: Callback = { event in events.append("key \(event["key"]!)") }
    let blur: Callback = { _ in events.append("blur") }
    view.setValue(change, forKey: "onSettledText")
    view.setValue(key, forKey: "onFieldKey")
    view.setValue(blur, forKey: "onFieldBlur")

    field.insertText("1")
    field.insertText("2")
    view.setValue(["eventCount": 2, "text": "1"], forKey: "owner")
    precondition(field.text == "1")
    // Reproduce an edit present at editingDidEnd without editingChanged.
    field.text = "13"
    field.sendActions(for: .editingDidEnd)
    field.sendActions(for: .editingChanged)
    field.sendActions(for: .editingDidEnd)
    let expected = ["key 1", "edit 1 1", "key 2", "edit 2 12",
                    "key 3", "edit 3 13", "blur", "blur"]
    precondition(events == expected, "Unexpected final edit order: \(events)")

    field.setMarkedText("4", selectedRange: NSRange(location: 1, length: 0))
    precondition(field.markedTextRange != nil)
    field.sendActions(for: .editingDidEnd)
    precondition(events == expected + ["blur"], "Marked text escaped at blur")
    return events
}
