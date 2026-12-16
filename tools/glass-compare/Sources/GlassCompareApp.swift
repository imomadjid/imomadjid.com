import SwiftUI

// The Pseudo Glass essay's comparison: Control Center-style modules in iOS 27's regular Liquid
// Glass over the wallpaper, laid out exactly as src/lib/glass-compare.ts lays out the CSS half.
// Sizes follow an iOS 27 Control Center screenshot on an iPhone (402 pt wide): 70 pt modules
// 15 pt apart, symbols about 27 pt. Launch arguments pick what to draw:
//   -stage phone|desktop   phone: the top of the iPhone 18 Pro's wallpaper, 362 x 320 pt;
//                          desktop: the MacBook Pro's, zoomed into its top right, 544 x 340 pt
//   -layer glass           the modules in glass, with their symbols, over the wallpaper
//   -layer backdrop        the wallpaper alone
//   -layer ink             the symbols, label and fills alone, over -ground black|white, so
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
  /// A round module's diameter and the gap between modules; the rest scales with the unit.
  let unit: CGFloat
  let gap: CGFloat
  static let phone = Stage(size: CGSize(width: 362, height: 320), unit: 70, gap: 15)
  static let desktop = Stage(size: CGSize(width: 544, height: 340), unit: 76, gap: 16)
}

/// Where the stage sits on the screen, in points; process.py crops it out from there.
let stageOrigin = CGPoint(x: 30, y: 120)

struct Fixture: View {
  @Environment(\.colorScheme) private var scheme
  private let defaults = UserDefaults.standard
  private var isDesktop: Bool { defaults.string(forKey: "stage") == "desktop" }
  private var layer: Layer { Layer(rawValue: defaults.string(forKey: "layer") ?? "") ?? .glass }
  private var ground: Color { defaults.string(forKey: "ground") == "white" ? .white : .black }

  var body: some View {
    let stage = isDesktop ? Stage.desktop : Stage.phone
    ZStack(alignment: .topLeading) {
      Color(white: 0.5)
      ZStack {
        if layer == .ink { ground } else { wallpaper(stage) }
        if layer != .backdrop { Modules(glass: layer == .glass, unit: stage.unit, gap: stage.gap) }
      }
      .frame(width: stage.size.width, height: stage.size.height)
      .clipped()
      .offset(x: stageOrigin.x, y: stageOrigin.y)
    }
    .ignoresSafeArea()
  }

  /// Barely softened (2 pt): pseudo glass doesn't blur, so the sharper the wallpaper, the more the
  /// comparison shows the frost it lacks.
  @ViewBuilder private func wallpaper(_ stage: Stage) -> some View {
    let name = isDesktop ? "macbook-pro" : (scheme == .dark ? "iphone-black" : "iphone-silver")
    let image = UIImage(contentsOfFile: Bundle.main.path(forResource: name, ofType: "png", inDirectory: "Wallpapers") ?? "") ?? UIImage()
    let aspect = image.size.height / max(image.size.width, 1)
    if isDesktop {
      // The top right third of the wallpaper across the stage.
      let width = stage.size.width * 3
      ZStack(alignment: .topTrailing) {
        Color.black
        Image(uiImage: image).resizable().frame(width: width, height: width * aspect)
      }
      .frame(width: stage.size.width, height: stage.size.height, alignment: .topTrailing)
      .blur(radius: 2, opaque: true)
    } else {
      // The top of the wallpaper at the phone's own width (402 pt), its middle across the stage.
      let width: CGFloat = 402
      ZStack(alignment: .top) {
        Color.black
        Image(uiImage: image).resizable().frame(width: width, height: width * aspect)
      }
      .frame(width: stage.size.width, height: stage.size.height, alignment: .top)
      .blur(radius: 2, opaque: true)
    }
  }
}

/// Four columns of modules: two round buttons over the Focus pill, two tall sliders, then a row
/// of four round buttons. The numbers match moduleLayout in src/lib/glass-compare.ts.
struct Modules: View {
  let glass: Bool
  let unit: CGFloat
  let gap: CGFloat
  /// Control Center's own sizes are for a 70 pt module.
  private var k: CGFloat { unit / 70 }

  var body: some View {
    VStack(spacing: gap) {
      HStack(alignment: .top, spacing: gap) {
        VStack(spacing: gap) {
          HStack(spacing: gap) {
            round("lock.rotation")
            round("bell.fill")
          }
          focus
        }
        slider("sun.max.fill", colour: .yellow, level: 0.34)
        slider("speaker.wave.2.fill", colour: .cyan, level: 0.44)
      }
      HStack(spacing: gap) {
        round("flashlight.off.fill")
        round("timer")
        round("camera.fill")
        round("record.circle")
      }
    }
  }

  private func round(_ symbol: String) -> some View {
    Image(systemName: symbol)
      .font(.system(size: 27 * k, weight: .medium))
      .symbolRenderingMode(.hierarchical)
      .foregroundStyle(.white)
      .frame(width: unit, height: unit)
      .modifier(Glass(on: glass, shape: Circle()))
  }

  /// A white moon on a translucent white circle, then the label and its chevrons.
  private var focus: some View {
    HStack(spacing: 0) {
      Circle()
        .fill(.white.opacity(0.28))
        .frame(width: 41 * k, height: 41 * k)
        .overlay {
          Image(systemName: "moon.fill")
            .font(.system(size: 21 * k, weight: .medium))
            .foregroundStyle(.white)
        }
        .padding(.leading, 14.5 * k)
      Text("Focus")
        .font(.system(size: 14 * k, weight: .medium))
        .foregroundStyle(.white)
        .padding(.leading, 9.5 * k)
      Image(systemName: "chevron.up.chevron.down")
        .font(.system(size: 11 * k, weight: .semibold))
        .foregroundStyle(.white.opacity(0.7))
        .padding(.leading, 5 * k)
      Spacer(minLength: 0)
    }
    .frame(width: unit * 2 + gap, height: unit)
    .modifier(Glass(on: glass, shape: Capsule()))
  }

  /// A white level from the bottom, its symbol in colour in the bottom module's square.
  private func slider(_ symbol: String, colour: Color, level: CGFloat) -> some View {
    let height = unit * 2 + gap
    return ZStack(alignment: .bottom) {
      Rectangle().fill(.white).frame(height: height * level)
      Image(systemName: symbol)
        .font(.system(size: 26 * k, weight: .medium))
        .symbolRenderingMode(.hierarchical)
        .foregroundStyle(colour)
        .frame(width: unit, height: unit)
    }
    .frame(width: unit, height: height, alignment: .bottom)
    .clipShape(Capsule())
    .modifier(Glass(on: glass, shape: Capsule()))
  }
}

/// The glass behind the module, its content laid over it rather than inside the effect: dark
/// glass drains a colour in its content to white, and Control Center keeps its colours.
struct Glass<S: Shape>: ViewModifier {
  let on: Bool
  let shape: S
  func body(content: Content) -> some View {
    content.background {
      if on { Color.clear.glassEffect(.regular, in: shape) }
    }
  }
}
