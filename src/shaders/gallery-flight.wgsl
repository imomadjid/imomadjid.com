// A photo flying between its tile and the full-screen view (src/lib/gallery-flight.ts), drawn as a
// mesh of GRID x GRID points that each move on their own spring and set off on their own beat, so
// its edges bend on the way. The vertices come from the points alone: no vertex buffer.
import { roundedBox } from "./rings.wgsl";

// Points along each side of the mesh; gallery-flight.ts's FLIGHT_GRID matches it.
const GRID = 17u;
const SEGMENTS = GRID - 1u;

struct FlightParams {
  // Viewport size in CSS pixels, and device pixels per CSS pixel.
  size: vec2f,
  dpr: f32,
  radius: f32,
  // Each point, row by row from the top left: its position in CSS pixels, then its texture
  // coordinate.
  points: array<vec4f, 289>,
}
@group(0) @binding(0) var<uniform> params: FlightParams;
@group(0) @binding(1) var photo: texture_2d<f32>;
@group(0) @binding(2) var photoSampler: sampler;

struct Vertex {
  @builtin(position) position: vec4f,
  // Where the vertex lies on the photo's plane, 0 to 1 across and down.
  @location(0) plane: vec2f,
  @location(1) texel: vec2f,
}

@vertex
fn vs_main(@builtin(vertex_index) index: u32) -> Vertex {
  // Two triangles per cell: its top left, top right and bottom left, then bottom left, top right
  // and bottom right.
  var corners = array<vec2u, 6>(
    vec2u(0u, 0u), vec2u(1u, 0u), vec2u(0u, 1u),
    vec2u(0u, 1u), vec2u(1u, 0u), vec2u(1u, 1u),
  );
  let cell = index / 6u;
  let at = vec2u(cell % SEGMENTS, cell / SEGMENTS) + corners[index % 6u];
  let point = params.points[at.y * GRID + at.x];
  let clip = point.xy / params.size * 2.0 - 1.0;
  var out: Vertex;
  out.position = vec4f(clip.x, -clip.y, 0.0, 1.0);
  out.plane = vec2f(at) / f32(SEGMENTS);
  out.texel = point.zw;
  return out;
}

@fragment
fn fs_main(in: Vertex) -> @location(0) vec4f {
  // Sampled with derivatives, so a photo shrinking into its tile reads the mip chain and doesn't
  // shimmer.
  let color = textureSample(photo, photoSampler, clamp(in.texel, vec2f(0.0), vec2f(1.0))).rgb;
  // The plane's size around this pixel in CSS pixels, from how fast the plane runs across the
  // screen here, so the rounded corners keep their size however the mesh bends.
  let perPixel = vec2f(
    length(vec2f(dpdx(in.plane.x), dpdy(in.plane.x))),
    length(vec2f(dpdx(in.plane.y), dpdy(in.plane.y))),
  );
  let size = 1.0 / max(perPixel * params.dpr, vec2f(1e-6));
  let local = (in.plane - 0.5) * size;
  let edge = roundedBox(local, size * 0.5, min(params.radius, 0.5 * min(size.x, size.y)));
  // Only pixels whose centres the mesh covers are drawn, so the edge's ramp runs inward from 0.5.
  let coverage = clamp(0.5 - edge * params.dpr, 0.0, 1.0);
  return vec4f(color * coverage, coverage);
}
