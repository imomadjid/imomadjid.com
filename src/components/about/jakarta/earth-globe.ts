import indonesiaMap from '#/assets/about/jakarta/vector-indonesia.webp'
import jakartaMap from '#/assets/about/jakarta/vector-jakarta.webp'
import westJavaMap from '#/assets/about/jakarta/vector-west-java.webp'
import worldSmallMap from '#/assets/about/jakarta/vector-world-small.webp'
import worldMap from '#/assets/about/jakarta/vector-world.webp'
import { jakartaPlace } from '#/lib/about/jakarta'

// The Earth as one sphere drawn in a fragment shader, as a vector map in Apple Maps' palette:
// a flat sea, land tinted by what grows on it (forest, open land, desert, ice, built-up), thin
// borders and, closer in, the main roads. The whole world is one texture, and the closer
// views of Indonesia, western Java and Jakarta's bay are laid into it where they belong, so one
// camera can pull in from the whole globe to the city without ever changing picture.
//
// The textures hold data, not colours (src/assets/about/jakarta/NOTICE.txt): red is land
// (antialiased), green the distance to the nearest border or road in texels (over 8), blue the
// land cover (0 built-up or ice, 0.25 bare, 0.5 open land, 1 forest). The shader colours them in
// the page's theme, and draws the lines from their distance at a constant width on screen, so a
// road stays a hairline however far the camera has pulled in.

const radians = (degrees: number) => (degrees * Math.PI) / 180
/** Web Mercator's y for a latitude, in the units the shader measures the closer views in. */
const mercator = (lat: number) => Math.log(Math.tan(Math.PI / 4 + radians(lat) / 2))
/** The unit vector of a place: x through 0 E on the equator, z through the north pole. */
const direction = (lon: number, lat: number): [number, number, number] => [
  Math.cos(radians(lat)) * Math.cos(radians(lon)),
  Math.cos(radians(lat)) * Math.sin(radians(lon)),
  Math.sin(radians(lat)),
]
const smoothstep = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

/** The textures, content-hashed into /assets/ (src/assets/about/jakarta/). */
const files = {
  world: worldMap,
  worldSmall: worldSmallMap,
  insets: [indonesiaMap, westJavaMap, jakartaMap],
}

/** The closer views' edges in degrees, widest first, as their maps were drawn (see NOTICE.txt). */
const insetBounds = [
  { west: 89, south: -13.912, east: 147, north: 9.11062 },
  { west: 103.8456, south: -8.19292, east: 109.8456, north: -4.21717 },
  { west: 106.5156, south: -6.38374, east: 107.1756, north: -5.94628 },
]

/** The closer views, widest first, in the shader's units, and how wide each is. */
const insets = insetBounds.map((bounds) => ({
  bounds: [
    radians(bounds.west),
    radians(bounds.east),
    mercator(bounds.north),
    mercator(bounds.south),
  ],
  span: radians(bounds.east - bounds.west),
}))
/** How much of the window a view must fill before it shows: [none below, all above]. */
const insetFades: [number, number][] = [
  [0.5, 0.9],
  [0.3, 0.6],
  [0.3, 0.6],
]

type Rgb = [number, number, number]
const hex = (value: string): Rgb => [
  Number.parseInt(value.slice(1, 3), 16) / 255,
  Number.parseInt(value.slice(3, 5), 16) / 255,
  Number.parseInt(value.slice(5, 7), 16) / 255,
]

/**
 * Apple Maps' palette, sampled from maps.apple.com's standard map in December 2026 (sea, open
 * land, forest, desert and ice from the world and Java views, built-up ground and roads from
 * Jakarta's bay), in both its light and dark appearances.
 */
const palettes = {
  light: {
    sea: hex('#8dd7f6'),
    ice: hex('#f4f4f2'),
    urban: hex('#eeecef'),
    desert: hex('#f3eacd'),
    open: hex('#e3edc6'),
    forest: hex('#c0df9f'),
    border: hex('#a9a293'),
    road: hex('#a3abc3'),
    air: hex('#ffffff'),
  },
  dark: {
    sea: hex('#213782'),
    ice: hex('#55779c'),
    urban: hex('#313e54'),
    desert: hex('#6f7360'),
    open: hex('#356f5f'),
    forest: hex('#0d6b62'),
    border: hex('#9fb0c8'),
    road: hex('#a3b1d8'),
    air: hex('#5d86ff'),
  },
}
type EarthTheme = keyof typeof palettes
const colourNames = [
  'sea',
  'ice',
  'urban',
  'desert',
  'open',
  'forest',
  'border',
  'road',
  'air',
] as const satisfies readonly (keyof typeof palettes.light)[]

