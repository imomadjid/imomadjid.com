#!/usr/bin/env zsh
# Captures the comparison fixture in the iOS 27 simulator: for each stage (phone on an iPhone 18
# Pro named GlassCompare, desktop on a 13-inch iPad Pro named GlassCompareWide) and appearance,
# the glass, the photo alone, the symbols over black and over white, and the glass again over the
# site's plain wall (glass-solid). SHOTS="glass-solid" captures only those. Then run
#   uv run --with pillow --with numpy process.py shots ../../src/assets/glass-compare
# The photo is tokyo.jpg, bundled with the app.
set -euo pipefail
cd "${0:A:h}"
app=build/Build/Products/Debug-iphonesimulator/GlassCompare.app
bundle=com.imomadjid.dev.GlassCompare

if [[ ${BUILD:-1} == 1 ]]; then
  [[ -d GlassCompare.xcodeproj ]] || xcodegen generate -q
  xcodebuild -project GlassCompare.xcodeproj -scheme GlassCompare -derivedDataPath build \
    -destination "generic/platform=iOS Simulator" -quiet build
fi

mkdir -p shots
for pair in phone:GlassCompare desktop:GlassCompareWide; do
  stage=${pair%%:*}; sim=${pair##*:}
  xcrun simctl boot "$sim" 2>/dev/null || true
  xcrun simctl bootstatus "$sim" -b >/dev/null
  xcrun simctl install "$sim" "$app"
  for scheme in light dark; do
    xcrun simctl ui "$sim" appearance $scheme
    for shot in ${=SHOTS:-glass backdrop ink-black ink-white glass-solid}; do
      backdrop=photo; ground=black
      case $shot in
        glass) layer=glass ;;
        backdrop) layer=backdrop ;;
        ink-*) layer=ink; ground=${shot#ink-} ;;
        glass-solid) layer=glass; backdrop=solid ;;
      esac
      xcrun simctl terminate "$sim" $bundle 2>/dev/null || true
      xcrun simctl launch "$sim" $bundle -stage $stage -layer $layer -ground $ground -backdrop $backdrop >/dev/null
      # Glass settles after its appear animation.
      sleep 2.5
      xcrun simctl io "$sim" screenshot --type=png "shots/$stage-$scheme-$shot.png" >/dev/null 2>&1
      echo "shots/$stage-$scheme-$shot.png"
    done
  done
done
