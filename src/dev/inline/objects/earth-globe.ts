import { labAsset } from '../kit'
import { earthGlobe, earthStack, jakartaPlace } from '../live/earth-data'

// The Earth as one textured sphere, drawn in a fragment shader: the whole world from NASA's Blue
// Marble, with the lab's closer views of Indonesia, western Java and Jakarta laid into it where
// they belong, so one camera can pull in from the whole globe to the city's bay without ever
// changing picture. Lit as the planet is now: daylight where the sun is up, city lights where it
// isn't, twilight between.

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

/** The closer views, widest first, and how wide each is on the ground, in radians. */
const insets = earthStack.map((view) => ({
  day: view.day,
  night: view.night,
  bounds: [
    radians(view.bounds.west),
    radians(view.bounds.east),
    mercator(view.bounds.north),
    mercator(view.bounds.south),
  ],
  span: radians(view.bounds.east - view.bounds.west),
}))
/** How much of the window a view must fill before it shows: [none below, all above]. */
const insetFades: [number, number][] = [
  [0.55, 0.95],
  [0.3, 0.62],
  [0.3, 0.62],
]

const vertex = `#version 300 es
in vec2 corner;
void main() {
  gl_Position = vec4(corner, 0.0, 1.0);
}`

// `place` finds a point in a closer view and how much of that view to show there (it fades out
// over its edge, `soft` of its width and height). The world's texture wraps at 180 E, where its mip level would jump: the
// derivatives come from whichever of two unwrappings is continuous there.
const fragment = `#version 300 es
precision highp float;
uniform vec2 size;
uniform float radius;
uniform float window;
uniform mat3 basis;
uniform vec3 sun;
uniform vec3 pinAt;
uniform float pin;
uniform sampler2D day0, day1, day2, day3, night0, night1, night2, night3;
uniform vec4 bounds1, bounds2, bounds3;
uniform vec3 show;
out vec4 colour;
const float PI = 3.141592653589793;

vec3 place(vec4 bounds, float soft, float lon, float y) {
  vec2 uv = vec2((lon - bounds.x) / (bounds.y - bounds.x), (bounds.z - y) / (bounds.z - bounds.w));
  vec2 edge = smoothstep(0.0, soft, uv) * smoothstep(0.0, soft, 1.0 - uv);
  return vec3(uv, edge.x * edge.y);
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
  vec2 world = vec2(u, v);
  vec2 dx = seam ? dFdx(vec2(turned, v)) : dFdx(world);
  vec2 dy = seam ? dFdy(vec2(turned, v)) : dFdy(world);
  // Blue Marble's sea is darker and greyer than the closer views', and its land darker: the sea
  // is regraded to theirs (a fit to both at the same places) and the land lifted a little.
  vec3 lit = textureGrad(day0, world, dx, dy).rgb;
  float sea = smoothstep(0.02, 0.12, lit.b - lit.g);
  lit = mix(pow(lit, vec3(0.8)), lit * vec3(0.66, 0.78, 0.78) + vec3(0.041, 0.101, 0.221), sea);
  vec3 dark = textureGrad(night0, world, dx, dy).rgb;

  float y = log(tan(PI / 4.0 + lat / 2.0));
  vec3 at = place(bounds1, 0.13, lon, y);
  lit = mix(lit, texture(day1, at.xy).rgb, at.z * show.x);
  dark = mix(dark, texture(night1, at.xy).rgb, at.z * show.x);
  at = place(bounds2, 0.1, lon, y);
  lit = mix(lit, texture(day2, at.xy).rgb, at.z * show.y);
  dark = mix(dark, texture(night2, at.xy).rgb, at.z * show.y);
  at = place(bounds3, 0.06, lon, y);
  lit = mix(lit, texture(day3, at.xy).rgb, at.z * show.z);
  dark = mix(dark, texture(night3, at.xy).rgb, at.z * show.z);

  // Day into night through a band of twilight; the limb darkens a little and the air along it
  // shows blue, as in a photograph of the planet. Close in, the ground faces the eye and
  // neither shows.
  float night = smoothstep(0.14, -0.14, dot(n, sun));
  // The night side is lifted in its shadows, as moonlight would, and its lights left alone.
  vec3 moonlit = dark * (1.0 + 0.9 * pow(1.0 - dark, vec3(3.0)));
  vec3 ground = mix(lit * (0.78 + 0.22 * z), moonlit, night);
  vec3 air = mix(vec3(0.56, 0.78, 1.0), vec3(0.12, 0.24, 0.52), night);
  ground = mix(ground, air, pow(1.0 - z, 3.0) * 0.6);

  // Jakarta: a red dot with a white ring, a constant size on screen.
  float away = length(n - pinAt) * radius;
  ground = mix(ground, vec3(1.0), (1.0 - smoothstep(pin * 1.5 - 0.6, pin * 1.5 + 0.6, away)) * step(0.01, pin));
  ground = mix(ground, vec3(1.0, 0.271, 0.227), (1.0 - smoothstep(pin - 0.6, pin + 0.6, away)) * step(0.01, pin));

  colour = vec4(ground * alpha, alpha);
}`

