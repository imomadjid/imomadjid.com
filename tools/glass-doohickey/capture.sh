#!/usr/bin/env zsh
# Lossless 3x captures of the Doohickeys card fixture in the iOS simulator.
# Usage: capture.sh <out-dir> <variants> <backdrop> [size]
#   capture.sh shots regular,clear,black50 dark 190
# Env: SIM names the simulator (default "GlassDoohickey", an iPhone 16 Pro on iOS 27);
# BUILD=0 skips the build.
set -euo pipefail

cd "${0:A:h}"
out=${1:?out dir}; variants=${2:?variants}; backdrop=${3:?backdrop}; size=${4:-190}
sim=${SIM:-GlassDoohickey}
app=build/Build/Products/Debug-iphonesimulator/GlassDoohickey.app
bundle=com.imomadjid.dev.GlassDoohickey

if [[ ${BUILD:-1} == 1 ]]; then
  [[ -d GlassDoohickey.xcodeproj ]] || xcodegen generate -q
  xcodebuild -project GlassDoohickey.xcodeproj -scheme GlassDoohickey -derivedDataPath build \
    -destination "platform=iOS Simulator,name=$sim" -quiet build
fi

xcrun simctl boot "$sim" 2>/dev/null || true
xcrun simctl bootstatus "$sim" -b >/dev/null
case $backdrop in dark*) scheme=dark ;; *) scheme=light ;; esac
xcrun simctl ui "$sim" appearance $scheme
xcrun simctl install "$sim" "$app"
xcrun simctl terminate "$sim" $bundle 2>/dev/null || true
xcrun simctl launch "$sim" $bundle -variants "$variants" -backdrop "$backdrop" -size "$size" \
  >/dev/null
# Glass settles after its appear animation.
sleep 2

mkdir -p "$out"
file="$out/${backdrop}-${size}-${variants//,/_}.png"
xcrun simctl io "$sim" screenshot --type=png "$file" >/dev/null 2>&1
echo "$file"
