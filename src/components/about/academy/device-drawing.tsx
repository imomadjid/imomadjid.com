import { useEffect, useId, useRef, useState } from 'react'

import {
  deviceFrame,
  deviceSprings,
  deviceTargets,
  deviceTolerances,
  devices,
  paintDevice,
} from '#/lib/about/academy-devices'
import type { Wallpaper } from '#/lib/about/academy-devices'
import { cn } from '#/lib/utils'

import { useSprung } from './use-sprung'

// The device between “Apple” and “ecosystem” (src/lib/about/academy-devices.ts) as an SVG whose
// paths and stops are set each frame while it morphs. The server draws the first device at rest;
// the wallpapers load once `wallpapers` asks, and the screens are black until then.

/** The first device's attributes, drawn by the server and held until the first morph. */
const rest = paintDevice(deviceTargets[0] ?? [])

/** The attributes `paintDevice` names, as React props. */
const props = (name: string) => {
  const { 'stop-color': stopColor, ...others } = rest.get(name) ?? {}
  return stopColor === undefined ? others : { ...others, stopColor }
}

/** The wallpapers' URLs, once their module has loaded. */
function useWallpapers(wanted: boolean) {
  const [urls, setUrls] = useState<Record<Wallpaper, string> | null>(null)
  useEffect(() => {
    if (!wanted || urls) return
    let live = true
    import('./wallpapers')
      .then((module) => {
        if (live) setUrls(module.default)
      })
      .catch(() => {
        // A chunk that won't load leaves the screens black.
      })
    return () => {
      live = false
    }
  }, [wanted, urls])
  return urls
}

export function DeviceDrawing({
  index,
  still,
  wallpapers,
}: {
  /** Which of `devices` it shows, or is on its way to. */
  index: number
  /** Reduced motion: it changes at once. */
  still: boolean
  /** Whether to load the wallpapers onto the screens. */
  wallpapers: boolean
}) {
  // An id safe inside `url(#...)`.
  const id = `academy-device-${useId().replaceAll(/[^\w-]/g, '')}`
  const urls = useWallpapers(wallpapers)
  const nodes = useRef(new Map<string, SVGElement>())
  const node = (name: string) => (element: SVGElement | null) => {
    if (element) nodes.current.set(name, element)
    else nodes.current.delete(name)
  }

  const draw = (values: readonly number[]) => {
    for (const [name, attributes] of paintDevice(values)) {
      const element = nodes.current.get(name)
      if (!element) continue
      // Only what changed: a morph moves a few parts, and every attribute set restyles its node.
      for (const [attribute, value] of Object.entries(attributes))
        if (value !== undefined && element.getAttribute(attribute) !== value)
          element.setAttribute(attribute, value)
    }
  }
  useSprung(deviceTargets[index] ?? [], deviceSprings, deviceTolerances, draw, still)

  return (
    <svg
      viewBox={`0 0 ${deviceFrame.width} ${deviceFrame.height}`}
      aria-hidden="true"
      className="block size-full overflow-visible drop-shadow-[0_1.5px_2px_rgb(0_0_0/0.16)] dark:drop-shadow-[0_1px_2px_rgb(0_0_0/0.6)]"
    >
      <defs>
        <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="0" y2="1">
          <stop ref={node('metal-top')} offset="0" {...props('metal-top')} />
          <stop ref={node('metal-bottom')} offset="1" {...props('metal-bottom')} />
        </linearGradient>
        <linearGradient id={`${id}-base`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a5a2a7" />
          <stop offset="0.28" stopColor="#5c595e" />
          <stop offset="1" stopColor="#3a383c" />
        </linearGradient>
        <linearGradient id={`${id}-hinge`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ece9e1" />
          <stop offset="1" stopColor="#a9a59c" />
        </linearGradient>
        <clipPath id={`${id}-screen`}>
          <path ref={node('clip')} {...props('clip')} />
        </clipPath>
      </defs>
      <path ref={node('base')} fill={`url(#${id}-base)`} {...props('base')} />
      <path ref={node('scoop')} fill="#8d8a90" {...props('scoop')} />
      <path ref={node('frame')} fill={`url(#${id}-metal)`} {...props('frame')} />
      <path ref={node('hinge')} fill={`url(#${id}-hinge)`} {...props('hinge')} />
      <path ref={node('bezel')} fill="#050506" {...props('bezel')} />
      <path ref={node('screen')} fill="#050506" {...props('screen')} />
      <g clipPath={`url(#${id}-screen)`}>
        {devices.map((device, wall) => (
          <g key={device.name} ref={node(`wall-${wall}`)} {...props(`wall-${wall}`)}>
            {device.wallpaper.map((file, which) => (
              <image
                key={file}
                ref={node(`wall-${wall}-${which}`)}
                href={urls?.[file]}
                preserveAspectRatio="xMidYMid slice"
                className={cn(
                  device.wallpaper.length > 1 &&
                    (which === 0 ? 'dark:hidden' : 'hidden dark:inline'),
                )}
                {...props(`wall-${wall}-${which}`)}
              />
            ))}
          </g>
        ))}
      </g>
      <path ref={node('cutout')} fill="#000" {...props('cutout')} />
      {/* A hairline round the frame: a black device needs its edge on a dark wall, a pale one on
          a light wall. */}
      <path
        ref={node('rim')}
        fill="none"
        strokeWidth="0.3"
        className="stroke-black/15 dark:stroke-white/25"
        {...props('rim')}
      />
    </svg>
  )
}
