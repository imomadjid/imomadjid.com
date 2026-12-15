import { useId } from 'react'

/** The mushrooms that grow out of "messy": a fly agaric, a bolete and a bell-capped mycena. */
export type MushroomKind = 'agaric' | 'bolete' | 'bell'

const stemShades = (
  <>
    <stop offset="0" stopColor="#fff6e2" />
    <stop offset=".55" stopColor="#f0dfb8" />
    <stop offset="1" stopColor="#c9ad78" />
  </>
)

/**
 * One mushroom, drawn for a few pixels: a domed cap shaded from a highlight at its upper left, a
 * cream stem shaded across. 24 by 28 with its foot at the bottom middle, sized by `height` in em.
 * Original drawings, not traced from an emoji set.
 */
export function Mushroom({ kind, height }: { kind: MushroomKind; height: number }) {
  const id = useId().replaceAll(':', '')
  const cap = `type-b-cap-${id}`
  const stem = `type-b-stem-${id}`
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 28"
      className="absolute bottom-0 left-0 block overflow-visible"
      style={{ height: `${height}em`, width: `${(height * 24) / 28}em`, translate: '-50% 0' }}
    >
      <defs>
        <linearGradient id={stem} x1="0" x2="1" y1="0" y2="0">
          {stemShades}
        </linearGradient>
        <radialGradient id={cap} cx=".34" cy=".2" r=".95">
          {kind === 'agaric' && (
            <>
              <stop offset="0" stopColor="#ff7a5c" />
              <stop offset=".45" stopColor="#ec2b1e" />
              <stop offset="1" stopColor="#a8100c" />
            </>
          )}
          {kind === 'bolete' && (
            <>
              <stop offset="0" stopColor="#f2b45f" />
              <stop offset=".5" stopColor="#c97a2b" />
              <stop offset="1" stopColor="#7e4315" />
            </>
          )}
          {kind === 'bell' && (
            <>
              <stop offset="0" stopColor="#d8bcff" />
              <stop offset=".5" stopColor="#9a68f2" />
              <stop offset="1" stopColor="#5b2fc4" />
            </>
          )}
        </radialGradient>
      </defs>
      {kind === 'agaric' && (
        <>
          <path
            d="M10.2 14C10.4 19 9 23.5 9.4 28h5.2c.4-4.5-1-9-.8-14Z"
            fill={`url(#${stem})`}
            stroke="#a98d58"
            strokeOpacity=".55"
            strokeWidth=".5"
          />
          <path d="M9.3 17.3q2.7 2.3 5.4 0l-.5-1.2q-2.2 1.4-4.4 0Z" fill="#e6d5a8" />
          <ellipse cx="12" cy="14.3" rx="8" ry="1.7" fill="#7d0d08" />
          <path d="M2.5 14C2.5 5.5 21.5 5.5 21.5 14c0 1.6-19 1.6-19 0Z" fill={`url(#${cap})`} />
          <g fill="#fff">
            <circle cx="7.3" cy="11.3" r="1.5" />
            <circle cx="12.5" cy="8.6" r="1.7" />
            <circle cx="17.2" cy="11.5" r="1.3" />
            <circle cx="10.4" cy="13.5" r=".9" />
            <circle cx="14.8" cy="13.7" r=".8" />
          </g>
        </>
      )}
      {kind === 'bolete' && (
        <>
          <path
            d="M9 15.5C7.4 19.5 7.2 24 8.2 28h7.6c1-4 .8-8.5-.8-12.5Z"
            fill={`url(#${stem})`}
            stroke="#a98d58"
            strokeOpacity=".55"
            strokeWidth=".5"
          />
          <path d="M3.5 15.4C3.5 7.6 20.5 7.6 20.5 15.4c0 1.7-17 1.7-17 0Z" fill="#f3dca6" />
          <path d="M3.5 14.6C3.5 7 20.5 7 20.5 14.6c0 1.6-17 1.6-17 0Z" fill={`url(#${cap})`} />
          <ellipse
            cx="9"
            cy="10.4"
            rx="3"
            ry="1.2"
            fill="#fff"
            fillOpacity=".35"
            transform="rotate(-22 9 10.4)"
          />
        </>
      )}
      {kind === 'bell' && (
        <>
          <path
            d="M12 15C12.3 19.5 11 23.5 12 28"
            fill="none"
            stroke="#a98d58"
            strokeOpacity=".6"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M12 15C12.3 19.5 11 23.5 12 28"
            fill="none"
            stroke="#f6e8c6"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M5.5 15.5C5.5 8 9.5 4.5 12 4.5s6.5 3.5 6.5 11q-6.5 2.2-13 0Z"
            fill={`url(#${cap})`}
          />
          <ellipse
            cx="9.6"
            cy="9"
            rx="1.3"
            ry="2.6"
            fill="#fff"
            fillOpacity=".4"
            transform="rotate(24 9.6 9)"
          />
        </>
      )}
    </svg>
  )
}
