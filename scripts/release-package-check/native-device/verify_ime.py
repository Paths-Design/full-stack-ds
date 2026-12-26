"""Verify ordered status records from the packed consumer's OtpProbe."""
import argparse
import json
import re
from pathlib import Path

from verify_otp import digest_file, expect, verify_identity

# operation, supplied text, committed owner value
CASES = {
    "pendingArrow": [("compose", "7", ""), ("pendingArrow", "7", "")],
    "arrow": [("arrow", "", "")],
    "refocus": [("compose", "7", ""), ("refocus", "7", "")],
    "commitDetach": [("commitDetach", "4", "4")],
    "commitRestart": [("commitRestart", "4", "4")],
    "ownerBatch": [("ownerBatch", "4", "")],
    "restartFinish": [("compose", "7", ""), ("restart", "7", ""), ("finish", "", "7")],
    "batchCancel": [("compose", "7", ""), ("restart", "7", ""), ("commit", "", "")],
    "restartCancel": [("compose", "7", ""), ("restart", "7", ""), ("commit", "", "")],
    "control": [("commit", "2", "2")],
    "receiveClipboard": [("receiveClipboard", "123456", "123456")],
    "autofill": [("autofill", "123456", "123456")],
    "insert": [("commit", "123456", "123456")],
    "invalid": [("commit", "12a456", "")],
    "compose": [("compose", "1", ""), ("commit", "2", "2")],
    "finish": [("compose", "1", ""), ("finish", "", "1")],
    "closeDuringComposition": [("closeDuringComposition", "1", ""), ("commit", "", "")],
    "staleFinish": [("staleOwner", "1", ""), ("finish", "", "1")],
    "staleCancel": [("staleOwner", "1", ""), ("commit", "", "")],
    "modern": [("composeModern", "1", ""), ("commitModern", "2", "2")],
    "reconnect": [("reconnect", "1", ""), ("outer", "2", "2")],
    "nested": [("nested", "1", ""), ("outer", "2", "2")],
    "backspace": [("delete", "", "")],
    "cancelSecond": [("compose", "1", ""), ("commit", "", "")],
    "cancel": [("compose", "1", ""), ("commit", "", "")],
}


def verify_capture(directory, expected_apk):
    # The receipt can come from a different checkout. Resolve artifacts locally,
    # never from paths supplied by the receipt.
    source = Path(__file__).with_name("ime")
    files = [directory / "base.apk", directory / "probe.apk",
             source / "OtpProbe.java", source / "AndroidManifest.xml"]
    lines = (directory / "inputs.sha256").read_text().splitlines()
    expect(len(lines), len(files), "input receipt count")
    for path, line in zip(files, lines):
        digest, name = line.split("  ", 1)
        expect(Path(name).name, path.name, "input receipt name")
        expect(digest_file(path), digest, path.name)
    expect(digest_file(directory / "base.apk"), digest_file(expected_apk), "consumer APK")
    expect(digest_file(directory / "installed-probe.apk"), digest_file(directory / "probe.apk"),
           "installed probe APK")


def parse(text, action, run_id):
    if not re.fullmatch(r"[0-9a-f]{32}", run_id):
        raise ValueError("Invalid run ID")
    records, current = [], {}
    result = []
    for line in text.splitlines():
        if result and line.startswith("INSTRUMENTATION_STATUS"):
            raise ValueError("Observation after result")
        if line.startswith("INSTRUMENTATION_STATUS: "):
            key, value = line.split(": ", 1)[1].split("=", 1)
            if key in current:
                raise ValueError("Duplicate status field " + key)
            current[key] = json.loads(value) if key in ("digits", "labels") else value
        elif line.startswith("INSTRUMENTATION_STATUS_CODE: "):
            expect(line.split(": ", 1)[1], "1" if len(records) % 2 == 0 else "2", "record order")
            expect(current.pop("capture", None), f"{run_id}:{action}", "capture")
            records.append(current)
            current = {}
        elif line.startswith("INSTRUMENTATION_"):
            result.append(line)
    expect(current, {}, "incomplete observation")
    expect(result, [f"INSTRUMENTATION_RESULT: probe=captured:{action}:{run_id}", "INSTRUMENTATION_CODE: -1"], "probe result")
    return records


def verify_trace(action, records, identity):
    steps = CASES[action]
    expect(len(records), 1 + 2 * len(steps), "record count")
    for i, state in enumerate(records[::2]):
        op, text, accepted = steps[i - 1] if i else ("", "", "")
        phase = op + ":" + text if i else "initial"
        expect(state["phase"], phase, "phase")
        verify_identity(state, identity)
        composing = op in ("compose", "composeModern", "staleOwner", "closeDuringComposition", "restart", "refocus", "pendingArrow")
        if i:
            raw = records[2 * i - 1]
            expect(raw["operation"], op, "operation")
            if op == "restart":
                expect(raw.get("beganBatch"), "true" if action == "batchCancel" else "false",
                       "batch before restart")
            expect(raw["active"], "true", "active connection")
            expect(raw["view"], "com.fullstackds.input.SettledEditText", "input adapter")
            span = ("0", "1") if composing else ("-1", "-1")
            expect((raw["spanStart"], raw["spanEnd"]), span, "composing span")
            # finishComposingText keeps the last preedit. A rejected edit must
            # still reach the native field before the owner restores it.
            expected_text = accepted if op == "finish" else text
            expect(raw["text"], expected_text, "native text")
        events = 'change="' + accepted + '"' if accepted else ""
        if len(accepted) == 6:
            events += '|complete="' + accepted + '"'
        expect(state["labels"][:4], ["NEXT SCENARIO", "accept", 'Parent="' + accepted + '"',
                                      "Events=" + events], phase + " owner and callbacks")
        displayed = text if composing or op in ("reconnect", "nested", "ownerBatch") else accepted
        offset = int(action == "cancelSecond")
        digits = [""] * offset + list(displayed)
        expect(state["digits"], digits + [""] * (6 - len(digits)), phase + " fields")
        focus = 1 if op == "arrow" else offset + min(len(accepted), 5)
        expect(state["focus"], str(focus) if i else "-1", phase + " focus")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--apk", required=True, type=Path, help="Expected consumer APK from the build")
    parser.add_argument("--run-id", required=True, help="Expected ID from the host runner output")
    parser.add_argument("--source", required=True)
    parser.add_argument("--native", required=True)
    parser.add_argument("--icon", required=True)
    args = parser.parse_args()
    verify_capture(args.directory, args.apk)
    identities = {"Source": args.source, "Native package": args.native, "Icon package": args.icon}
    errors = []
    for case in CASES:
        try:
            trace = parse((args.directory / (case + ".log")).read_text(), case, args.run_id)
            verify_trace(case, trace, identities)
            print(case, "verified")
        except (OSError, ValueError, KeyError, TypeError) as error:
            print(case, error)
            errors.append(case)
    raise SystemExit(int(bool(errors)))