const images = new Map<string, Promise<HTMLImageElement>>()
/** One of the lab's map images, loaded and decoded once for every globe on the page. */
function mapImage(file: string) {
  let image = images.get(file)
  if (!image) {
    const element = new Image()
    element.decoding = 'async'
    element.src = labAsset(`map/${file}`)
    image = element.decode().then(() => element)
    images.set(file, image)
  }
  return image
}

/** Starts loading the world, so a globe made later is drawn with its land from its first frame. */
export function warmWorld() {
  void mapImage(earthGlobe.day).catch(() => {})
  void mapImage(earthGlobe.night).catch(() => {})
}

/** Starts loading the closer views, so they are there by the time a globe pulls in to them. */
export function warmEarth() {
  for (const view of insets) {
    void mapImage(view.day).catch(() => {})
    void mapImage(view.night).catch(() => {})
  }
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
  /** Where the sun is overhead, in degrees. */
  sun: { lon: number; lat: number }
}

export type Earth = {
  draw: (pose: EarthPose) => void
  destroy: () => void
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
 * it). `closer` also loads the views of Indonesia, western Java and Jakarta; a small globe that
 * never pulls in leaves them out. `onChange` is called when a texture arrives and the globe
 * wants drawing again. Null where WebGL 2 isn't there.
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
  /** Which closer views have both their textures, and when each arrived. */
  const arrived: (number | null)[] = [null, null, null]

  /** A texture in `unit` that is one flat pixel until its image arrives. */
  const texture = (
    unit: number,
    sampler: string,
    file: string | null,
    flat: number[],
    wrap: boolean,
  ) => {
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
    if (!file) return Promise.resolve(false)
    return mapImage(file).then(
      (image) => {
        if (!alive) return false
        gl.activeTexture(gl.TEXTURE0 + unit)
        gl.bindTexture(gl.TEXTURE_2D, made)
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
        gl.generateMipmap(gl.TEXTURE_2D)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        if (sharper) gl.texParameterf(gl.TEXTURE_2D, sharper.TEXTURE_MAX_ANISOTROPY_EXT, 4)
        return true
      },
      () => false,
    )
  }

  // The sea's blue by day and by night stand in until the world arrives.
  void texture(0, 'day0', earthGlobe.day, [24, 76, 150, 255], true).then((ok) => ok && onChange())
  void texture(4, 'night0', earthGlobe.night, [6, 12, 30, 255], true).then((ok) => ok && onChange())
  for (const [index, view] of insets.entries()) {
    const both = [
      texture(1 + index, `day${1 + index}`, closer ? view.day : null, [0, 0, 0, 255], false),
      texture(5 + index, `night${1 + index}`, closer ? view.night : null, [0, 0, 0, 255], false),
    ]
    gl.uniform4fv(uniform(`bounds${1 + index}`), view.bounds)
    void Promise.all(both).then(([day, night]) => {
      if (!day || !night || !alive) return
      arrived[index] = performance.now()
      onChange()
    })
  }
  gl.uniform3fv(uniform('pinAt'), direction(jakartaPlace.lon, jakartaPlace.lat))

  const locations = {
    size: uniform('size'),
    radius: uniform('radius'),
    window: uniform('window'),
    basis: uniform('basis'),
    sun: uniform('sun'),
    pin: uniform('pin'),
    show: uniform('show'),
  }

  return {
    draw(pose) {
      if (!alive || gl.isContextLost()) return
      const out = direction(pose.lon, pose.lat)
      const lon = radians(pose.lon)
      const lat = radians(pose.lat)
      const east = [-Math.sin(lon), Math.cos(lon), 0]
      const north = [-Math.sin(lat) * Math.cos(lon), -Math.sin(lat) * Math.sin(lon), Math.cos(lat)]
      // A closer view comes in as it fills the window, over a fifth of a second if its
      // textures arrive when it is already due.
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
      gl.uniform3fv(locations.sun, direction(pose.sun.lon, pose.sun.lat))
      gl.uniform1f(locations.pin, pose.pin * ratio)
      gl.uniform3fv(locations.show, show)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      if (settling) requestAnimationFrame(onChange)
    },
    destroy() {
      alive = false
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
