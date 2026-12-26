"""Check raw UIAutomator observations from the packed Android OTP fixture."""
import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile

APP = "com.fsdspackedconsumer"
SCENARIOS = ("accept", "refuse", "uncontrolled", "disabled", "readOnly", "alphanumeric",
             "delayed", "delayedFirst", "delayedMoved", "noHandler")


def expect(actual, expected, label):
    if actual != expected:
        raise ValueError(f"{label}: expected {expected!r}, received {actual!r}")


def observe(xml):
    nodes = [n for n in ElementTree.fromstring(xml).iter("node") if n.get("package") == APP]
    fields = [n for n in nodes if n.get("class") == "android.widget.EditText"]
    non_fields = [n for n in nodes if n not in fields]
    labels = [n.get("text", "") for n in non_fields]

    def resource(name):
        matches = [n for n in nodes if n.get("resource-id") == name]
        expect(len(matches), 1, name + " resource count")
        return matches[0]

    def read(prefix, name):
        matches = [n for n in non_fields if n.get("text", "").startswith(prefix)]
        expect(len(matches), 1, prefix + " label count")
        expect(matches[0] is resource(name), True, prefix + " resource")
        return matches[0].get("text")[len(prefix):]

    scenario = resource("scenario")
    expect(scenario in non_fields and scenario.get("text") in SCENARIOS, True, "scenario resource")
    expect([text for text in labels if text in SCENARIOS], [scenario.get("text")], "scenario labels")
    for field in fields:
        expect(field.get("content-desc"), "Code character", "field accessible name")
        expect(field.get("focusable"), "true", "field focusability")
        expect(field.get("focused") in ("true", "false"), True, "native focus flag")

    return {
        "cells": [f.get("text") for f in fields],
        "enabled": [f.get("enabled") for f in fields],
        "focused": [i for i, f in enumerate(fields) if f.get("focused") == "true"],
        "parent": json.loads(read("Parent=", "parent-value")),
        "events": read("Events=", "event-log"),
        "labels": labels,
    }


def verify_initial(state):
    expect(state["labels"].count("accept"), 1, "initial scenario")
    expect(state["cells"], [""] * 6, "initial cells")
    expect(state["enabled"], ["true"] * 6, "initial editability")
    expect(state["focused"], [], "initial focus")
    expect(state["events"], "", "initial events")
    expect(state["parent"], "", "initial parent")


def verify_step(state, digits):
    expect(state["labels"].count("accept"), 1, "accepting owner")
    expected = list(digits) + [""] * (6 - len(digits))
    expect(state["cells"], expected, "visible digits")
    expect(state["enabled"], ["true"] * 6, "native editability")
    expect(state["parent"], digits, "accepted value")
    events = [f'change="{digits[:end]}"' for end in range(1, len(digits) + 1)]
    if len(digits) == 6:
        events.append(f'complete="{digits}"')
    expect(state["events"], "|".join(events), "ordered callbacks")
    expect(state["focused"], [min(len(digits), 5)], "native input focus")


def verify_identity(state, identities):
    for name, expected in identities.items():
        prefix = name + ": "
        values = [label[len(prefix):] for label in state["labels"] if label.startswith(prefix)]
        expect(values, [expected], name + " identity")


def verify_scenario(state, frame):
    """Compare a single post-action observation with its scripted edit."""
    scenario = frame.split("-")[0]
    expect(state["labels"].count(scenario), 1, "scenario")
    if scenario not in ("disabled", "readOnly"):
        expect(state["enabled"], ["true"] * 6, "native editability")
    if scenario in ("refuse", "delayed", "uncontrolled", "alphanumeric"):
        expect(state["focused"], [] if frame.endswith("-before") else [5], "native input focus")
    parent = ""
    cells = [""] * 6
    events = []
    if scenario == "noHandler":
        parent = "12345"
        focus = []
        if frame.endswith("-request"):
            focus = [5]
        elif frame.endswith("-after"):
            events.append('supply="123456"')
            parent = "123456"
            focus = [5]
        cells = list(parent) + [""] * (6 - len(parent))
        expect(state["focused"], focus, "controlled focus")
    elif scenario in ("delayedFirst", "delayedMoved"):
        focus = []
        if frame.endswith("-request"):
            events.append('change="1"')
            focus = [0]
        elif frame.endswith("-moved"):
            events.append('change="1"')
            focus = [2]
        elif frame.endswith("-after"):
            events.extend(['change="1"', 'accept="1"'])
            cells[0] = parent = "1"
            focus = [2 if scenario == "delayedMoved" else 1]
        expect(state["focused"], focus, "delayed first focus")
    elif scenario in ("refuse", "delayed"):
        parent = "12345"
        cells = list(parent) + [""]
        if not frame.endswith("-before"):
            events.append('change="123456"')
        if frame == "delayed-after":
            parent = "123456"
            cells = list(parent)
            events.extend(['accept="123456"', 'complete="123456"'])
    elif scenario in ("uncontrolled", "alphanumeric"):
        if frame.endswith("-after"):
            code = "123456" if scenario == "uncontrolled" else "A1b2c3"
            cells = list(code)
            if scenario == "alphanumeric":
                parent = code
            events = [f'change="{code[:i]}"' for i in range(1, 7)] + [f'complete="{code}"']
    elif scenario in ("disabled", "readOnly"):
        expect(state["enabled"], ["false"] * 6, "native editability")
        expect(state["focused"], [], "noneditable focus")
    else:
        raise ValueError("Unknown scenario " + frame)
    expect(state["cells"], cells, "visible cells")
    expect(state["parent"], parent, "committed parent")
    expect(state["events"], "|".join(events), "ordered callbacks")


