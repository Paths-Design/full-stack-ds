import hashlib
from pathlib import Path
import tempfile
import unittest

from verify_ime import parse, verify_capture, verify_trace


RUN = "a" * 32


class CaptureTest(unittest.TestCase):
    def test_input_receipt_and_installed_bytes_are_both_required(self):
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            expected = directory / "expected.apk"
            base = directory / "base.apk"
            built = directory / "probe.apk"
            installed = directory / "installed-probe.apk"
            source = Path(__file__).with_name("ime")
            receipt = directory / "inputs.sha256"
            expected.write_bytes(b"app")
            base.write_bytes(expected.read_bytes())
            built.write_bytes(b"probe")
            installed.write_bytes(built.read_bytes())
            files = [base, built, source / "OtpProbe.java", source / "AndroidManifest.xml"]
            rows = [hashlib.sha256(p.read_bytes()).hexdigest() + "  " + str(p) for p in files]
            receipt.write_text("\n".join(rows))
            verify_capture(directory, expected)
            for path, message in [(installed, "installed probe APK"), (built, "probe.apk"),
                                  (base, "base.apk"), (expected, "consumer APK")]:
                original = path.read_bytes()
                path.write_bytes(b"unrelated")
                with self.assertRaisesRegex(ValueError, message):
                    verify_capture(directory, expected)
                path.write_bytes(original)
            for lines, message in [(rows[:-1], "receipt count"), (rows[::-1], "receipt name"),
                                   (rows[:2] + ["0" * 64 + rows[2][64:]] + rows[3:], "OtpProbe.java")]:
                receipt.write_text("\n".join(lines))
                with self.assertRaisesRegex(ValueError, message):
                    verify_capture(directory, expected)


