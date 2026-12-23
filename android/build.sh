#!/bin/bash
# Builds XO.apk without Gradle.
# Needs: aapt2, zipalign, apksigner, a JDK, and
#   ANDROID_JAR  android.jar of Android 13 (API 33)
#   R8_JAR       r8.jar from https://storage.googleapis.com/r8-releases/raw/8.9.35/r8.jar
#   XO_KEYSTORE, XO_KEYSTORE_PASS  the signing key. Keep it private and keep it safe:
#                an update installs over the old app only if it is signed with the same key.
# Usage: android/build.sh <version number> <output.apk>
set -euo pipefail
cd "$(dirname "$0")"
version=$1
out=$(realpath -m "$2")
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

mkdir -p "$work/assets" "$work/gen" "$work/classes" "$work/dex"
cp -r ../app "$work/assets/app"
rm "$work/assets/app/sw.js" # the app's files are already on the phone
aapt2 compile --dir res -o "$work/res.zip"
aapt2 link -o "$work/base.apk" -I "$ANDROID_JAR" --manifest AndroidManifest.xml --java "$work/gen" -A "$work/assets" \
  --min-sdk-version 26 --target-sdk-version 33 --version-code "$version" --version-name "$version" "$work/res.zip"
find src "$work/gen" -name '*.java' -print0 | xargs -0 javac -Xlint:all,-options -source 11 -target 11 -classpath "$ANDROID_JAR" -d "$work/classes"
find "$work/classes" -name '*.class' -print0 | xargs -0 java -cp "$R8_JAR" com.android.tools.r8.D8 --release --min-api 26 --lib "$ANDROID_JAR" --output "$work/dex"
(cd "$work/dex" && zip -q "$work/base.apk" classes.dex)
zipalign -f 4 "$work/base.apk" "$work/aligned.apk"
apksigner sign --ks "$XO_KEYSTORE" --ks-pass env:XO_KEYSTORE_PASS --out "$out" "$work/aligned.apk"
apksigner verify --print-certs "$out" | head -2
