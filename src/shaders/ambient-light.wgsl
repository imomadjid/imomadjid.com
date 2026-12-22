struct Params {
  time: f32,
  night: f32,
  aspect: f32,
  angle: f32,
  softness: f32,
  progressiveSoftness: f32,
  opening: f32,
  spacing: f32,
  railWidth: f32,
  blindDepth: f32,
  movement: f32,
  density: f32,
  casterDepth: f32,
  foliageScale: f32,
  pointerX: f32,
  pointerY: f32,
  nearSway: f32,
  farSway: f32,
  rustle: f32,
  rustleSpread: f32,
  rustlePhase: f32,
  aimX: f32,
  aimY: f32,
  beamWidth: f32,
  railX: f32,
  wandX: f32,
  wandY: f32,
  wandAngle: f32,
  wandDepth: f32,
  wandHang: f32,
  wandTipStart: f32,
  wandTipWidth: f32,
  wandTipCorner: f32,
  wandTaperStart: f32,
  wandRodStart: f32,
  wandHoleY: f32,
  wandHoleWidth: f32,
  wandHoleHeight: f32,
  wandLength: f32,
  wandRadius: f32,
  // How much of the wand shows, as it fades in on entering.
  wandOpacity: f32,
  phoneTiltX: f32,
  phoneTiltY: f32,
  phoneTiltZ: f32,
  // The canvas's top and height in frame heights; it overscans the frame on touch screens.
  viewTop: f32,
  viewSpan: f32,
}
@group(0) @binding(0) var<uniform> params: Params;
@group(0) @binding(1) var foliage: texture_2d<f32>;
@group(0) @binding(2) var linearSampler: sampler;

// World units are relative to the visible wall height. The receiver is z = 0.
// A finite disk emitter illuminates a tilted blind assembly and two alpha-masked
// foliage planes. Each sample follows one segment through all three occluders.
fn planeHit(origin: vec3f, ray: vec3f, point: vec3f, normal: vec3f) -> vec3f {
  let t = dot(point - origin, normal) / dot(ray, normal);
  return origin + ray * t;
}

// Rodrigues rotation by a rotation vector (axis times angle). Mirrors rotate in device-tilt.ts,
// including its cutoff for no turn.
fn turn(v: vec3f, rotation: vec3f) -> vec3f {
  let angle = length(rotation);
  if (angle < 1e-6) {
    return v;
  }
  let k = rotation / angle;
  return v * cos(angle) + cross(k, v) * sin(angle) + k * dot(k, v) * (1.0 - cos(angle));
}

// Gust strength rises and falls on slow, incommensurate cycles with short lulls between gusts,
// and arrives at different parts of the canopy at different times.
fn gust(p: vec2f, t: f32) -> f32 {
  let swell = 0.6 * sin(t * 0.31 - p.x * 0.8) + 0.4 * sin(t * 0.53 + 1.7 - p.y * 0.6);
  return 0.3 + 0.7 * smoothstep(-0.4, 0.7, swell);
}

fn wind(p: vec2f, t: f32) -> vec2f {
  let strength = gust(p, t);
  // Delay the main sway along the wind direction so branches do not move as one sheet.
  let travel = p.x * 1.3 + p.y * 0.4;
  let flutter = 0.5 + 0.5 * strength;
  return vec2f(
    strength * sin(p.y * 2.3 - travel + t * 1.05) + 0.22 * flutter * sin(p.x * 9.1 - t * 2.4),
    0.5 * strength * cos(p.x * 2.7 - travel + t * 0.83) + 0.15 * flutter * sin(p.y * 8.3 + t * 2.1)
  );
}

// A branch swung clockwise by `angle` about its attachment, as a texture lookup: the inverse
// turn. Turning keeps leaf shapes, unlike an offset that fades across the canopy.
fn swing(angle: f32) -> mat2x2f {
  let c = cos(angle);
  let s = sin(angle);
  return mat2x2f(c, -s, s, c);
}