const vertex = `#version 300 es
in vec2 corner;
void main() {
  gl_Position = vec4(corner, 0.0, 1.0);
}`

// `place` finds a point in a closer view and how much of that view to show there (it fades out
// over its edge, `soft` of its width and height). The world's texture wraps at 180 E, where its
// mip level would jump: the derivatives come from whichever of two unwrappings is continuous.
const fragment = `#version 300 es
precision highp float;
uniform vec2 size;
uniform float radius;
uniform float window;
uniform float ratio;
uniform mat3 basis;
uniform vec3 pinAt;
uniform float pin;
uniform sampler2D world, view1, view2, view3;
uniform vec4 bounds1, bounds2, bounds3;
uniform vec3 show;
uniform vec3 sea, ice, urban, desert, open, forest, border, road, air;
uniform float dark;
out vec4 colour;
const float PI = 3.141592653589793;
const float LINE_RANGE = 8.0;

vec3 place(vec4 bounds, float soft, float lon, float y) {
  vec2 uv = vec2((lon - bounds.x) / (bounds.y - bounds.x), (bounds.z - y) / (bounds.z - bounds.w));
  vec2 edge = smoothstep(0.0, soft, uv) * smoothstep(0.0, soft, 1.0 - uv);
  return vec3(uv, edge.x * edge.y);
}

// Land cover into colour: 0 is built-up ground (or ice), 0.25 bare, 0.5 open land, 1 forest.
vec3 cover(float c, vec3 zero, vec3 bare) {
  if (c < 0.25) return mix(zero, bare, c / 0.25);
  if (c < 0.5) return mix(bare, open, (c - 0.25) / 0.25);
  return mix(open, forest, (c - 0.5) / 0.5);
}

// One level's map at a point: its texel, how many texels a screen pixel spans there, whether
// its lines are roads, and whether its bare ground is a desert (else built-up).
vec3 shade(vec3 t, float spread, float roads, float wild) {
  vec3 zero = wild > 0.5 ? ice : urban;
  vec3 bare = wild > 0.5 ? desert : mix(urban, open, 0.5);
  vec3 ground = mix(sea, cover(t.b, zero, bare), t.r);
  // A line a constant width on screen, from its distance in texels; once a pixel spans several
  // texels the field is averaged away, and the lines fade out as the map's do when zoomed out.
  float width = (roads > 0.5 ? 1.0 : 0.75) * ratio;
  float away = t.g * LINE_RANGE / max(spread, 1e-4);
  float line = clamp(width * 0.5 + 0.5 - away, 0.0, 1.0) * (1.0 - smoothstep(1.6, 4.0, spread));
  line *= roads > 0.5 ? 0.95 : (dark > 0.5 ? 0.45 : 0.6);
  return mix(ground, roads > 0.5 ? road : border, line);
}

float spreadOf(vec2 uv, sampler2D map) {
  vec2 texels = vec2(textureSize(map, 0));
  return max(length(dFdx(uv) * texels), length(dFdy(uv) * texels));
}

void main() {
  vec2 pixel = gl_FragCoord.xy - 0.5 * size;
  float from = length(pixel);
  float alpha = clamp(radius - from + 0.5, 0.0, 1.0) * clamp(window - from + 0.5, 0.0, 1.0);
  vec2 p = pixel / radius;
  float out2 = min(dot(p, p), 1.0);
  float z = sqrt(1.0 - out2);
  vec3 n = basis * vec3(p, z);
  float lat = asin(clamp(n.z, -1.0, 1.0));
  float lon = atan(n.y, n.x);

  float v = 0.5 - lat / PI;
  float u = lon / (2.0 * PI) + 0.5;
  float turned = fract(u + 0.5) - 0.5;
  bool seam = fwidth(u) > fwidth(turned);
  vec2 at = vec2(u, v);
  vec2 dx = seam ? dFdx(vec2(turned, v)) : dFdx(at);
  vec2 dy = seam ? dFdy(vec2(turned, v)) : dFdy(at);
  vec2 texels = vec2(textureSize(world, 0));
  float spread = max(length(dx * texels), length(dy * texels));
  vec3 ground = shade(textureGrad(world, at, dx, dy).rgb, spread, 0.0, 1.0);

  float y = log(tan(PI / 4.0 + lat / 2.0));
  vec3 inset = place(bounds1, 0.1, lon, y);
  if (inset.z * show.x > 0.0) {
    vec3 here = shade(texture(view1, inset.xy).rgb, spreadOf(inset.xy, view1), 0.0, 1.0);
    ground = mix(ground, here, inset.z * show.x);
  }
  inset = place(bounds2, 0.1, lon, y);
  if (inset.z * show.y > 0.0) {
    vec3 here = shade(texture(view2, inset.xy).rgb, spreadOf(inset.xy, view2), 1.0, 0.0);
    ground = mix(ground, here, inset.z * show.y);
  }
  inset = place(bounds3, 0.06, lon, y);
  if (inset.z * show.z > 0.0) {
    vec3 here = shade(texture(view3, inset.xy).rgb, spreadOf(inset.xy, view3), 1.0, 0.0);
    ground = mix(ground, here, inset.z * show.z);
  }

  // The globe is a ball: its limb shades a little and the air along it brightens, as Apple's
  // globe does. Close in, the ground faces the eye and neither shows.
  float limb = pow(1.0 - z, 2.0);
  ground *= 1.0 - limb * (dark > 0.5 ? 0.25 : 0.12);
  ground = mix(ground, air, pow(1.0 - z, 4.0) * (dark > 0.5 ? 0.35 : 0.45));

  // Jakarta: a red dot with a white ring, a constant size on screen.
  float away = length(n - pinAt) * radius;
  ground = mix(ground, vec3(1.0), (1.0 - smoothstep(pin * 1.5 - 0.6, pin * 1.5 + 0.6, away)) * step(0.01, pin));
  ground = mix(ground, vec3(1.0, 0.271, 0.227), (1.0 - smoothstep(pin - 0.6, pin + 0.6, away)) * step(0.01, pin));

  colour = vec4(ground * alpha, alpha);
}`

