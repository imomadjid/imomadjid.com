import { IconArrowUp, IconPlus } from '@tabler/icons-react'
import type { CSSProperties } from 'react'

import {
  body,
  bubblePath,
  bubbles,
  delivered,
  devicePath,
  field,
  homeIndicator,
  plus,
  scene,
  screen,
  send,
  textOrigin,
} from '#/lib/composer-scene'
import { glassSurface } from '#/lib/glass'

// One point of the drawing: the phone across 76% of its box's width, 12% clear either side and
// below, or smaller where a short box couldn't otherwise hold its lowest points. A taller box
// shows more of the conversation above.
const pointSize = `min(calc(76cqw / ${scene.width}), calc((100cqh - 12cqw - 1.5rem) / ${scene.shown}))`
const pt = (value: number) => `calc(${value} * var(--pt))`
const place = (box: { left: number; top: number; width: number; height: number }) => ({
  left: pt(box.left),
  top: pt(box.top),
  width: pt(box.width),
  height: pt(box.height),
})

// Each control's glass, first in paint order so its label draws over it. Button sinks its glass
// with `-z-10` instead, which needs an `isolate` parent: without one, the glass drops behind the
// whole page and the outlines show through it sharp.
const glass = `absolute rounded-full ${glassSurface.loading}`

// The drawing's box, with its point size set on it for everything inside to count in.
const sceneStyle: CSSProperties & { '--pt': string } = {
  '--pt': pointSize,
  width: pt(scene.width),
  height: pt(scene.height),
  // On the drawing, not its box: a box's own container units read the box above it.
  marginBottom: '12cqw',
}

// iOS's system blue, light and dark, which its send button wears.
const sendTint = 'tint-[#0088ff] dark:tint-[#0091ff]'

/**
 * The Pseudo Glass doohickey's hero: the bottom of a phone in Messages, typing a reply, with only
 * what iOS 27 draws in Liquid Glass (the add button, the text field and the send button, tinted
 * as iOS tints it) drawn in pseudo glass, and the phone and the conversation as outlines, so the
 * glass is all that stands out. Its proportions are the phone's own (src/lib/composer-scene.ts).
 * The card and the open card both show it, and it flies between them as a shared element; in the
 * card it is only a picture, the card being the link.
 */
export function ComposerScene({ inCard = false }: { inCard?: boolean }) {
  return (
    <div className="[container-type:size] absolute inset-0 flex items-end justify-center overflow-hidden rounded-[inherit]">
      <div
        data-doohickey-shared="composer"
        {...(inCard
          ? { 'aria-hidden': true }
          : {
              role: 'img',
              'aria-label':
                'A phone in Messages, typing “it’s just CSS”: the add button, the text field and its blue send button are pseudo glass, and the rest is drawn in outline.',
            })}
        className="relative shrink-0"
        style={sceneStyle}
      >
        <Outlines />
        <span
          className="absolute flex items-center justify-center text-neutral-950 dark:text-white"
          style={place(plus)}
        >
          <span className={glass} />
          <IconPlus
            aria-hidden
            className="relative"
            style={{ width: pt(26), height: pt(26) }}
            stroke={1.5}
          />
        </span>
        <span
          className="absolute flex items-center font-[system-ui] text-neutral-950 dark:text-white"
          style={{ ...place(field), paddingLeft: pt(16), fontSize: pt(17) }}
        >
          <span className={glass} />
          <span className="relative leading-none whitespace-nowrap">it’s just CSS</span>
          {/* The caret, in the system blue, as iOS draws it after the last letter. */}
          <span
            className={`relative self-center rounded-full bg-[#0088ff] dark:bg-[#0091ff] ${inCard ? '' : 'animate-caret motion-reduce:animate-none'}`}
            style={{ width: pt(2), height: pt(21), marginLeft: pt(1) }}
          />
        </span>
        <span
          className={`absolute flex items-center justify-center text-glass-label ${sendTint}`}
          style={place(send)}
        >
          <span className={glass} />
          <IconArrowUp
            aria-hidden
            className="relative"
            style={{ width: pt(25), height: pt(25) }}
            stroke={2.2}
          />
        </span>
      </div>
    </div>
  )
}

/**
 * The phone and the conversation, in thin lines that fade out toward the top, where the phone
 * runs on. Only this layer fades: a mask over the glass would cut what its frost sees down to the
 * drawing alone.
 */
function Outlines() {
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${scene.width} ${scene.height}`}
      className="absolute inset-0 size-full overflow-visible [mask-image:linear-gradient(to_bottom,transparent_10%,black_60%)] text-neutral-300 dark:text-neutral-700"
      fill="none"
      stroke="currentColor"
      strokeWidth={1}
    >
      <g vectorEffect="non-scaling-stroke">
        <path d={devicePath(body)} vectorEffect="non-scaling-stroke" />
        <path d={devicePath(screen)} vectorEffect="non-scaling-stroke" />
        {bubbles.map((bubble) => (
          <path key={bubble.top} d={bubblePath(bubble)} vectorEffect="non-scaling-stroke" />
        ))}
        {/* The text, in Apple's system font where there is one, as the field's is, each line held to
            its width in SF Pro so another font still fits its bubble. */}
        <g
          stroke="none"
          className="fill-neutral-400 dark:fill-neutral-500"
          style={{ fontFamily: 'system-ui' }}
        >
          {bubbles.map((bubble) => {
            const { x, y } = textOrigin(bubble)
            return (
              <text
                key={bubble.top}
                x={x}
                y={y}
                fontSize={17}
                textLength={bubble.textWidth}
                lengthAdjust="spacingAndGlyphs"
              >
                {bubble.text}
              </text>
            )
          })}
          <text
            x={delivered.right}
            y={delivered.baseline}
            fontSize={11}
            fontWeight={600}
            textAnchor="end"
            textLength={delivered.width}
            lengthAdjust="spacingAndGlyphs"
          >
            Delivered
          </text>
        </g>
        <rect
          x={homeIndicator.left}
          y={homeIndicator.top}
          width={homeIndicator.width}
          height={homeIndicator.height}
          rx={homeIndicator.height / 2}
          vectorEffect="non-scaling-stroke"
        />
      </g>
    </svg>
  )
}
