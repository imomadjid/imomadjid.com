import { roundedBox } from "./rings.wgsl";

struct SurfaceParams {
  surfaceColor: vec3f,
  night: f32,
  intensity: f32,
  warmth: f32,
  direction: f32,
  entranceDawn: f32,
  entranceDusk: f32,
  // 1 encodes the light as a hard-light layer over the page instead of painting the wall.
  overlay: f32,
  // The canvas's top and height in frame heights; it overscans the frame on touch screens.
  viewTop: f32,
  viewSpan: f32,
  // The plain wall painted under that layer: the surface, raised through the sunrise and sunset
  // glow (`glowBackdrop` in src/lib/sunlit-backdrop.ts).
  backdrop: vec3f,
  // Glass panes standing off the wall (src/components/use-glass-panes.ts), in the wall's units: x runs
  // from -aspect to 0, y down the frame, both in frame heights. `pixel` is one output pixel.
  aspect: f32,
  pixel: f32,
  // The sun, as the light pass places it, and the beam's aim, for the shadows' softness.
  source: vec3f,
  aimX: f32,
  aimY: f32,
  softness: f32,
  progressiveSoftness: f32,
  // The glass: the share of light it lets through, the share of its look that is its own front
  // (the rest is the wall seen through it), how far its frost spreads what's behind (wall units),
  // how much light scattered inside it softens its front, its edge's glint (1 is glass's own
  // reflectance), how far the light it lets through spreads per unit of depth, and the least
  // half-width of its shadow's edge (wall units). See `glass` in ambient-settings.ts.
  transmission: f32,
  surfaceShare: f32,
  frost: f32,
  scatter: f32,
  glint: f32,
  shadowSpread: f32,
  shadowEdge: f32,
  paneCount: f32,
  // The panes fade out to the left between these wall x's, as the row's mask fades the cards.
  paneFade: vec2f,
  // Each pane's rect (centre x, y, half width, half height) and profile (corner radius, depth,
  // the width of its rounded edge, and how lit it is, 0 to 1: its shadow and, where content is lit,
  // its face's light, which shows the plain surface unlit).
  paneRect0: vec4f,
  paneProfile0: vec4f,
  paneRect1: vec4f,
  paneProfile1: vec4f,
  paneRect2: vec4f,
  paneProfile2: vec4f,
  paneRect3: vec4f,
  paneProfile3: vec4f,
}
@group(0) @binding(0) var<uniform> params: SurfaceParams;
@group(0) @binding(1) var lighting: texture_2d<f32>;
@group(0) @binding(2) var linearSampler: sampler;

fn srgbToLinear(c: vec3f) -> vec3f {
  return select(c / 12.92, pow((c + 0.055) / 1.055, vec3f(2.4)), c > vec3f(0.04045));
}
fn linearToSrgb(c: vec3f) -> vec3f {
  return select(c * 12.92, 1.055 * pow(max(c, vec3f(0.0)), vec3f(1.0 / 2.4)) - 0.055, c > vec3f(0.0031308));
}
// Interleaved gradient noise: a fixed pattern with no visible structure at this scale.
fn ditherNoise(position: vec2f) -> f32 {
  return fract(52.9829189 * fract(dot(position, vec2f(0.06711056, 0.00583715))));
}

// Encodes the lit wall as a CSS hard-light layer over the plain wall painted beneath it, so
// content under it takes the same light. Hard-light multiplies by 2s below 0.5 and screens with
// 2s - 1 above it, per channel, in sRGB: shade divides the wall by the backdrop, and light brighter
// than the backdrop is the share of the gap to white that it fills. 0.5 leaves a pixel unchanged.
fn encodeHardLight(wall: vec3f, backdrop: vec3f) -> vec3f {
  let shade = 0.5 * clamp(wall / max(backdrop, vec3f(0.0001)), vec3f(0.0), vec3f(1.0));
  let light = 0.5 + 0.5 * clamp((wall - backdrop) / max(1.0 - backdrop, vec3f(0.0001)), vec3f(0.0), vec3f(1.0));
  return select(light, shade, wall <= backdrop);
}

