import SwiftUI

// The Pseudo Glass essay's comparison: the iOS 27 Photos viewer's controls in regular Liquid
// Glass over Imo's photo of a street in Tokyo (tokyo.jpg), laid out exactly as src/doohickeys/pseudo-glass/glass-compare-layout.ts lays
// out the CSS half. The controls' sizes and symbols are Photos' own, measured in the simulator
// (402 pt wide iPhone): a 44 pt back button, a 160 pt title capsule and a more button at the top; a 48 pt
// share button, a capsule of heart, info and adjust, and a trash button at the bottom. The
// figure pulls the two bars together around the photo. Launch arguments pick what to draw:
//   -stage phone|desktop|photos   phone: 362 x 320 pt; desktop: 544 x 340 pt, its controls 1.1
//                                 times as large; photos: the whole screen with the controls
//                                 where Photos puts them, to check them against Photos itself
//   -layer glass           the controls in glass, with their symbols, over the photo
//   -layer backdrop        the photo alone
//   -backdrop solid        the site's plain wall in place of the photo (glass layer only)
//   -layer ink             the symbols and title alone, over -ground black|white, so
//                          process.py can pull them out with their alpha for the CSS half
// The light and dark looks follow the simulator's appearance (simctl ui appearance).

@main struct GlassCompareApp: App {
  var body: some Scene {
    WindowGroup { Fixture().statusBarHidden() }
  }
}

enum Layer: String { case glass, backdrop, ink }

struct Stage {
  let size: CGSize
  /// How much larger than Photos' own the controls are drawn.
  let scale: CGFloat
  /// The tops of the two bars, in points.
  let top: CGFloat
  let bottom: CGFloat
  static let phone = Stage(size: CGSize(width: 362, height: 320), scale: 1, top: 16, bottom: 320 - 16 - 48)
  static let desktop = Stage(
    size: CGSize(width: 544, height: 340), scale: 1.1, top: 16 * 1.1, bottom: 340 - (16 + 48) * 1.1)
  /// Photos' own layout on an iPhone 18 Pro's screen.
  static let photos = Stage(size: CGSize(width: 402, height: 874), scale: 1, top: 62, bottom: 798)
}

/// Where the stage sits on the screen, in points; process.py crops it out from there.
let stageOrigin = CGPoint(x: 30, y: 120)

struct Fixture: View {
  @Environment(\.colorScheme) private var scheme
  private let defaults = UserDefaults.standard
  private var stageName: String { defaults.string(forKey: "stage") ?? "phone" }
  private var layer: Layer { Layer(rawValue: defaults.string(forKey: "layer") ?? "") ?? .glass }
  private var ground: Color { defaults.string(forKey: "ground") == "white" ? .white : .black }
  /// `-backdrop solid` sets the glass on the site's plain wall instead of the photo: #fafafa in
  /// light, #171717 in dark (--surface-1 in src/styles.css), where pseudo glass is meant to sit.
  private var solid: Bool { defaults.string(forKey: "backdrop") == "solid" }
  private var wall: Color {
    scheme == .dark ? Color(red: 23 / 255, green: 23 / 255, blue: 23 / 255)
      : Color(red: 250 / 255, green: 250 / 255, blue: 250 / 255)
  }

  var body: some View {
    let stage = stageName == "desktop" ? Stage.desktop : stageName == "photos" ? Stage.photos : Stage.phone
    let origin = stageName == "photos" ? .zero : stageOrigin
    ZStack(alignment: .topLeading) {
      Color(white: 0.5)
      ZStack(alignment: .topLeading) {
        if layer == .ink { ground } else if solid { wall } else { photo(stage) }
        if layer != .backdrop { Controls(glass: layer == .glass, stage: stage) }
      }
      .frame(width: stage.size.width, height: stage.size.height, alignment: .topLeading)
      .clipped()
      .offset(x: origin.x, y: origin.y)
    }
    .ignoresSafeArea()
  }