const images = new Map<string, Promise<HTMLImageElement>>()
/** One of the map textures, loaded and decoded once for every globe on the page. */
function mapImage(url: string) {
  let image = images.get(url)
  if (!image) {
    const element = new Image()
    element.decoding = 'async'
    element.src = url
    image = element.decode().then(() => element)
    images.set(url, image)
  }
  return image
}

/** Starts loading the dive's textures, so they are there by the time a press asks for them. */
export function warmEarth() {
  for (const file of [files.world, ...files.insets]) void mapImage(file).catch(() => {})
}

export type EarthPose = {
  /** The place facing the eye, in degrees. */
  lon: number
  lat: number
  /** The planet's radius and the round window it shows through, in CSS pixels. */
  radius: number
  window: number
  /** Jakarta's dot's radius in CSS pixels; 0 for none. */
  pin: number
  /** The page's theme, which the map's palette follows. */
  theme: EarthTheme
}

export type Earth = {
  draw: (pose: EarthPose) => void
  destroy: () => void
  /** Resolves true once the globe has its land, false if the world's map failed to load. */
  ready: Promise<boolean>
}

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  return shader
}

/**
 * A globe in `host`, `size` CSS pixels across and drawn at `ratio` device pixels to one. It
 * makes its own canvas and takes it away again, with its WebGL context (a page keeps only so
 * many, and a context given back can't be had again on the same canvas, so React mustn't own
 * it). `closer` loads the full world and the views of Indonesia, western Java and Jakarta; a
 * small globe that never pulls in takes the small world alone. `onChange` is called when a
 * texture arrives and the globe wants drawing again. Null where WebGL 2 isn't there.
 */