def digest_file(path):
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def verify_binding(prepared, built, installed, candidate):
    if not re.fullmatch("[0-9a-f]{40}", candidate):
        raise ValueError("Expected a full source commit")
    inputs = built["inputs"]
    expect(inputs["source"]["candidate"], candidate, "capture source")
    # driver.mjs hashes the UTF-8 JSON.stringify representation of its ordered inputs.
    encoded = json.dumps(inputs, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode()
    expect(hashlib.sha256(encoded).hexdigest(), built["identity"], "build inputs")
    expect(prepared["identity"], built["identity"], "prepared build")
    if prepared["inputs"] != inputs:
        raise ValueError("Prepared inputs differ from build inputs")
    expect(built["applicationId"], APP, "built application")
    expect(installed["applicationId"], APP, "application")
    expect(installed["identity"], built["identity"], "installed build")


def verify(device, captures, candidate):
    prepared = json.loads((device / "prepared.json").read_text())
    built = json.loads((device / "built.json").read_text())
    installed = json.loads((device / "installed.json").read_text())
    verify_binding(prepared, built, installed, candidate)
    # Read the retained files beside the receipts. Never follow paths from a
    # substituted build record to a different run's artifact directory.
    for key, filename in (("apk", "apk.apk"), ("bundle", "bundle.bundle"),
                          ("rawMap", "rawMap.map"), ("hermesMap", "hermesMap.map")):
        expect(digest_file(device / filename), built[key]["sha256"], filename)
    expect(digest_file(device / "PackageList.java"), built["packageListSha256"], "package registration")
    expect(digest_file(device / "autolinking.json"), built["autolinkingSha256"], "autolinking metadata")
    apk_hash = digest_file(device / "installed-base.apk")
    expect(apk_hash, installed["apkSha256"], "pulled APK")
    expect(apk_hash, built["apk"]["sha256"], "built APK")
    with ZipFile(device / "installed-base.apk") as apk:
        bundle = "assets/index.android.bundle"
        expect(apk.namelist().count(bundle), 1, "embedded bundle count")
        expect(hashlib.sha256(apk.read(bundle)).hexdigest(), built["bundle"]["sha256"], "embedded bundle")
    inputs = built["inputs"]
    expect(inputs["fixture"], digest_file(Path(__file__).with_name("OtpApp.tsx")), "fixture")
    expect(inputs["driver"], digest_file(Path(__file__).with_name("driver.mjs")), "driver")
    identities = {"Source": inputs["source"]["candidate"]}
    for label, package in (("Native package", "@fsds/react-native"), ("Icon package", "@fsds/iconography")):
        matches = [p["sha256"] for p in inputs["payloads"] if p["name"] == package]
        expect(len(matches), 1, package + " payload count")
        identities[label] = matches[0]
    initial = observe((captures / "initial.xml").read_bytes())
    verify_identity(initial, identities)
    verify_initial(initial)
    for i in range(7):
        step = "focused" if i == 0 else f"key{i}"
        raw = (captures / (step + ".xml")).read_bytes()
        state = observe(raw)
        verify_identity(state, identities)
        print(json.dumps({"step": step, "apk": apk_hash, "xml": hashlib.sha256(raw).hexdigest(),
                          **{k: v for k, v in state.items() if k != "labels"}}))
        verify_step(state, "123456"[:i])
    for scenario in SCENARIOS[1:]:
        phases = ("before", "request", "after") if scenario in ("delayed", "delayedFirst", "noHandler") else ("before", "after")
        if scenario == "delayedMoved":
            phases = ("before", "request", "moved", "after")
        for phase in phases:
            frame = scenario + "-" + phase
            raw = (captures / (frame + ".xml")).read_bytes()
            state = observe(raw)
            verify_identity(state, identities)
            print(json.dumps({"step": frame, "apk": apk_hash, "xml": hashlib.sha256(raw).hexdigest(),
                              **{k: v for k, v in state.items() if k != "labels"}}))
            verify_scenario(state, frame)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("device", type=Path)
    parser.add_argument("captures", type=Path)
    parser.add_argument("--source", help="Expected full candidate SHA for historical replay (defaults to HEAD)")
    args = parser.parse_args()
    source = args.source if args.source is not None else subprocess.check_output(
        ["git", "rev-parse", "HEAD"], cwd=Path(__file__).parent, text=True).strip()
    verify(args.device, args.captures, source)

