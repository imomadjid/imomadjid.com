import SwiftUI

// The Pseudo Glass essay's comparison: Control Center-style modules in iOS 27's regular Liquid
// Glass over a blurred wallpaper, laid out exactly as src/lib/glass-compare.ts lays out the CSS
// half. Launch arguments pick what to draw:
//   -stage phone|desktop   phone: the top of the iPhone 18 Pro's wallpaper, 342 x 300 pt;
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
  static let phone = Stage(size: CGSize(width: 342, height: 300))
  static let desktop = Stage(size: CGSize(width: 544, height: 340))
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
        if layer != .backdrop { Modules(glass: layer == .glass, desktop: isDesktop) }
      }
      .frame(width: stage.size.width, height: stage.size.height)
      .clipped()
      .offset(x: stageOrigin.x, y: stageOrigin.y)
    }
    .ignoresSafeArea()
  }

  /// Softened a little, as a photo's background is: pseudo glass doesn't blur, so a sharper one shows
  /// the frost it lacks.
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
      .blur(radius: 6, opaque: true)
    } else {
      // The top of the wallpaper at the phone's own width (402 pt), its middle across the stage.
      let width: CGFloat = 402
      ZStack(alignment: .top) {
        Color.black
        Image(uiImage: image).resizable().frame(width: width, height: width * aspect)
      }
      .frame(width: stage.size.width, height: stage.size.height, alignment: .top)
      .blur(radius: 6, opaque: true)
    }
  }
}

/// Four columns of modules (64 pt, 14 pt apart on the phone; 72 and 16 on the desktop): two
/// round buttons over the Focus pill, two tall sliders, then a row of four round buttons. The
/// numbers match compareStages in src/lib/glass-compare.ts.
struct Modules: View {
  let glass: Bool
  let desktop: Bool
  private var unit: CGFloat { desktop ? 72 : 64 }
  private var gap: CGFloat { desktop ? 16 : 14 }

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
        slider("sun.max.fill", level: 0.55)
        slider("speaker.wave.2.fill", level: 0.35)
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
      .font(.system(size: 24, weight: .medium))
      .symbolRenderingMode(.hierarchical)
      .foregroundStyle(.white)
      .frame(width: unit, height: unit)
      .modifier(Glass(on: glass, shape: Circle()))
  }

  private var focus: some View {
    HStack(spacing: 0) {
      Circle()
        .fill(.white)
        .frame(width: unit - 14, height: unit - 14)
        .overlay {
          Image(systemName: "moon.fill")
            .font(.system(size: 22, weight: .medium))
            // Grey, as the sliders' symbols on white: dark glass drains a colour to white.
            .symbolRenderingMode(.hierarchical)
            .foregroundStyle(Color(white: 0.42))
        }
        .padding(.leading, 7)
      Spacer(minLength: 0)
      Text("Focus")
        .font(.system(size: 17, weight: .semibold))
        .foregroundStyle(.white)
      Image(systemName: "chevron.up.chevron.down")
        .font(.system(size: 12, weight: .semibold))
        .foregroundStyle(.white.opacity(0.6))
        .padding(.leading, 6)
        .padding(.trailing, 16)
    }
    .frame(width: unit * 2 + gap, height: unit)
    .modifier(Glass(on: glass, shape: Capsule()))
  }

  private func slider(_ symbol: String, level: CGFloat) -> some View {
    let height = unit * 2 + gap
    return ZStack(alignment: .bottom) {
      Rectangle().fill(.white).frame(height: height * level)
      Image(systemName: symbol)
        .font(.system(size: 24, weight: .medium))
        .symbolRenderingMode(.hierarchical)
        .foregroundStyle(Color(white: 0.42))
        .padding(.bottom, 22)
    }
    .frame(width: unit, height: height, alignment: .bottom)
    .clipShape(Capsule())
    .modifier(Glass(on: glass, shape: Capsule()))
  }
}

struct Glass<S: Shape>: ViewModifier {
  let on: Bool
  let shape: S
  func body(content: Content) -> some View {
    if on { content.glassEffect(.regular, in: shape) } else { content }
  }
}
