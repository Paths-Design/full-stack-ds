"""Execute the real Control consumer and require informative hostile failures."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys

if len(sys.argv) not in (4, 5):
    raise SystemExit("Supply transfer JSON, expectation JSON, evidence directory, and optional --visible")

source, expected, evidence = (Path(value).resolve() for value in sys.argv[1:4])
project = Path(__file__).resolve().parent
visible = len(sys.argv) == 5 and sys.argv[4] == "--visible"
evidence.mkdir(parents=True, exist_ok=True)
receipt = {
    "inputs": {str(path): hashlib.sha256(path.read_bytes()).hexdigest() for path in (source, expected)},
    "sources": {path.name: hashlib.sha256(path.read_bytes()).hexdigest() for path in (project / "transfer_view.gd", project / "transfer_verify.gd", project / "project.godot", Path(__file__))},
    "runs": [],
}
cases = [("headless", "baseline", None), ("wrongPosition", "wrongPosition", "visible position mismatch"), ("wrongIdentity", "wrongIdentity", "typed identity mismatch"), ("noMetric", "noMetric", "unexpected position node without capability")]
if visible:
    cases.append(("visible", "baseline", None))
for label, control, diagnostic in cases:
    directory = evidence / label
    directory.mkdir(exist_ok=True)
    output = directory / "observed.json"
    output.unlink(missing_ok=True)
    command = ["/Applications/Godot.app/Contents/MacOS/Godot"]
    if label != "visible":
        command.append("--headless")
    command += ["--path", str(project), "--log-file", str(directory / "engine.log"), "--script", "res://transfer_verify.gd", "--", str(source), str(expected), str(directory), control]
    result = subprocess.run(command, capture_output=True, text=True, timeout=45)
    log = result.stdout + result.stderr
    (directory / "player.log").write_text(log)
    observation = json.loads(output.read_text()) if output.exists() else {}
    failures = observation.get("failures", [])
    passed = (
        result.returncode == (0 if diagnostic is None else 1)
        and output.exists()
        and not re.search(r"SCRIPT ERROR|Parse Error|Assertion failed", log)
        and (not failures if diagnostic is None else any(diagnostic in item for item in failures))
        and (label != "visible" or observation.get("display") != "headless")
    )
    if label == "visible":
        passed = passed and all(Path(record.get("frame", "")).is_file() for record in observation.get("observations", {}).values())
    run = {"label": label, "command": command, "exitCode": result.returncode, "expectedDiagnostic": diagnostic, "passed": passed, "observations": str(output), "failures": failures}
    receipt["runs"].append(run)
    (evidence / "receipt.json").write_text(json.dumps(receipt, indent=2))
    print(json.dumps(run))
    if not passed:
        print(log)
        raise SystemExit(1)