// Wall point to the lighting texture's UV.
fn wallUv(p: vec2f) -> vec2f {
  return vec2f(p.x / params.aspect + 1.0, (p.y - params.viewTop) / params.viewSpan);
}
fn visibilityAt(p: vec2f) -> f32 {
  return textureSampleLevel(lighting, linearSampler, wallUv(p), 0.0).r;
}
// The wall's visibility averaged over a disk of this radius (wall units): a golden-angle spiral of
// this many taps.
fn blurredVisibility(p: vec2f, radius: f32, taps: u32) -> f32 {
  var sum = 0.0;
  let count = f32(taps);
  for (var i = 0u; i < taps; i += 1u) {
    let fi = f32(i);
    let theta = fi * 2.399963;
    sum += visibilityAt(p + vec2f(cos(theta), sin(theta)) * radius * sqrt((fi + 0.5) / count));
  }
  return sum / count;
}

struct Paned {
  visibility: f32,
  // Added light: the sun's glint off a pane's rounded edge.
  glint: f32,
  // How much of this point is a pane not lit yet (its profile's light below 1), which shows the
  // plain surface: a card landing from full screen, unlit above the light, relights so.
  unlit: f32,
}

// What glass panes do to the light here, checked against a ray-traced reference (a copy of the light
// pass with its receiver raised to the panes' fronts and the panes as occluders).
// On the wall: a pane blocks the sun's direct light and lets `transmission` of it through, spread
// by its frost around where each ray lands, so its shadow is a soft glow that spills a little past
// its outline. The outline itself would be crisp (its penumbra is only the sun's size times the
// pane's depth, a px or two), harder than any other shadow in the scene, whose sun is drawn larger
// to soften them; so it is softened to at least `shadowEdge` either side, as theirs are. On a pane: its front lit as the wall would be where the front's ray to the sun lands
// (the light pass's occluders are far above it), over the wall behind seen through the frost,
// which is in the pane's own shadow except along the edges facing the sun. Its rounded edge (a
// quarter circle `bevel` wide) turns toward and away from the sun: the side facing it catches more
// light and glints where it mirrors the sun to the viewer, the far side falls into shade.
// The panes share one depth (`glass.depth`), so the light they let through spreads alike.
fn glassPanes(uv: vec2f, visibility: f32) -> Paned {
  if (params.paneCount < 0.5) { return Paned(visibility, 0.0, 0.0); }
  let p = vec2f((uv.x - 1.0) * params.aspect, params.viewTop + uv.y * params.viewSpan);
  let shown = smoothstep(params.paneFade.x, params.paneFade.y, p.x);
  let toSource = params.source - vec3f(p, 0.0);
  let slope = toSource.xy / toSource.z;
  let sun = normalize(toSource);
  let aim = vec2f((params.aimX - 1.0) * params.aspect, params.aimY);
  let defocus = smoothstep(0.12, 0.9, length(p - aim));
  // The sun's angular radius as the light pass draws it here.
  let sunAngle = params.softness * 0.14 * (1.0 + params.progressiveSoftness * defocus) / length(toSource);
  let rects = array<vec4f, 4>(params.paneRect0, params.paneRect1, params.paneRect2, params.paneRect3);
  let profiles = array<vec4f, 4>(params.paneProfile0, params.paneProfile1, params.paneProfile2, params.paneProfile3);
  // The pane this point is on, if any, and how far inside its edge.
  var on = -1;
  var coverage = 0.0;
  var inside = 0.0;
  for (var i = 0u; i < 4u; i += 1u) {
    if (f32(i) >= params.paneCount) { break; }
    let distance = roundedBox(p - rects[i].xy, rects[i].zw, profiles[i].x);
    let c = (1.0 - smoothstep(-params.pixel, params.pixel, distance)) * shown;
    if (c > coverage) { coverage = c; on = i32(i); inside = distance; }
  }
  // The wall, unless a pane covers this point whole: what reaches it past the panes and through them.
  var wall = visibility;
  if (coverage < 1.0) {
    var direct = visibility;
    var held = 0.0;
    var spread = params.pixel;
    for (var i = 0u; i < 4u; i += 1u) {
      if (f32(i) >= params.paneCount) { break; }
      let depth = profiles[i].y;
      spread = max(params.shadowSpread * depth, params.pixel);
      let penumbra = max(sunAngle * depth, params.shadowEdge) + params.pixel;
      // The ray from here toward the sun crosses the pane's plane at p + slope * depth.
      let edge = roundedBox(p + slope * depth - rects[i].xy, rects[i].zw, profiles[i].x);
      if (edge > max(spread, penumbra)) { continue; }
      direct *= 1.0 - (1.0 - smoothstep(-penumbra, penumbra, edge)) * shown * profiles[i].w;
      held += (1.0 - smoothstep(-spread, spread, edge)) * shown * profiles[i].w;
    }
    wall = direct;
    if (held > 0.0) {
      wall += params.transmission * blurredVisibility(p, spread, 16u) * held;
    }
  }
  if (on < 0) { return Paned(wall, 0.0, 0.0); }
  let rect = rects[on];
  let profile = profiles[on];
  let local = p - rect.xy;
  let toLanding = slope * profile.y;
  // The pane's front: lit as the wall would be where this point's ray to the sun lands. Light
  // scattered inside the frosted pane softens its pattern a little, over a few px.
  let lands = p - toLanding;
  let front = visibilityAt(lands);
  let softened = mix(front, blurredVisibility(lands, params.scatter, 5u), 0.5);
  // The wall behind, seen through the frost: in the pane's shadow but for a strip along the edges
  // facing the sun, whose rays slip past the pane.
  let frost = max(params.frost, params.pixel);
  let shaded = 1.0 - smoothstep(-frost, frost, roundedBox(local + toLanding, rect.zw, profile.x));
  let behind = blurredVisibility(p, frost, 16u) * mix(1.0, params.transmission, shaded);
  // The rounded edge, a quarter circle: its normal tilts out from the face by `tilt` (the sine of
  // its angle), from flat where the edge begins to square at the rim.
  let bevel = max(profile.z, params.pixel);
  let tilt = clamp(1.0 + inside / bevel, 0.0, 1.0);
  var turned = 1.0;
  var glint = 0.0;
  if (tilt > 0.0) {
    // Outward across the edge: along the corner's radius in a corner, else straight out of the side.
    let q = abs(local) - rect.zw + vec2f(profile.x);
    let corner = q.x > 0.0 && q.y > 0.0;
    let outward = sign(local) * select(select(vec2f(0.0, 1.0), vec2f(1.0, 0.0), q.x > q.y), normalize(q), corner);
    let rise = sqrt(1.0 - tilt * tilt);
    let normal = vec3f(outward * tilt, rise);
    // Lambert on the tilted surface against the flat face's: brighter facing the sun, dark past the
    // terminator facing away.
    turned = max(dot(normal, sun), 0.0) / sun.z;
    // The glint: the sun mirrored to the viewer (straight in front, as the screen is) where the
    // normal halves the angle between them, at glass's Fresnel reflectance, in units of a white
    // face in full sun. The mirrored ray leaves at twice the normal's tilt, toward the normal's
    // side; it misses the sun by that against the sun's own angle from the face, and by the turn
    // between the two sides around the face. The sun is a disk; a Gaussian of the same variance,
    // widened in each direction by how far the mirrored ray sweeps across one pixel (out across
    // the edge, and around a corner), keeps the glint's energy whatever its size.
    let lean = length(sun.xy);
    let sunSide = sun.xy / max(lean, 1e-6);
    let azimuth = atan2(outward.x * sunSide.y - outward.y * sunSide.x, dot(outward, sunSide));
    let missOut = 2.0 * asin(tilt) - acos(clamp(sun.z, -1.0, 1.0));
    let missAround = lean * azimuth;
    let across = 2.0 * params.pixel / (bevel * max(rise, 0.05));
    let curve = select(0.0, params.pixel / max(profile.x + inside, params.pixel), corner);
    let around = 2.0 * tilt * rise * curve;
    let sunSpread = 0.25 * sunAngle * sunAngle;
    let spreadOut = sunSpread + across * across / 12.0;
    let spreadAround = sunSpread + around * around / 12.0;
    let grazing = 1.0 - rise;
    let fresnel = 0.04 + 0.96 * grazing * grazing * grazing * grazing * grazing;
    let mirror = fresnel / sun.z * exp(-0.5 * (missOut * missOut / spreadOut + missAround * missAround / spreadAround))
      / (2.0 * sqrt(spreadOut * spreadAround));
    glint = select(0.0, mirror, inside < 0.0);
  }
  let pane = mix(behind, softened * turned, params.surfaceShare);
  return Paned(mix(wall, pane, coverage), params.glint * glint * front * coverage, coverage * (1.0 - profile.w));
}

