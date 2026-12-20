import unittest
from xml.etree import ElementTree as ET

from verify_otp import APP, observe, verify_identity, verify_scenario, verify_step


class StepTest(unittest.TestCase):
    def test_refusal_and_delayed_acceptance(self):
        state = dict(labels=["refuse"], cells=list("12345") + [""], parent="12345",
                     events='change="123456"')
        verify_scenario(state, "refuse-after")
        with self.assertRaisesRegex(ValueError, "visible cells"):
            verify_scenario(dict(state, cells=list("123456")), "refuse-after")
        state["labels"] = ["delayed"]
        verify_scenario(state, "delayed-request")
        with self.assertRaisesRegex(ValueError, "ordered callbacks"):
            verify_scenario(dict(state, events=state["events"] + '|complete="123456"'), "delayed-request")
        state.update(cells=list("123456"), parent="123456")
        with self.assertRaisesRegex(ValueError, "ordered callbacks"):
            verify_scenario(state, "delayed-after")
        state["events"] += '|accept="123456"|complete="123456"'
        verify_scenario(state, "delayed-after")

    def test_delayed_first_requires_focus_only_after_acceptance(self):
        request = dict(labels=["delayedFirst"], cells=[""] * 6, parent="", focused=[0],
                       events='change="1"')
        accepted = dict(request, cells=["1"] + [""] * 5, parent="1", focused=[1],
                        events='change="1"|accept="1"')
        for phase, state, wrong in [("request", request, [1]), ("after", accepted, [0])]:
            verify_scenario(state, "delayedFirst-" + phase)
            with self.assertRaisesRegex(ValueError, "focus"):
                verify_scenario(dict(state, focused=wrong), "delayedFirst-" + phase)
        with self.assertRaisesRegex(ValueError, "callbacks"):
            verify_scenario(dict(accepted, events=accepted["events"] + '|complete="1"'), "delayedFirst-after")

    def test_owner_update_cannot_steal_focus_or_attribute_a_silent_edit(self):
        moved = dict(labels=["delayedMoved"], cells=["1"] + [""] * 5, parent="1", focused=[2],
                     events='change="1"|accept="1"')
        verify_scenario(moved, "delayedMoved-after")
        with self.assertRaisesRegex(ValueError, "focus"):
            verify_scenario(dict(moved, focused=[1]), "delayedMoved-after")
        supplied = dict(labels=["noHandler"], cells=list("123456"), parent="123456", focused=[5],
                        events='supply="123456"')
        verify_scenario(supplied, "noHandler-after")
        with self.assertRaisesRegex(ValueError, "callbacks"):
            verify_scenario(dict(supplied, events=supplied["events"] + '|complete="123456"'), "noHandler-after")

    def test_noneditable_cannot_pass_on_callback_silence_alone(self):
        for scenario in ("disabled", "readOnly"):
            state = dict(labels=[scenario], cells=[""] * 6, parent="", events="",
                         enabled=["false"] * 6, focused=[])
            verify_scenario(state, scenario + "-after")
            with self.assertRaisesRegex(ValueError, "native editability"):
                verify_scenario(dict(state, enabled=["true"] * 6), scenario + "-after")
            with self.assertRaisesRegex(ValueError, "noneditable focus"):
                verify_scenario(dict(state, focused=[0]), scenario + "-after")

    def test_uncontrolled_edit_does_not_update_fixture_parent(self):
        state = observe(ET.tostring(self.root))
        state["labels"] = ["uncontrolled"]
        with self.assertRaisesRegex(ValueError, "committed parent"):
            verify_scenario(state, "uncontrolled-after")
        verify_scenario(dict(state, parent=""), "uncontrolled-after")

    def setUp(self):
        self.root = ET.Element("hierarchy")
        for name in ["accept", 'Parent="123456"', 'Events=change="1"|change="12"|change="123"|change="1234"|change="12345"|change="123456"|complete="123456"']:
            ET.SubElement(self.root, "node", {"package": APP, "text": name})
        for i, digit in enumerate("123456"):
            ET.SubElement(self.root, "node", {
                "package": APP, "class": "android.widget.EditText",
                "text": digit, "focused": "true" if i == 5 else "false",
            })

    def verify(self):
        verify_step(observe(ET.tostring(self.root)), "123456")

    def test_visible_cells_owner_and_one_completion_agree(self):
        self.verify()

    def test_wrong_owner(self):
        self.root[1].set("text", 'Parent="6"')
        with self.assertRaisesRegex(ValueError, "accepted value"):
            self.verify()

    def test_ambiguous_transcript(self):
        self.root.append(self.root[2])
        with self.assertRaisesRegex(ValueError, "label count"):
            self.verify()

    def test_events_are_ordered_and_exact(self):
        events = self.root[2].get("text")
        for altered in [events.split("|complete")[0], events + '|complete="123456"', events.replace('change="1"|', '')]:
            with self.subTest(altered=altered):
                self.root[2].set("text", altered)
                with self.assertRaisesRegex(ValueError, "ordered callbacks"):
                    self.verify()

    def test_foreign_cell_cannot_fill_missing_digit(self):
        self.root[3].set("package", "other.app")
        with self.assertRaisesRegex(ValueError, "visible digits"):
            self.verify()

    def test_wrong_focus(self):
        self.root[-1].set("focused", "false")
        self.root[3].set("focused", "true")
        with self.assertRaisesRegex(ValueError, "native input focus"):
            self.verify()

    def test_each_frame_requires_unambiguous_identity(self):
        identities = {"Source": "commit", "Native package": "native", "Icon package": "icon"}
        labels = [f"{key}: {value}" for key, value in identities.items()]
        verify_identity({"labels": labels}, identities)
        for i, key in enumerate(identities):
            others = labels[:i] + labels[i+1:]
            for altered in [others, others + [key + ": stale"], labels + [key + ": stale"], labels + [labels[i]]]:
                with self.subTest(labels=altered):
                    with self.assertRaisesRegex(ValueError, key + " identity"):
                        verify_identity({"labels": altered}, identities)