export function createEarth(
  host: HTMLElement,
  {
    size,
    ratio,
    closer,
    onChange,
  }: { size: number; ratio: number; closer: boolean; onChange: () => void },
): Earth | null {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(size * ratio)
  canvas.height = canvas.width
  canvas.style.cssText = 'display:block;width:100%;height:100%'
  canvas.setAttribute('aria-hidden', 'true')
  const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: true })
  if (!gl) return null
  host.append(canvas)
  const program = gl.createProgram()
  const shaders = [compile(gl, gl.VERTEX_SHADER, vertex), compile(gl, gl.FRAGMENT_SHADER, fragment)]
  for (const shader of shaders) if (shader) gl.attachShader(program, shader)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    canvas.remove()
    return null
  }
  gl.useProgram(program)

  const corners = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, corners)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const corner = gl.getAttribLocation(program, 'corner')
  gl.enableVertexAttribArray(corner)
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)

  const uniform = (name: string) => gl.getUniformLocation(program, name)
  const sharper = gl.getExtension('EXT_texture_filter_anisotropic')
  let alive = true
  /** When each closer view arrived. */
  const arrived: (number | null)[] = [null, null, null]

  /**
   * A texture in `unit`, a single texel of `flat` until an image is uploaded into it. The image
   * is data, so the browser must hand it over untouched: no colour management, no premultiplying.
   */
  const texture = (unit: number, sampler: string, flat: number[]) => {
    const made = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, made)
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array(flat),
    )
    gl.uniform1i(uniform(sampler), unit)
    /** Loads `url` into the texture; true once it is there. */
    return (url: string) =>
      mapImage(url).then(
        (image) => {
          if (!alive) return false
          gl.activeTexture(gl.TEXTURE0 + unit)
          gl.bindTexture(gl.TEXTURE_2D, made)
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
          gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
          gl.generateMipmap(gl.TEXTURE_2D)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
          gl.texParameteri(
            gl.TEXTURE_2D,
            gl.TEXTURE_WRAP_S,
            unit === 0 ? gl.REPEAT : gl.CLAMP_TO_EDGE,
          )
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
          if (sharper) gl.texParameterf(gl.TEXTURE_2D, sharper.TEXTURE_MAX_ANISOTROPY_EXT, 4)
          return true
        },
        () => false,
      )
  }

  // Open sea stands in until the world arrives (land 0, no line near, open cover). The small
  // world comes first, since the globe in the line has loaded it already; a globe that pulls in
  // swaps in the full one when it arrives.
  const sea = [0, 255, 128, 255]
  const world = texture(0, 'world', sea)
  const ready = world(files.worldSmall).then((ok) => {
    if (ok) onChange()
    if (ok && closer) void world(files.world).then((full) => full && onChange())
    return ok
  })
  for (const [index, view] of insets.entries()) {
    gl.uniform4fv(uniform(`bounds${1 + index}`), view.bounds)
    const inset = texture(1 + index, `view${1 + index}`, sea)
    if (!closer) continue
    void inset(files.insets[index] ?? '').then((ok) => {
      if (!ok || !alive) return
      arrived[index] = performance.now()
      onChange()
    })
  }
  gl.uniform3fv(uniform('pinAt'), direction(jakartaPlace.lon, jakartaPlace.lat))
  gl.uniform1f(uniform('ratio'), ratio)

  const locations = {
    size: uniform('size'),
    radius: uniform('radius'),
    window: uniform('window'),
    basis: uniform('basis'),
    pin: uniform('pin'),
    show: uniform('show'),
    dark: uniform('dark'),
  }
  const colours = colourNames
  const colourAt = new Map(colours.map((name) => [name, uniform(name)]))
  let painted: EarthTheme | null = null
  let settle = 0

  return {
    ready,
    draw(pose) {
      if (!alive || gl.isContextLost()) return
      if (painted !== pose.theme) {
        painted = pose.theme
        for (const name of colours)
          gl.uniform3fv(colourAt.get(name) ?? null, palettes[pose.theme][name])
        gl.uniform1f(locations.dark, pose.theme === 'dark' ? 1 : 0)
      }
      const out = direction(pose.lon, pose.lat)
      const lon = radians(pose.lon)
      const lat = radians(pose.lat)
      const east = [-Math.sin(lon), Math.cos(lon), 0]
      const north = [-Math.sin(lat) * Math.cos(lon), -Math.sin(lat) * Math.sin(lon), Math.cos(lat)]
      // A closer view comes in as it fills the window, over a fifth of a second if its
      // texture arrives when it is already due.
      const now = performance.now()
      let settling = false
      const show = insets.map((view, index) => {
        const since = arrived[index]
        if (since === null || since === undefined) return 0
        const here = Math.min(1, (now - since) / 200)
        if (here < 1) settling = true
        const fade = insetFades[index] ?? [0, 1]
        const share = (view.span * pose.radius) / (pose.window * 2)
        return here * smoothstep(fade[0], fade[1], share)
      })
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(locations.size, canvas.width, canvas.height)
      gl.uniform1f(locations.radius, pose.radius * ratio)
      gl.uniform1f(locations.window, pose.window * ratio)
      gl.uniformMatrix3fv(locations.basis, false, [...east, ...north, ...out])
      gl.uniform1f(locations.pin, pose.pin * ratio)
      gl.uniform3fv(locations.show, show)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      if (settling && !settle)
        settle = requestAnimationFrame(() => {
          settle = 0
          onChange()
        })
    },
    destroy() {
      alive = false
      cancelAnimationFrame(settle)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      canvas.remove()
    },
  }
}

/**
 * Where a place shows in a globe's window, in CSS pixels from its middle (x right, y down),
 * and whether it is on the side facing the eye.
 */
export function earthSpot(pose: EarthPose, place: { lon: number; lat: number }) {
  const [x, y, z] = direction(place.lon, place.lat)
  const lon = radians(pose.lon)
  const lat = radians(pose.lat)
  const east = -Math.sin(lon) * x + Math.cos(lon) * y
  const north =
    -Math.sin(lat) * Math.cos(lon) * x - Math.sin(lat) * Math.sin(lon) * y + Math.cos(lat) * z
  const out =
    Math.cos(lat) * Math.cos(lon) * x + Math.cos(lat) * Math.sin(lon) * y + Math.sin(lat) * z
  return { x: east * pose.radius, y: -north * pose.radius, facing: out > 0 }
}