  /// The photo, sharp as Photos shows it, filling the stage about its middle across and a
  /// little below it down, so the bars sit over the buildings and the road. On the reference
  /// stage it sits as Photos letterboxes it, across the screen's width in its middle.
  @ViewBuilder private func photo(_ stage: Stage) -> some View {
    let image = UIImage(contentsOfFile: Bundle.main.path(forResource: "tokyo", ofType: "jpg") ?? "") ?? UIImage()
    let aspect = image.size.height / max(image.size.width, 1)
    if stageName == "photos" {
      ZStack {
        scheme == .dark ? Color.black : Color.white
        Image(uiImage: image).resizable().frame(width: stage.size.width, height: stage.size.width * aspect)
      }
    } else {
      // Fill the stage, the photo's point at (0.5, focus) in its middle where it can be.
      let focus: CGFloat = stageName == "desktop" ? 0.6 : 0.55
      let fill = max(stage.size.width, stage.size.height / aspect)
      let height = fill * aspect
      let x = min(0, max(stage.size.width - fill, stage.size.width / 2 - fill * 0.5))
      let y = min(0, max(stage.size.height - height, stage.size.height / 2 - height * focus))
      Image(uiImage: image).resizable().frame(width: fill, height: height).offset(x: x, y: y)
    }
  }
}

/// Photos' controls: back, the title capsule and more along the top; share, the capsule of
/// heart, info and adjust, and trash along the bottom. The numbers match photosLayout in
/// src/doohickeys/pseudo-glass/glass-compare-layout.ts.
struct Controls: View {
  let glass: Bool
  let stage: Stage
  private var k: CGFloat { stage.scale }
  private var width: CGFloat { stage.size.width }

  var body: some View {
    ZStack(alignment: .topLeading) {
      button("chevron.left", size: 44).offset(x: 16 * k, y: stage.top)
      title.offset(x: (width - 160 * k) / 2, y: stage.top)
      button("ellipsis", size: 44).offset(x: width - 60 * k, y: stage.top)
      button("square.and.arrow.up", size: 48).offset(x: 28 * k, y: stage.bottom)
      tools.offset(x: (width - 162.3 * k) / 2, y: stage.bottom)
      button("trash", size: 48).offset(x: width - 76 * k, y: stage.bottom)
    }
  }

  private func symbol(_ name: String) -> some View {
    Image(systemName: name)
      .font(.system(size: 22 * k, weight: .medium))
      .foregroundStyle(.primary)
  }

  private func button(_ name: String, size: CGFloat) -> some View {
    symbol(name)
      .frame(width: size * k, height: size * k)
      .modifier(Glass(on: glass, shape: Circle()))
  }

  private var title: some View {
    VStack(spacing: 0) {
      // What iOS 27 Photos titles this photo (Komagome, 30 April 2026, 7:53 AM in Tokyo),
      // written the way Imo's own devices write dates, without the year as it is this year's.
      Text("30 April").font(.system(size: 15 * k, weight: .semibold))
      Text("7.53 AM").font(.system(size: 11 * k, weight: .medium))
    }
    .foregroundStyle(.primary)
    .frame(width: 160 * k, height: 44 * k)
    .modifier(Glass(on: glass, shape: Capsule()))
  }

  private var tools: some View {
    HStack(spacing: 0) {
      symbol("heart").frame(width: 54.7 * k)
      symbol("info.circle").frame(width: 54.7 * k)
      symbol("slider.horizontal.3").frame(width: 54.7 * k)
    }
    .frame(width: 162.3 * k, height: 48 * k)
    .modifier(Glass(on: glass, shape: Capsule()))
  }
}

/// The glass behind the control, its content laid over it rather than inside the effect, as the
/// CSS half lays the captured symbols over its glass.
struct Glass<S: Shape>: ViewModifier {
  let on: Bool
  let shape: S
  func body(content: Content) -> some View {
    content.background {
      if on { Color.clear.glassEffect(.regular, in: shape) }
    }
  }
}
