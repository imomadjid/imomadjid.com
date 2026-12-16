import { motion, useTransform } from 'motion/react'
import type { MotionValue } from 'motion/react'
import { useRef } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { HoloFilmDefs, HoloFilmPaint, useHoloFilm, useSvgRest } from './holo-film'
import { useSvgId } from './shared'

// Two of the stickers Apple gave developers at WWDC26, redrawn by hand from photos of the set:
// the Macintosh "hello" in black script on holographic film, and Clarus the dogcow on white
// vinyl. Each is die-cut with an even border about a twentieth of its width, flat ink, one thick
// black line with round joins. No Apple artwork file is used: every path here was drawn for this
// page, in the units of the photo it was checked against.

/** "hello" as one round-capped stroke: an h with a looped ascender, e, two looped l's, o and a tail. */
const helloPath =
  'M150 548C225 520 310 420 365 300C400 225 430 165 395 152C360 140 335 190 320 260C305 345 285 450 272 562C278 480 330 355 400 352C452 350 449 420 449 475C449 530 457 562 497 562C572 562 696 500 694 425C692 370 622 343 585 400C550 455 560 540 620 560C690 580 760 520 810 440C870 340 930 230 925 185C920 135 870 140 855 200C825 300 815 450 840 525C860 580 930 575 985 525C1060 455 1150 300 1160 200C1165 135 1105 135 1090 200C1055 300 1045 450 1068 525C1090 585 1160 575 1205 525C1230 495 1245 465 1258 445C1280 395 1310 368 1345 367C1400 367 1425 420 1422 470C1418 535 1385 567 1340 567C1290 567 1255 525 1257 470C1260 420 1295 367 1345 367C1390 367 1420 392 1455 382C1485 373 1508 355 1520 338'
/** The script's weight, and how far the film reaches past it, in the path's units. */
const HELLO_INK = 55
const HELLO_BORDER = 75
/** The sticker's box in the path's units: the ink's own box and the border round it. */
const HELLO_BOX = { x: 45, y: 48, width: 1580, height: 622 }

/**
 * The "hello" sticker, `width` em wide. `drawn` is how much of the script is written, 0 to 1.
 * Its film tilts slowly unless `still`, rests while `resting`, and catches the pointer's light
 * inside an element with the class `stickers-b-film-host`.
 */
export function HelloSticker({
  width,
  drawn,
  still,
  resting,
  className,
}: {
  width: number
  drawn: MotionValue<number>
  still: boolean
  resting: boolean
  className?: string
}) {
  const id = useSvgId('stickers-b-hello')
  const svg = useRef<SVGSVGElement>(null)
  // The film's lengths are in px at the paragraph's 16px.
  const unit = HELLO_BOX.width / (width * 16)
  const { film, turn, lightAt } = useHoloFilm(unit)
  // A round cap leaves a dot where an unwritten line starts.
  const opacity = useTransform(drawn, (value) => (value > 0.004 ? 1 : 0))
  useSvgRest(svg, resting)

  const onMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (event.pointerType !== 'mouse') return
    const box = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - box.left) / box.width
    lightAt(x * HELLO_BOX.width, ((event.clientY - box.top) / box.height) * HELLO_BOX.height)
    if (!still) turn(x * 2 - 1)
  }

  const origin = `translate(${-HELLO_BOX.x} ${-HELLO_BOX.y})`
  return (
    <svg
      ref={svg}
      viewBox={`0 0 ${HELLO_BOX.width} ${HELLO_BOX.height}`}
      aria-hidden="true"
      className={className}
      style={{ width: `${width}em`, overflow: 'visible' }}
      onPointerMove={onMove}
      onPointerLeave={() => turn(0)}
    >
      <defs>
        <HoloFilmDefs
          id={id}
          film={film}
          still={still}
          unit={unit}
          span={0.21}
          offset={52}
          glareAt={6}
          spotRadius={20}
        />
        <mask id={`${id}-cut`} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
          <path
            d={helloPath}
            transform={origin}
            fill="none"
            stroke="#fff"
            strokeWidth={HELLO_INK + HELLO_BORDER * 2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </mask>
      </defs>
      <g mask={`url(#${id}-cut)`}>
        <HoloFilmPaint id={id} />
      </g>
      <motion.path
        d={helloPath}
        transform={origin}
        fill="none"
        stroke="#0b0b0c"
        strokeWidth={HELLO_INK}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ pathLength: drawn, opacity }}
      />
    </svg>
  )
}