@fragment
fn fs_main(@location(0) uv: vec2f, @builtin(position) position: vec4f) -> @location(0) vec4f {
  let n = params.night;
  let surface = srgbToLinear(params.surfaceColor);
  let sunset = srgbToLinear(mix(vec3f(0.70, 0.77, 0.85), vec3f(0.96, 0.59, 0.29), params.direction * params.warmth));
  // The warm pass peaks early in the change, while the surface is still bright enough to carry it.
  let glowWindow = smoothstep(0.0, 0.3, n) * (1.0 - smoothstep(0.3, 0.85, n));
  let lightingSample = textureSampleLevel(lighting, linearSampler, uv, 0.0).rg;
  let paned = glassPanes(uv, lightingSample.r);
  let light = paned.visibility;
  let directEnergy = lightingSample.g * params.intensity * mix(0.72, 0.62, n);
  // Exposure-normalize direct + diffuse fill to preserve the site's surface token.
  // Where the emitter contributes little, fill dominates and shadows disappear.
  let directShare = directEnergy / (1.0 + directEnergy);
  // Warm the incoming light, not the entire receiving surface.
  let sunExposure = light * lightingSample.g;
  let tint = min(1.0, 2.0 * params.warmth * params.intensity * sunExposure * (1.0 - n));
  let daylight = surface * mix(vec3f(1.0), vec3f(1.0, 0.962, 0.865), tint);
  // Add the low sun as light: it can warm and brighten lit patches but never darken a channel.
  let surfaceLuminance = dot(surface, vec3f(0.2126, 0.7152, 0.0722));
  let material = daylight + sunset * surfaceLuminance * glowWindow * sunExposure * params.intensity * 2.0;
  let illumination = 1.0 - directShare * (1.0 - light);
  // Entrance grading is independent of theme interpolation. Dawn stays light;
  // dusk adds a localized warm beam to the already-dark receiving surface.
  let coolGradient = 0.35 + 0.65 * (1.0 - smoothstep(0.0, 1.0, params.viewTop + uv.y * params.viewSpan));
  let dawnSurface = material * mix(vec3f(1.0), vec3f(0.78, 0.87, 1.0), params.entranceDawn * coolGradient);
  let dawnGold = 4.0 * params.entranceDawn * (1.0 - params.entranceDawn);
  let entranceGold = (dawnGold * 0.10 + params.entranceDusk * 0.16)
    * sunExposure * params.intensity;
  let graded = mix(dawnSurface, srgbToLinear(vec3f(0.96, 0.59, 0.29)), entranceGold);
  // A small direct moonlight contribution makes canopy occlusion readable on
  // the dark material. Visibility still comes from the traced light rays.
  // Moonlight's direct light on a white surface, before shadow.
  let moonWhite = 0.0175 * n * n * params.intensity * lightingSample.g;
  let moonlight = vec3f(0.63, 0.76, 1.0) * moonWhite * light;
  // Shade keeps the cooler skylight fill, so lit and shaded areas differ in hue as well as level.
  let shade = directShare * (1.0 - light);
  let skyFill = mix(vec3f(1.0), vec3f(0.89, 0.94, 1.0), clamp(params.warmth * (1.0 - n) * shade * 3.0, 0.0, 1.0));
  // The glint is in units of a white face in full sun: what direct light adds to white, by day
  // its share of the exposure, by night the moonlight's.
  let directWhite = directShare * (1.0 - n) + moonWhite;
  let glint = vec3f(1.0, 0.985, 0.95) * paned.glint * directWhite;
  let color = graded * illumination * skyFill + moonlight + glint;
  let wall = clamp(linearToSrgb(color), vec3f(0.0), vec3f(1.0));
  if (params.overlay < 0.5) {
    return vec4f(wall, 1.0);
  }
  // Each overlay level spans two wall levels; dither the 8-bit output so gradients don't band.
  let dither = (ditherNoise(position.xy) - 0.5) / 255.0;
  // A pane not lit yet shows the plain surface: the backdrop, which encodes as no change.
  let shown = mix(wall, params.backdrop, paned.unlit);
  return vec4f(encodeHardLight(shown, params.backdrop) + dither, 1.0);
}
