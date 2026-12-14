import SwiftUI

// The homepage's Doohickeys cards as iOS draws them: square Liquid Glass cards with 16 pt corners
// and a caption under each, on the site's wall (#171717 dark, #fafafa light; src/styles.css).
// One frame per glass variant, stacked with no gaps, so the diff script finds each card by its
// frame. Launch arguments: -variants regular,clear,black50 -backdrop dark|light|darkdetail|lightdetail
// -size 190

struct Variant: Identifiable {
    let id: String
    let glass: Glass
}

let variants: [Variant] = [
    Variant(id: "regular", glass: .regular),
    Variant(id: "clear", glass: .clear),
    Variant(id: "black30", glass: .regular.tint(.black.opacity(0.3))),
    Variant(id: "black50", glass: .regular.tint(.black.opacity(0.5))),
    Variant(id: "black70", glass: .regular.tint(.black.opacity(0.7))),
    Variant(id: "clearblack30", glass: .clear.tint(.black.opacity(0.3))),
    Variant(id: "clearblack50", glass: .clear.tint(.black.opacity(0.5))),
    Variant(id: "wall50", glass: .regular.tint(Color(white: 0x17 / 255).opacity(0.5))),
]

enum Backdrop: String {
    case dark, light, darkdetail, lightdetail

    var scheme: ColorScheme { rawValue.hasPrefix("dark") ? .dark : .light }
    var detailed: Bool { rawValue.hasSuffix("detail") }

    // The site's surface-1 in each theme.
    var wall: Color {
        scheme == .dark
            ? Color(red: 0x17 / 255, green: 0x17 / 255, blue: 0x17 / 255)
            : Color(red: 0xfa / 255, green: 0xfa / 255, blue: 0xfa / 255)
    }
}

// Something behind the glass: a soft patch of light, hard bars like the blind's slats, and text,
// each crossing the card's edge so the frost, the rim and what shows through can be read.
struct Detail: View {
    let scheme: ColorScheme
    let size: CGFloat

    var body: some View {
        let ink: Color = scheme == .dark ? .white : .black
        ZStack(alignment: .topLeading) {
            RadialGradient(
                colors: [ink.opacity(scheme == .dark ? 0.16 : 0.08), .clear],
                center: UnitPoint(x: 0.25, y: 0.4), startRadius: 0, endRadius: size * 0.6
            )
            VStack(spacing: 10) {
                ForEach(0..<4, id: \.self) { _ in ink.opacity(0.12).frame(height: 10) }
            }
            .frame(width: size * 0.9)
            .offset(x: size * 0.75, y: 40)
            Text("Behind the glass, a line of text runs past its edge.")
                .font(.system(size: 15, weight: .semibold))
                .foregroundStyle(ink.opacity(0.7))
                .fixedSize()
                .offset(x: 12, y: 24 + size * 0.7)
        }
    }
}

struct CardFrame: View {
    let variant: Variant
    let backdrop: Backdrop
    let size: CGFloat

    var body: some View {
        ZStack(alignment: .topLeading) {
            backdrop.wall
            if backdrop.detailed { Detail(scheme: backdrop.scheme, size: size) }
            VStack(alignment: .leading, spacing: 12) {
                Color.clear
                    .frame(width: size, height: size)
                    .glassEffect(variant.glass, in: .rect(cornerRadius: 16))
                Text(variant.id)
                    .font(.system(size: 14, weight: .medium))
                    .foregroundStyle(.primary)
            }
            .offset(x: 40, y: 24)
        }
        .frame(width: 402, height: size + 80)
        .clipped()
    }
}

struct CaptureView: View {
    let names: [String]
    let backdrop: Backdrop
    let size: CGFloat

    var body: some View {
        VStack(spacing: 0) {
            ForEach(variants.filter { names.contains($0.id) }) { variant in
                CardFrame(variant: variant, backdrop: backdrop, size: size)
            }
            Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .ignoresSafeArea()
        .background { backdrop.wall.ignoresSafeArea() }
        .environment(\.colorScheme, backdrop.scheme)
        .statusBarHidden()
        .persistentSystemOverlays(.hidden)
    }
}

@main
struct GlassDoohickeyApp: App {
    private let defaults = UserDefaults.standard

    var body: some Scene {
        WindowGroup {
            CaptureView(
                names: (defaults.string(forKey: "variants") ?? "regular,clear,black50")
                    .split(separator: ",").map(String.init),
                backdrop: Backdrop(rawValue: defaults.string(forKey: "backdrop") ?? "") ?? .dark,
                size: defaults.object(forKey: "size") == nil ? 190 : defaults.double(forKey: "size")
            )
        }
    }
}