class ImeTraceTest(unittest.TestCase):
    def setUp(self):
        def state(phase, digits, focus, owner="", events=""):
            return dict(phase=phase, digits=list(digits) + [""] * (6 - len(digits)), focus=focus,
                        labels=["NEXT SCENARIO", "accept", f'Parent="{owner}"', "Events=" + events,
                                "Source: revision", "Native package: native", "Icon package: icon"])
        self.identity = {"Source": "revision", "Native package": "native", "Icon package": "icon"}
        self.records = [
            state("initial", "", "-1"),
            dict(operation="compose", spanStart="0", spanEnd="1", text="1"),
            state("compose:1", "1", "0"),
            dict(operation="commit", spanStart="-1", spanEnd="-1", text="2"),
            state("commit:2", "2", "1", "2", 'change="2"'),
        ]

        for raw in self.records[1::2]:
            raw.update(active="true", view="com.fullstackds.input.SettledEditText")

    def test_bulk_delivery_must_match_origin_and_complete_once(self):
        for action in ("receiveClipboard", "autofill"):
            with self.subTest(action=action):
                raw = dict(self.records[1], operation=action, spanStart="-1", spanEnd="-1", text="123456")
                state = dict(self.records[4], digits=list("123456"), focus="5", phase=action + ":123456",
                             labels=self.records[4]["labels"].copy())
                state["labels"][2:4] = ['Parent="123456"', 'Events=change="123456"|complete="123456"']
                trace = [self.records[0], raw, state]
                verify_trace(action, trace, self.identity)
                raw["operation"] = "commit"
                with self.assertRaisesRegex(ValueError, "operation"):
                    verify_trace(action, trace, self.identity)
                raw["operation"] = action
                state["labels"][3] += '|complete="123456"'
                with self.assertRaisesRegex(ValueError, "owner and callbacks"):
                    verify_trace(action, trace, self.identity)

    def test_commit_at_restart_must_reach_owner_once(self):
        for action in ("commitRestart", "commitDetach"):
            with self.subTest(action=action):
                raw = dict(self.records[1], operation=action, text="4", spanStart="-1", spanEnd="-1")
                state = dict(self.records[2], phase=action + ":4", digits=["4"] + [""] * 5, focus="1")
                trace = [self.records[0], raw, state]
                with self.assertRaisesRegex(ValueError, "callbacks"):
                    verify_trace(action, trace, self.identity)
                state["labels"][2:4] = ['Parent="4"', 'Events=change="4"']
                verify_trace(action, trace, self.identity)
                state["labels"][3] += '|change="4"'
                with self.assertRaisesRegex(ValueError, "callbacks"):
                    verify_trace(action, trace, self.identity)

    def test_empty_batch_after_refocus_must_not_commit_preedit(self):
        trace = [self.records[0]]
        for op in ("compose", "refocus"):
            trace.extend([dict(self.records[1], operation=op, text="7"),
                          dict(self.records[2], phase=op + ":7", digits=["7"] + [""] * 5)])
        verify_trace("refocus", trace, self.identity)
        trace[-1]["labels"][3] = 'Events=change="7"'
        with self.assertRaisesRegex(ValueError, "callbacks"):
            verify_trace("refocus", trace, self.identity)

    def test_arrow_navigation_requires_no_pending_composition(self):
        raw = dict(self.records[1], operation="arrow", spanStart="-1", spanEnd="-1", text="")
        state = dict(self.records[0], phase="arrow:", focus="1")
        verify_trace("arrow", [self.records[0], raw, state], self.identity)
        state["focus"] = "0"
        with self.assertRaisesRegex(ValueError, "focus"):
            verify_trace("arrow", [self.records[0], raw, state], self.identity)
        trace = [self.records[0]]
        for op in ("compose", "pendingArrow"):
            trace.extend([dict(self.records[1], operation=op, text="7"),
                          dict(self.records[2], phase=op + ":7", digits=["7"] + [""] * 5)])
        verify_trace("pendingArrow", trace, self.identity)
        trace[-1]["focus"] = "1"
        with self.assertRaisesRegex(ValueError, "focus"):
            verify_trace("pendingArrow", trace, self.identity)

    def test_owner_write_inside_batch_cannot_echo_or_advance(self):
        raw = dict(self.records[1], operation="ownerBatch", text="4", spanStart="-1", spanEnd="-1")
        state = dict(self.records[2], phase="ownerBatch:4", digits=list("4") + [""] * 5)
        trace = [self.records[0], raw, state]
        verify_trace("ownerBatch", trace, self.identity)
        state["labels"][3] = 'Events=change="4"'
        with self.assertRaisesRegex(ValueError, "callbacks"):
            verify_trace("ownerBatch", trace, self.identity)
        state["labels"][3] = "Events="
        state["focus"] = "1"
        with self.assertRaisesRegex(ValueError, "focus"):
            verify_trace("ownerBatch", trace, self.identity)

    def test_restart_preserves_the_option_to_cancel_or_finish(self):
        self.records[1]["text"] = "7"
        self.records[2].update(phase="compose:7", digits=["7"] + [""] * 5)
        restart = dict(self.records[1], operation="restart", beganBatch="false")
        trace = self.records[:3] + [restart, dict(self.records[2], phase="restart:7"),
            dict(self.records[3], text=""), dict(self.records[0], phase="commit:", focus="0")]
        verify_trace("restartCancel", trace, self.identity)
        with self.assertRaisesRegex(ValueError, "batch before restart"):
            verify_trace("batchCancel", trace, self.identity)
        restart["beganBatch"] = "true"
        verify_trace("batchCancel", trace, self.identity)
        with self.assertRaisesRegex(ValueError, "batch before restart"):
            verify_trace("restartCancel", trace, self.identity)
        del restart["beganBatch"]
        with self.assertRaisesRegex(ValueError, "batch before restart"):
            verify_trace("restartCancel", trace, self.identity)
        restart["beganBatch"] = "false"
        restart.update(spanStart="-1", spanEnd="-1")
        with self.assertRaisesRegex(ValueError, "composing span"):
            verify_trace("restartCancel", trace, self.identity)
        restart.update(spanStart="0", spanEnd="1")
        trace[-2].update(operation="finish", text="7")
        trace[-1] = dict(self.records[4], phase="finish:", digits=["7"] + [""] * 5)
        trace[-1]["labels"][2:4] = ['Parent="7"', 'Events=change="7"']
        verify_trace("restartFinish", trace, self.identity)
        trace[-1]["labels"][3] = "Events="
        with self.assertRaisesRegex(ValueError, "callbacks"):
            verify_trace("restartFinish", trace, self.identity)

    def test_requires_an_active_adapter_on_every_edit(self):
        self.records[-2]["active"] = "false"
        with self.assertRaisesRegex(ValueError, "active connection"):
            verify_trace("compose", self.records, self.identity)
        self.records[-2].update(active="true", view="android.widget.EditText")
        with self.assertRaisesRegex(ValueError, "input adapter"):
            verify_trace("compose", self.records, self.identity)

    def test_preedit_is_local_until_replacement_commits(self):
        verify_trace("compose", self.records, self.identity)
        self.records[2]["labels"][3] = 'Events=change="1"'
        with self.assertRaisesRegex(ValueError, "owner and callbacks"):
            verify_trace("compose", self.records, self.identity)

    def test_cancel_in_second_field_cannot_move_focus_like_backspace(self):
        self.records[2].update(digits=["", "1", "", "", "", ""], focus="1")
        self.records[3]["text"] = ""
        self.records[4] = dict(self.records[0], phase="commit:", focus="1")
        verify_trace("cancelSecond", self.records, self.identity)
        self.records[4]["focus"] = "0"
        with self.assertRaisesRegex(ValueError, "focus"):
            verify_trace("cancelSecond", self.records, self.identity)

    def test_old_connection_close_must_not_release_new_batch(self):
        self.records[1].update(operation="reconnect", spanStart="-1", spanEnd="-1")
        self.records[2]["phase"] = "reconnect:1"
        self.records[3]["operation"] = "outer"
        self.records[4]["phase"] = "outer:2"
        verify_trace("reconnect", self.records, self.identity)
        self.records[2]["labels"][3] = 'Events=change="1"'
        with self.assertRaisesRegex(ValueError, "reconnect:1 owner and callbacks"):
            verify_trace("reconnect", self.records, self.identity)

    def test_nested_batch_requires_final_value_only(self):
        self.records[1].update(operation="nested", spanStart="-1", spanEnd="-1")
        self.records[2]["phase"] = "nested:1"
        self.records[3]["operation"] = "outer"
        self.records[4]["phase"] = "outer:2"
        verify_trace("nested", self.records, self.identity)
        self.records[4]["labels"][3] = 'Events=change="1"|change="2"'
        with self.assertRaisesRegex(ValueError, "owner and callbacks"):
            verify_trace("nested", self.records, self.identity)
        self.records[2]["labels"][2] = 'Parent="1"'
        with self.assertRaisesRegex(ValueError, "nested:1 owner and callbacks"):
            verify_trace("nested", self.records, self.identity)

    def test_rejects_unobserved_or_substituted_commit(self):
        self.records[3]["text"] = "3"
        with self.assertRaisesRegex(ValueError, "native text"):
            verify_trace("compose", self.records, self.identity)
        self.records[3].pop("text")
        with self.assertRaises(KeyError):
            verify_trace("compose", self.records, self.identity)

    def test_invalid_input_must_reach_the_native_field(self):
        self.records[1].update(operation="commit", text="12a456", spanStart="-1", spanEnd="-1")
        self.records[2] = dict(self.records[0], phase="commit:12a456", focus="0")
        verify_trace("invalid", self.records[:3], self.identity)
        self.records[1]["text"] = ""
        with self.assertRaisesRegex(ValueError, "native text"):
            verify_trace("invalid", self.records[:3], self.identity)

    def test_replacement_must_retain_composing_span_and_stale_finish_must_deliver(self):
        self.records[1].update(operation="closeDuringComposition", spanStart="-1", spanEnd="-1")
        self.records[2]["phase"] = "closeDuringComposition:1"
        with self.assertRaisesRegex(ValueError, "composing span"):
            verify_trace("closeDuringComposition", self.records, self.identity)
        self.records[1].update(operation="staleOwner", spanStart="0", spanEnd="1")
        self.records[2]["phase"] = "staleOwner:1"
        self.records[3].update(operation="finish", text="1")
        self.records[4] = dict(self.records[2], phase="finish:")
        with self.assertRaisesRegex(ValueError, "finish: owner and callbacks"):
            verify_trace("staleFinish", self.records, self.identity)

    def test_rejects_noncomposing_control_substitution(self):
        self.records[1]["spanStart"] = "-1"
        with self.assertRaisesRegex(ValueError, "composing span"):
            verify_trace("compose", self.records, self.identity)

    def test_rejects_early_focus_and_foreign_frame(self):
        self.records[2]["focus"] = "1"
        with self.assertRaisesRegex(ValueError, "focus"):
            verify_trace("compose", self.records, self.identity)
        self.records[2]["focus"] = "0"
        self.records[-1]["labels"][4] = "Source: other"
        with self.assertRaisesRegex(ValueError, "Source identity"):
            verify_trace("compose", self.records, self.identity)

    def test_rejects_duplicate_truncated_and_failed_instrumentation(self):
        line = "INSTRUMENTATION_STATUS: phase=initial\n"
        with self.assertRaisesRegex(ValueError, "Duplicate"):
            parse(line + line, "compose", RUN)
        with self.assertRaisesRegex(ValueError, "incomplete"):
            parse(line, "compose", RUN)
        with self.assertRaisesRegex(ValueError, "probe result"):
            parse(f"INSTRUMENTATION_STATUS: capture={RUN}:compose\n" + line + "INSTRUMENTATION_STATUS_CODE: 1\nINSTRUMENTATION_CODE: 0\n", "compose", RUN)

    def test_rejects_replayed_observations_even_with_current_terminal_marker(self):
        line = "INSTRUMENTATION_STATUS: capture={}:{}\nINSTRUMENTATION_STATUS_CODE: 1\n"
        result = f"INSTRUMENTATION_RESULT: probe=captured:compose:{RUN}\nINSTRUMENTATION_CODE: -1\n"
        for stale in [line.format("b" * 32, "compose"), line.format(RUN, "finish"),
                      "INSTRUMENTATION_STATUS_CODE: 1\n"]:
            with self.assertRaisesRegex(ValueError, "capture"):
                parse(stale + result, "compose", RUN)
        with self.assertRaisesRegex(ValueError, "probe result"):
            parse(line.format(RUN, "compose") + result.replace(RUN, "b" * 32), "compose", RUN)
        with self.assertRaisesRegex(ValueError, "run ID"):
            parse(line.format("", "compose") + result.replace(RUN, ""), "compose", "")

    def test_result_identifies_the_action_and_terminates_the_trace(self):
        status = f"INSTRUMENTATION_STATUS: capture={RUN}:batchCancel\nINSTRUMENTATION_STATUS: phase=initial\nINSTRUMENTATION_STATUS_CODE: 1\n"
        result = f"INSTRUMENTATION_RESULT: probe=captured:batchCancel:{RUN}\nINSTRUMENTATION_CODE: -1\n"
        self.assertEqual(parse(status + result, "batchCancel", RUN), [{"phase": "initial"}])
        with self.assertRaisesRegex(ValueError, "probe result"):
            parse(status + result.replace("batchCancel", "restartCancel"), "batchCancel", RUN)
        with self.assertRaisesRegex(ValueError, "after result"):
            parse(result + status, "batchCancel", RUN)
        with self.assertRaisesRegex(ValueError, "capture"):
            parse(status + result, "restartCancel", RUN)
        with self.assertRaisesRegex(ValueError, "record order"):
            parse(status.replace("CODE: 1", "CODE: 1: extra") + result, "batchCancel", RUN)
