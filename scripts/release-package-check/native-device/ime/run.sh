#!/usr/bin/env bash
# Usage: bash ime/run.sh HOST APK OUTPUT SOURCE NATIVE_SHA256 ICON_SHA256
# HOST is the packed debug-key consumer directory. Run after device installation.
set -euo pipefail
if [[ $# != 6 ]]; then
  echo "Expected HOST APK OUTPUT SOURCE NATIVE_SHA256 ICON_SHA256" >&2
  exit 2
fi
here=$(cd "$(dirname "$0")" && pwd)
host=$1
apk=$2
out=$3
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/build-tools/36.0.0:$ANDROID_HOME/platform-tools:$PATH"
sdk="$ANDROID_HOME/platforms/android-36/android.jar"
device=(adb -s emulator-5590)
"${device[@]}" emu avd name | tr -d '\r' | grep -x FSDS_Release_API_36
[[ $("${device[@]}" shell getprop ro.kernel.qemu) == 1 ]]
[[ $("${device[@]}" shell getprop ro.build.version.sdk) == 36 ]]
[[ $("${device[@]}" shell getprop ro.product.cpu.abi) == arm64-v8a ]]
mkdir "$out"
installed=$("${device[@]}" shell pm path com.fsdspackedconsumer)
[[ $installed =~ ^package:/data/app/[-A-Za-z0-9_=~+]+/com\.fsdspackedconsumer-[-A-Za-z0-9_=~+]+/base\.apk$ ]]
"${device[@]}" pull "${installed#package:}" "$out/base.apk"
cmp "$apk" "$out/base.apk"
mkdir "$out/classes" "$out/dex"
javac --release 8 -classpath "$sdk" -d "$out/classes" "$here/OtpProbe.java"
d8 --lib "$sdk" --min-api 26 --output "$out/dex" "$out"/classes/probe/otp/*.class
aapt2 link -I "$sdk" --manifest "$here/AndroidManifest.xml" -o "$out/unsigned.apk"
zip -jq "$out/unsigned.apk" "$out/dex/classes.dex"
zipalign 4 "$out/unsigned.apk" "$out/aligned.apk"
apksigner sign --ks "$host/android/app/debug.keystore" --ks-key-alias androiddebugkey \
  --ks-pass pass:android --key-pass pass:android --out "$out/probe.apk" "$out/aligned.apk"
apksigner verify --verbose "$out/probe.apk"
shasum -a 256 "$out/base.apk" "$out/probe.apk" "$here/OtpProbe.java" "$here/AndroidManifest.xml" > "$out/inputs.sha256"
"${device[@]}" install -r "$out/probe.apk"
probe=$("${device[@]}" shell pm path probe.otp)
[[ $probe =~ ^package:/data/app/[-A-Za-z0-9_=~+]+/probe\.otp-[-A-Za-z0-9_=~+]+/base\.apk$ ]]
"${device[@]}" pull "${probe#package:}" "$out/installed-probe.apk"
cmp "$out/probe.apk" "$out/installed-probe.apk"
# Retain the expected ID outside the trace directory for offline verification.
run_id=$(python3 -c 'import uuid; print(uuid.uuid4().hex)')
echo "IME run ID: $run_id"
for action in pendingArrow arrow refocus commitDetach commitRestart batchCancel ownerBatch restartFinish restartCancel control compose finish cancel insert invalid nested cancelSecond backspace reconnect closeDuringComposition staleFinish staleCancel modern receiveClipboard autofill; do
  "${device[@]}" shell am instrument -w -e action "$action" -e runId "$run_id" probe.otp/.OtpProbe > "$out/$action.log" 2>&1
done
python3 -B "$here/../verify_ime.py" "$out" --run-id "$run_id" --apk "$apk" --source "$4" --native "$5" --icon "$6" | tee "$out/result.log"
