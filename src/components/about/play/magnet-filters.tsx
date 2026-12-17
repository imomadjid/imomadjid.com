// The filters that turn a flat letter into a moulded plastic magnet, for letters about 18 px tall:
// a side wall in a darker shade of the plastic, a rounded edge lit across it with a gloss line
// toward the light (from the top left, as a kitchen light falls on a fridge door), a dark seam
// where it meets the door and a soft shadow past that. One per wall (the dark one's seam and
// shadow are deeper), each lit or flat: on a 1x screen the lighting speckles at this size, so the
// flat ones keep the wall and the shadows and leave the face as it is. play.css picks between
// them by the `dark:` variant and the screen's resolution.

const variants = [
  { id: 'play-magnet', dark: false, lit: true },
  { id: 'play-magnet-dark', dark: true, lit: true },
  { id: 'play-magnet-flat', dark: false, lit: false },
  { id: 'play-magnet-flat-dark', dark: true, lit: false },
] as const

function MagnetFilter({ id, dark, lit }: (typeof variants)[number]) {
  return (
    <filter id={id} x="-45%" y="-45%" width="200%" height="230%" colorInterpolationFilters="sRGB">
      <feColorMatrix
        in="SourceGraphic"
        type="matrix"
        values=".62 0 0 0 0  0 .62 0 0 0  0 0 .66 0 0  0 0 0 1 0"
        result="shade"
      />
      <feOffset in="shade" dx={0.4} dy={0.48} result="wall1" />
      <feOffset in="shade" dx={0.8} dy={0.96} result="wall2" />
      <feOffset in="shade" dx={1.2} dy={1.44} result="wall3" />
      <feMerge result="wall">
        <feMergeNode in="wall3" />
        <feMergeNode in="wall2" />
        <feMergeNode in="wall1" />
      </feMerge>
      {lit && (
        <>
          <feGaussianBlur in="SourceAlpha" stdDeviation={0.44} result="bump" />
          <feDiffuseLighting
            in="bump"
            surfaceScale={1.66}
            diffuseConstant={1.22}
            lightingColor="#fff"
            result="diffuse"
          >
            <feDistantLight azimuth={235} elevation={55} />
          </feDiffuseLighting>
          {/* The plastic times the light, over a share of its own colour: the edge turned from
              the light is a deep shade of the plastic, never black. */}
          <feComposite
            in="SourceGraphic"
            in2="diffuse"
            operator="arithmetic"
            k1={0.74}
            k2={0.32}
            k3={0}
            k4={0}
            result="shaded"
          />
          <feComposite in="shaded" in2="SourceAlpha" operator="in" result="face" />
          <feSpecularLighting
            in="bump"
            surfaceScale={1.66}
            specularConstant={0.85}
            specularExponent={26}
            lightingColor="#fff"
            result="specular"
          >
            <feDistantLight azimuth={235} elevation={48} />
          </feSpecularLighting>
          <feComposite in="specular" in2="SourceAlpha" operator="in" result="gloss" />
        </>
      )}
      <feGaussianBlur in="SourceAlpha" stdDeviation={0.4} />
      <feOffset dx={1.36} dy={1.76} result="seamShape" />
      <feFlood floodColor="#000" floodOpacity={dark ? 0.75 : 0.32} />
      <feComposite in2="seamShape" operator="in" result="seam" />
      <feGaussianBlur in="SourceAlpha" stdDeviation={1.76} />
      <feOffset dx={2.1} dy={3.2} result="castShape" />
      <feFlood floodColor="#000" floodOpacity={dark ? 0.6 : 0.2} />
      <feComposite in2="castShape" operator="in" result="cast" />
      <feMerge>
        <feMergeNode in="cast" />
        <feMergeNode in="seam" />
        <feMergeNode in="wall" />
        <feMergeNode in={lit ? 'face' : 'SourceGraphic'} />
        {lit && <feMergeNode in="gloss" />}
      </feMerge>
    </filter>
  )
}

/** The four filters, in an SVG that takes no room. */
export function MagnetFilters() {
  return (
    <svg aria-hidden="true" width={0} height={0} className="absolute">
      {variants.map((variant) => (
        <MagnetFilter key={variant.id} {...variant} />
      ))}
    </svg>
  )
}