/** Clarus's line: head, back and tail, then each leg, as open strokes. */
const clarusLine =
  'M375 530L210 530C130 530 113 452 156 404L240 290C255 270 252 230 262 200C272 160 300 140 325 152C350 165 365 205 400 215C430 215 455 165 495 160C540 155 568 185 555 225C545 255 530 280 530 320C530 390 545 462 620 462L1020 462L1035 468L1205 305C1215 295 1230 300 1235 320C1250 380 1250 470 1235 510C1225 545 1205 570 1180 600L1215 790L1250 915C1262 955 1250 1000 1200 1030C1160 1048 1110 1055 1075 1050L1068 1010L1090 850L1112 660C1116 620 1150 602 1180 600M1050 1030L1072 850L1098 650M1065 1035C1040 1070 1000 1078 950 1078L880 1078C830 1078 790 1050 800 1015C808 990 835 958 860 935C878 915 892 895 886 878L855 850C820 835 790 800 765 766L500 766M618 770L643 900L670 1000C682 1035 672 1058 635 1066C590 1076 520 1076 480 1062C445 1048 440 1022 460 998C475 980 492 960 490 935L485 895L497 790M500 766L442 900L418 1000C410 1040 395 1065 350 1075C300 1085 240 1085 200 1070C160 1055 150 1020 175 995C200 970 240 955 270 930L282 900L332 800L358 700L362 600L375 530'
/** Her white hide, inside the line. */
const clarusHide =
  'M375 530L205 530L135 450L150 400L250 270L270 170L320 150L400 215L495 160L555 200L530 320L545 440L620 462L1030 465L1210 300L1245 450L1180 600L1250 930L1200 1030L1075 1050L950 1078L830 1070L800 1015L900 880L765 766L500 766L455 900L425 1000L350 1075L200 1070L170 1005L280 905L360 700L368 545ZM500 766L625 770L675 1010L635 1066L480 1062L450 1010L490 935L497 790Z'
const clarusSaddle =
  'M625 475L955 480C955 560 930 640 880 675C840 700 800 700 760 680C690 645 640 570 625 475Z'
const CLARUS_INK = 58
const CLARUS_BORDER = 48
const CLARUS_BOX = { x: 36, y: 68, width: 1304, height: 1096 }

/** Clarus the dogcow on white vinyl, `width` em wide. */
export function ClarusSticker({ width, className }: { width: number; className?: string }) {
  const round = { strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  return (
    <svg
      viewBox={`${CLARUS_BOX.x} ${CLARUS_BOX.y} ${CLARUS_BOX.width} ${CLARUS_BOX.height}`}
      aria-hidden="true"
      className={className}
      style={{ width: `${width}em`, overflow: 'visible' }}
    >
      {/* The vinyl: the drawing's outline grown by the border. */}
      <g fill="#fff" stroke="#fff" strokeWidth={CLARUS_INK + CLARUS_BORDER * 2} {...round}>
        <path d={clarusLine} fill="none" />
        <path d={clarusHide} />
      </g>
      <path d={clarusLine} fill="none" stroke="#0b0b0c" strokeWidth={CLARUS_INK} {...round} />
      <g fill="#0b0b0c">
        <path d={clarusSaddle} />
        <ellipse cx="400" cy="668" rx="68" ry="82" />
        <circle cx="320" cy="368" r="32" />
      </g>
    </svg>
  )
}
