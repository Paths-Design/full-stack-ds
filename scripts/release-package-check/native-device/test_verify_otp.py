import unittest
from xml.etree import ElementTree as ET

from verify_otp import APP, observe, verify_identity, verify_step


class StepTest(unittest.TestCase):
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