// How much of a leaf's shadow its turning lets through, 0 to 1, in patches of a few leaves.
// Three waves at uneven angles and rates, so the patches never line up into a lattice.
fn flicker(p: vec2f, phase: f32) -> f32 {
  let waves = sin(dot(p, vec2f(31.0, 17.0)) + phase)
    + sin(dot(p, vec2f(-13.0, 29.0)) - phase * 0.83 + 2.1)
    + sin(dot(p, vec2f(23.0, -27.0)) + phase * 1.21 + 4.2);
  return smoothstep(0.5, 2.5, waves);
}

fn leafCoverage(uv: vec2f, lod: f32) -> f32 {
  let inside = all(uv >= vec2f(0.0)) && all(uv <= vec2f(1.0));
  return textureSampleLevel(foliage, linearSampler, uv, lod).r * select(0.0, 1.0, inside);
}

// Whether a disc of texture coordinates can touch the canopy's texture, which covers 0 to 1. Its
// bounding square stands in for the disc.
fn reachesCanopy(center: vec2f, radius: f32) -> bool {
  return all(center + radius >= vec2f(0.0)) && all(center - radius <= vec2f(1.0));
}

@fragment
fn fs_main(@location(0) canvasUv: vec2f) -> @location(0) vec4f {
  let uv = vec2f(canvasUv.x, params.viewTop + canvasUv.y * params.viewSpan);
  let wall = vec3f((uv.x - 1.0) * params.aspect, uv.y, 0.0);
  let lightAngle = (params.angle + params.night * 42.0) * 0.0174533;
  // Phone tilt turns the room, but not the sun outside: turn the light about the wall's middle.
  let pivot = vec3f(-0.5 * params.aspect, 0.5, 0.0);
  let source = pivot + turn(vec3f(2.6, tan(lightAngle) * 5.0, 5.0) - pivot,
    vec3f(params.phoneTiltX, params.phoneTiltY, params.phoneTiltZ));
  let aim = vec3f((params.aimX - 1.0) * params.aspect, params.aimY, 0.0);
  // Art-directed receiver-dependent emitter size: preserve a clear focal area,
  // then broaden the actual shadow-ray footprint progressively away from it.
  let focusDistance = length(wall.xy - aim.xy);
  let defocus = smoothstep(0.12, 0.9, focusDistance);
  let sourceRadius = params.softness * 0.14 * (1.0 + params.progressiveSoftness * defocus);
  // Keep the canopy legible: only a quarter of the artistic defocus applies
  // to foliage. Its central light direction and depth projection stay shared.
  let foliageRadius = params.softness * mix(0.14, 0.055, params.night)
    * (1.0 + params.progressiveSoftness * defocus * 0.25);
  let beamAxis = normalize(aim - source);
  let beamRight = normalize(cross(beamAxis, vec3f(0.0, 1.0, 0.0)));
  let beamUp = cross(beamRight, beamAxis);
  // An elongated angular emission lobe, shared by all emitter samples.
  // Scale its angular width to frame the wall across viewport sizes.
  let beamSpread = vec2f(params.aspect * params.beamWidth, 1.5) / length(aim - source);
  let referenceRay = source - vec3f(0.0, 0.45, 0.0);
  let referenceEnergy = normalize(referenceRay).z / dot(referenceRay, referenceRay);
  let blindOrigin = vec3f(0.0, 0.0, params.blindDepth);
  let blindNormal = normalize(vec3f(0.342, 0.0, 0.94));
  let blindAxis = normalize(vec3f(0.94, 0.0, -0.342));
  // Enlarge both canopy planes around their attached branch, not their top-left
  // texture corner. Their depth stays fixed, preserving light-driven parallax.
  let canopyScale = 2.0 * params.foliageScale;
  let branchAnchor = vec2f(1.0, 0.95);
  let nearOffset = branchAnchor * 0.932 * (1.0 - canopyScale);
  let farOffset = branchAnchor * 0.85 * (1.0 - canopyScale);
  let nearOrigin = vec3f(vec2f(-0.352, -0.625) + nearOffset, 0.85 + params.casterDepth * 0.5);
  // A lower, farther branch catches moonlight. Keep it fixed in world space
  // so its shadow enters and leaves the wall naturally as the source moves.
  let farOrigin = vec3f(vec2f(0.210, 0.22) + farOffset, 1.55 + params.casterDepth * 0.65);
  let nearSize = 0.932 * canopyScale;
  let farSize = 0.85 * canopyScale;
  let nearLod = clamp(log2(max(1.0, nearOrigin.z / source.z * foliageRadius / nearSize * 1024.0 / sqrt(32.0))), 0.0, 4.0);
  let farLod = clamp(log2(max(1.0, farOrigin.z / source.z * foliageRadius / farSize * 1024.0 / sqrt(32.0))), 0.0, 4.0);
  let planeNormal = vec3f(0.0, 0.0, 1.0);
  let centerRay = source - wall;
  let nearCenter = (planeHit(wall, centerRay, nearOrigin, planeNormal).xy - nearOrigin.xy) / nearSize;
  let farCenter = (planeHit(wall, centerRay, farOrigin, planeNormal).xy - farOrigin.xy) / farSize;
  // Measure anchor falloff before texture scaling. Enlarging the canopy must
  // not expand its pinned region across the visible branches.
  let nearAnchor = smoothstep(0.0, 0.8, length(nearCenter - branchAnchor) * canopyScale);
  let farAnchor = smoothstep(0.0, 0.8, length(farCenter - branchAnchor) * canopyScale);
  // Larger branches get a modest increase in wind travel.
  let windScale = sqrt(canopyScale);
  let nearWind = wind(nearCenter, params.time) * (0.032 * params.movement) / windScale * nearAnchor;
  let farWind = wind(farCenter + vec2f(0.7, 1.3), params.time * 0.79) * (0.021 * params.movement) / windScale * farAnchor;
  // Pointer gusts: where the last stroke was, on each canopy. A branch swings most where it
  // was pushed and still turns as a whole, so leaf shadows keep their shapes.
  let pointerWall = vec3f((params.pointerX - 1.0) * params.aspect, params.pointerY, 0.0);
  let nearPointer = (planeHit(pointerWall, source - pointerWall, nearOrigin, planeNormal).xy - nearOrigin.xy) / nearSize;
  let farPointer = (planeHit(pointerWall, source - pointerWall, farOrigin, planeNormal).xy - farOrigin.xy) / farSize;
  let nearPushed = exp(-dot(nearCenter - nearPointer, nearCenter - nearPointer) * 2.0);
  let farPushed = exp(-dot(farCenter - farPointer, farCenter - farPointer) * 2.0);
  let nearSwing = swing(params.nearSway * mix(0.55, 1.0, nearPushed));
  let farSwing = swing(params.farSway * mix(0.55, 1.0, farPushed));
  // Leaves near the stroke turn in the moving air, in a patch that spreads as it fades.
  let rustleFalloff = -0.5 / (params.rustleSpread * params.rustleSpread);
  let nearFlicker = params.rustle * 0.45 * flicker(nearSwing * (nearCenter - branchAnchor), params.rustlePhase)
    * exp(dot(nearCenter - nearPointer, nearCenter - nearPointer) * rustleFalloff);
  let farFlicker = params.rustle * 0.45 * flicker(farSwing * (farCenter - branchAnchor), params.rustlePhase + 1.3)
    * exp(dot(farCenter - farPointer, farCenter - farPointer) * rustleFalloff);
  let centerBlind = planeHit(wall, centerRay, blindOrigin, blindNormal);
  let pixelWidth = max(fwidth(centerBlind.y), 0.0005);
  let railPixelWidth = max(fwidth(dot(centerBlind - blindOrigin, blindAxis)), 0.0005);
  // One vertical support on the same tilted plane as the slats, placed so its shadow falls at
  // railX. The rail runs parallel to the wall's y axis, so light height cannot move its shadow.
  let railWall = vec3f((params.railX - 1.0) * params.aspect, 0.0, 0.0);
  let railHit = planeHit(railWall, source - railWall, blindOrigin, blindNormal);
  let railPosition = dot(railHit - blindOrigin, blindAxis);
  let opening = mix(params.opening, params.opening * 0.5, params.night);
  // The tilt wand hangs from its hook on a plane parallel to the wall. Its clear acrylic rod
  // and flat tip pass some light and focus a bright line down the middle of their shadow. The
  // tip has rounded top corners, a hole the hook passes through, and a short taper into the rod.
  // The hook's wire above it is opaque and stays upright as the wand swings.
  let wandOrigin = vec3f((params.wandX - 1.0) * params.aspect, params.wandY, params.wandDepth);
  let wandDown = vec2f(sin(params.wandAngle), cos(params.wandAngle));
  let wandAcross = vec2f(wandDown.y, -wandDown.x);
  let wandCenter = planeHit(wall, centerRay, wandOrigin, planeNormal).xy;
  let wandPixel = max(fwidth(wandCenter.x), 0.0005);
  // What each caster can shade, so the loop skips the ones that cannot touch this pixel. The
  // bounds are exact, not estimates: every emitter sample shares the sun's depth and these casters
  // lie parallel to the wall, so a sample at disk * r meets the plane at depth z exactly
  // disk * r * z / source.z from the centre ray's hit, and swinging a branch keeps lengths. Each
  // radius is padded by 0.001 for rounding. ambient-light.test.ts replaces the three booleans.
  let nearReach = foliageRadius * (nearOrigin.z / source.z) / nearSize + 0.001;
  let farReach = foliageRadius * (farOrigin.z / source.z) / farSize + 0.001;
  let nearReaches = reachesCanopy(branchAnchor + nearSwing * (nearCenter - branchAnchor) + nearWind, nearReach);
  let farReaches = reachesCanopy(branchAnchor + farSwing * (farCenter - branchAnchor) + farWind, farReach);
  // The wand shades within its body, at its widest, or within the hook's wire, which has no upper end.
  let wandReach = sourceRadius * (wandOrigin.z / source.z) + wandPixel + 0.001;
  let wandOffset = wandCenter - wandOrigin.xy;
  let wandAlong = dot(wandOffset, wandDown);
  let wireOffset = wandOffset - wandDown * params.wandHang;
  let wandReaches = params.wandRadius > 0.0 && params.wandOpacity > 0.0
    && ((abs(dot(wandOffset, wandAcross)) <= max(params.wandTipWidth, params.wandRadius) + wandReach
        && wandAlong >= params.wandTipStart - wandReach && wandAlong <= params.wandLength + wandReach)
      || (abs(wireOffset.x) <= params.wandRadius * 0.2 + wandReach && wireOffset.y <= wandReach));
  var visibleEnergy = 0.0;
  var incidentEnergy = 0.0;
  // Stable disk quadrature: no random grain, temporal noise, or screen-space blur.
  for (var i = 0u; i < 32u; i += 1u) {
    let fi = f32(i);
    let theta = fi * 2.399963;
    let disk = vec2f(cos(theta), sin(theta)) * sqrt((fi + 0.5) / 32.0);
    let emitter = source + vec3f(disk * sourceRadius, 0.0);
    let ray = emitter - wall;
    let blindHit = planeHit(wall, ray, blindOrigin, blindNormal);
    let localBlind = blindHit - blindOrigin;
    let withinBlinds = abs(dot(localBlind, blindAxis)) < 2.5 && abs(localBlind.y - 0.5) < 2.0;
    let stripeDistance = abs(fract(localBlind.y / params.spacing) - 0.5) * params.spacing;
    let gap = opening * params.spacing * 0.5;
    let throughGap = 1.0 - smoothstep(gap - pixelWidth, gap + pixelWidth, stripeDistance);
    let railDistance = abs(dot(localBlind, blindAxis) - railPosition);
    let railCoverage = (1.0 - smoothstep(params.railWidth * 0.5 - railPixelWidth,
      params.railWidth * 0.5 + railPixelWidth, railDistance))
      * select(0.0, 1.0, params.railWidth > 0.0);
    let blindTransmission = select(1.0, throughGap * (1.0 - railCoverage), withinBlinds);
    var wandTransmission = 1.0;
    if (wandReaches) {
      let wandLocal = planeHit(wall, ray, wandOrigin, planeNormal).xy - wandOrigin.xy;
      let along = dot(wandLocal, wandDown);
      let across = abs(dot(wandLocal, wandAcross));
      let wandPresent = select(0.0, params.wandOpacity, params.wandRadius > 0.0);
      let wandWidth = mix(params.wandTipWidth, params.wandRadius,
        smoothstep(params.wandTaperStart, params.wandRodStart, along));
      // A box with rounded top corners, from the top of the tip to the end of the rod.
      let corner = min(params.wandTipCorner, wandWidth);
      let cornerOffset = vec2f(across - (wandWidth - corner), params.wandTipStart + corner - along);
      let bodyDistance = max(length(max(cornerOffset, vec2f(0.0)))
        + min(max(cornerOffset.x, cornerOffset.y), 0.0) - corner, along - params.wandLength);
      // The hole is an ellipse that closes to a slit as the flat tip turns edge-on.
      let holeSize = max(vec2f(params.wandHoleWidth, params.wandHoleHeight), vec2f(0.00001));
      let holeDistance = (length(vec2f(across, along - params.wandHoleY) / holeSize) - 1.0)
        * min(holeSize.x, holeSize.y);
      let bodyCoverage = (1.0 - smoothstep(-wandPixel, wandPixel, max(bodyDistance, -holeDistance)))
        * wandPresent;
      let wire = wandLocal - wandDown * params.wandHang;
      let wireWidth = params.wandRadius * 0.2;
      let wireCoverage = (1.0 - smoothstep(wireWidth - wandPixel, wireWidth + wandPixel, abs(wire.x)))
        * select(0.0, 1.0, wire.y < 0.0) * wandPresent;
      let acrylicOpacity = mix(0.18, 0.78, smoothstep(0.1, 0.85, across / max(wandWidth, 0.0001)));
      wandTransmission = (1.0 - bodyCoverage * acrylicOpacity) * (1.0 - wireCoverage);
    }
    let foliageRay = source + vec3f(disk * foliageRadius, 0.0) - wall;
    var nearTransmission = 1.0;
    if (nearReaches) {
      let nearUv = branchAnchor + nearSwing * ((planeHit(wall, foliageRay, nearOrigin, planeNormal).xy
        - nearOrigin.xy) / nearSize - branchAnchor) + nearWind;
      nearTransmission = 1.0 - min(1.0, leafCoverage(nearUv, nearLod) * params.density * 1.12 * (1.0 - nearFlicker));
    }
    var farTransmission = 1.0;
    if (farReaches) {
      let farUv = branchAnchor + farSwing * ((planeHit(wall, foliageRay, farOrigin, planeNormal).xy
        - farOrigin.xy) / farSize - branchAnchor) + farWind;
      farTransmission = 1.0 - min(1.0, leafCoverage(farUv, farLod) * params.density * mix(0.75, 1.5, params.night)
        * (1.0 - farFlicker));
    }
    let transmission = blindTransmission * wandTransmission * nearTransmission * farTransmission;
    // Lambert cosine and inverse-square falloff weight the finite emitter.
    let distanceSquared = dot(ray, ray);
    let outgoing = -normalize(ray);
    let angularPosition = vec2f(dot(outgoing, beamRight), dot(outgoing, beamUp))
      / max(dot(outgoing, beamAxis), 0.001);
    let beamPosition = angularPosition / beamSpread;
    let emission = exp(-0.5 * dot(beamPosition, beamPosition));
    let weight = normalize(ray).z / distanceSquared * emission;
    incidentEnergy += weight;
    visibleEnergy += weight * transmission;
  }
  // Preserve irradiance separately: normalizing visibility alone cancels the beam.
  let visibility = visibleEnergy / max(incidentEnergy, 0.000001);
  // Keep cursor-directed light restrained on the left without removing the
  // simulated distance falloff or changing the right-side exposure.
  let sideExposure = mix(0.3, 1.0, smoothstep(0.0, 1.0, uv.x));
  let irradiance = incidentEnergy / (32.0 * referenceEnergy) * sideExposure;
  return vec4f(visibility, irradiance, 0.0, 1.0);
}
