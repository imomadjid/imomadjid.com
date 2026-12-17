# tools/glass-tints

A capture fixture that runs on a Mac with Xcode and an iOS simulator.

- `tools/glass-tints/` is a SwiftUI fixture (iOS and macOS 26+) rendering Liquid Glass tinted with Tailwind colors converted to Display P3. Generate with `xcodegen generate` there. `capture.sh` takes lossless 3x PNGs from an iOS 27 simulator named `GlassTints` (iPhone 16 Pro) into `<dir>/ref`; `shoot.sh` renders `/dev/glass` at 3x into `<dir>/web`; `tintdiff.py` diffs the tinted reference frames per region. Fit against simulator captures, not macOS: macOS glass can differ, and inactive macOS windows desaturate it. Its `plain` swatch is untinted `.regular` glass, the reference for static glass; `plainfit.py` renders the static glass tokens from `src/styles.css` in headless Chrome at the same geometry and reports the error per region against those captures.
