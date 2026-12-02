// The See more tile's photos flying between its cells and the overlay's masonry
// (src/lib/gallery-flight.ts), each drawn as a mesh of GRID x GRID points that move on their own
// springs and set off on their own beats, led across all the cells, so the grid bends on the way
// as one sheet would. One instance per cell, in order, so later cells draw over earlier ones
// where they cross mid-flight.
import { roundedBox } from "./rings.wgsl";

// Points along each side of a cell's mesh; gallery-flight.ts's CELL_GRID matches it.
const GRID = 9u;
const SEGMENTS = GRID - 1u;
const POINTS = GRID * GRID;

struct CellsFlightParams {
  // Viewport size in CSS pixels, and device pixels per CSS pixel.
  size: vec2f,
  dpr: f32,
  // How many cells to draw, at most 16.
  count: f32,
  // The See more tile's box and corner radius, in CSS pixels. Each cell is clipped to it grown by
  // its own margin (styles' z): no cell is ever cut while it flies, and one home is cut by the
  // tile's own edge, as the tile cuts its grid.
  clipRadius: f32,
  clip: vec4f,
  // A close that lands in the whole grid and zooms on into the tile (flyCells' `settle`): the
  // point the zoom is about, how far it has magnified the grid it landed in, and how far it
  // magnifies it at rest (0 without one). Then each pixel is clipped where its place in that grid
  // (`places`) shows, zoomed, so nothing is cut for where it flies, only for what the tile's edge
  // will hide once it is home. A zoom past its rest grows the box with it, so a bounce swells the
  // tile as it shows at rest rather than zooming in further within it.
  zoom: vec4f,
  // Cell i's place in the grid the close lands in: its box's origin, then its size, in CSS pixels.
  places: array<vec4f, 16>,
  // Cell i's points, row by row from the top left, at POINTS * i: each one's position in CSS
  // pixels, then its texture coordinate. A layer holds its whole photo squeezed square, so these
  // are the photo's own coordinates.
  points: array<vec4f, 1296>,
  // Cell i's corner radius in CSS pixels, how far it has turned into the photo it becomes, and
  // its clip's margin: how far its farthest point still is from its place, in CSS pixels.
  styles: array<vec4f, 16>,
  // Cell i's layer, the layer of the photo it becomes, and that photo's aspect.
  layers: array<vec4f, 16>,
}
@group(0) @binding(0) var<uniform> params: CellsFlightParams;
@group(0) @binding(1) var photos: texture_2d_array<f32>;
@group(0) @binding(2) var photoSampler: sampler;

struct Vertex {
  @builtin(position) position: vec4f,
  // Where the vertex lies on its cell's plane, 0 to 1 across and down.
  @location(0) plane: vec2f,
  @location(1) texel: vec2f,
  @location(2) @interpolate(flat) cell: u32,
}

@vertex
fn vs_main(@builtin(vertex_index) index: u32, @builtin(instance_index) cell: u32) -> Vertex {
  var out: Vertex;
  out.cell = cell;
  // Cells past the count collapse to a point off screen.
  if (f32(cell) >= params.count) {
    out.position = vec4f(-2.0, -2.0, 0.0, 1.0);
    return out;
  }
  // Two triangles per square of the mesh: its top left, top right and bottom left, then bottom
  // left, top right and bottom right.
  var corners = array<vec2u, 6>(
    vec2u(0u, 0u), vec2u(1u, 0u), vec2u(0u, 1u),
    vec2u(0u, 1u), vec2u(1u, 0u), vec2u(1u, 1u),
  );
  let square = index / 6u;
  let at = vec2u(square % SEGMENTS, square / SEGMENTS) + corners[index % 6u];
  let point = params.points[cell * POINTS + at.y * GRID + at.x];
  let clip = point.xy / params.size * 2.0 - 1.0;
  out.position = vec4f(clip.x, -clip.y, 0.0, 1.0);
  out.plane = vec2f(at) / f32(SEGMENTS);
  out.texel = point.zw;
  return out;
}

// The part of a photo of `imageAspect`, in 0 to 1 coordinates, that object-fit: cover shows in a
// box of `boxAspect`: its origin, then its size.
fn coverCrop(imageAspect: f32, boxAspect: f32) -> vec4f {
  if (imageAspect > boxAspect) {
    let width = boxAspect / imageAspect;
    return vec4f((1.0 - width) * 0.5, 0.0, width, 1.0);
  }
  let height = imageAspect / boxAspect;
  return vec4f(0.0, (1.0 - height) * 0.5, 1.0, height);
}

@fragment
fn fs_main(in: Vertex) -> @location(0) vec4f {
  let style = params.styles[in.cell];
  let layers = params.layers[in.cell];
  // The cell's size around this pixel in CSS pixels, from how fast its plane runs across the
  // screen here, so its rounded corners keep their size however the mesh bends.
  let perPixel = vec2f(
    length(vec2f(dpdx(in.plane.x), dpdy(in.plane.x))),
    length(vec2f(dpdx(in.plane.y), dpdy(in.plane.y))),
  );
  let size = 1.0 / max(perPixel * params.dpr, vec2f(1e-6));
  // Sampled with derivatives, so a photo shrinking into its cell reads the mip chain. Both photos
  // are read here, before anything branches, as derivatives need.
  var rgb = textureSample(
    photos,
    photoSampler,
    clamp(in.texel, vec2f(0.0), vec2f(1.0)),
    u32(layers.x),
  ).rgb;
  // Crossfades into the photo it becomes, cropped to the cell's shape now as object-fit: cover
  // would crop it, over the middle of the flight, so the double exposure is brief.
  let crop = coverCrop(layers.z, size.x / max(size.y, 1e-4));
  let turned = textureSample(photos, photoSampler, crop.xy + in.plane * crop.zw, u32(layers.y)).rgb;
  let turning = select(0.0, smoothstep(0.2, 0.8, style.y), layers.y != layers.x);
  rgb = mix(rgb, turned, turning);

  // Only pixels whose centres the mesh covers are drawn, so the edge's ramp runs inward from 0.5.
  let radius = min(style.x, 0.5 * min(size.x, size.y));
  let edge = roundedBox((in.plane - 0.5) * size, size * 0.5, radius);
  let coverage = clamp(0.5 - edge * params.dpr, 0.0, 1.0);

  // Zooming into the tile, this pixel's place in the landed grid, zoomed; else the pixel itself,
  // against the box grown by the cell's margin.
  let zooming = params.zoom.w > 0.0;
  let place = params.places[in.cell];
  let zoomed = params.zoom.xy + (place.xy + in.plane * place.zw - params.zoom.xy) * params.zoom.z;
  let p = select(in.position.xy / params.dpr, zoomed, zooming);
  let margin = select(style.z, 0.0, zooming);
  // How far a bounce has zoomed past the rest, which the box grows by about its middle (the
  // zoom's): measuring against the box shrunk by as much grows it, rounded corners and all.
  let swell = select(1.0, max(1.0, params.zoom.z / params.zoom.w), zooming);
  let clipHalf = params.clip.zw * 0.5 + margin;
  let clipEdge = swell * roundedBox(
    (p - params.clip.xy - params.clip.zw * 0.5) / swell,
    clipHalf,
    min(params.clipRadius + margin, min(clipHalf.x, clipHalf.y)),
  );
  let clipCover = clamp(0.5 - clipEdge * params.dpr, 0.0, 1.0);
  let cover = coverage * clipCover;
  return vec4f(rgb * cover, cover);
}
