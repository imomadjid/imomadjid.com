import { Dialog } from '@base-ui/react/dialog'
import { IconX } from '@tabler/icons-react'
import { play } from 'cuelume'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, RefObject } from 'react'

import type { FlightStage } from '#/components/gallery-flight-stage'
import {
  GalleryBackdropFill,
  floatingControlClass,
  galleryBackdropClass,
  returnFocus,
} from '#/components/gallery-lightbox'
import { OverlayPhoto } from '#/components/gallery-photo-tile'
import type { OpenPhoto } from '#/components/gallery-photo-tile'
import { LiveGlassSourceProvider } from '#/components/live-glass'
import { IconButton } from '#/components/ui/icon-button'
import { holdPage, overlayLayer } from '#/lib/dialog-layer'
import type { GalleryPhoto } from '#/lib/gallery'
import type { FlightPose } from '#/lib/gallery-flight'
import {
  cornerLags,
  cornerRadius,
  coverCrop,
  diagonal,
  imageAspect,
  quadOf,
  viewportRect,
  wholeImage,
} from '#/lib/gallery-flight-geometry'
import type { Rect } from '#/lib/gallery-flight-geometry'
import { decodedImage, decodedNow } from '#/lib/gallery-images'
import { masonryColumns, tileCells } from '#/lib/gallery-masonry'
import type { PhotoZoomTuning } from '#/lib/gallery-photo-zoom'
import type { GalleryTuning } from '#/lib/gallery-settings'
import { holdLight } from '#/lib/light-hold'
import type { LiveGlassSource } from '#/lib/live-glass-source'
import { fullScaleRect, recedeClass } from '#/lib/page-recede'
import { SEE_MORE_CELL_RADIUS, seeMoreCellRect, seeMoreRestZoom } from '#/lib/see-more-grid'
import { playOpenRun } from '#/lib/sound'
import { cn } from '#/lib/utils'

// The See more tile's photos lead the overlay's columns (useOverlayColumns): the tile is a grid as
// wide as the overlay and as tall, 4x4 or a phone's 2x2, and its cell in row r and column c is row
// tileCells' startRow + r of column c, so its photos fly straight out into their places.

// Overlay photos past this index enter together, so a long list doesn't trail in.
const maxStagger = 12

function enterIndex(index: number): CSSProperties & { '--enter-index': number } {
  return { '--enter-index': Math.min(index, maxStagger) }
}

type Phase = 'opening' | 'open' | 'closing'

type Shown = {
  phase: Phase
  /** Whether the tile's photos fly into the overlay, rather than entering with the rest. */
  flies: boolean
  /** True once the tile's photos have flown out of it, until they land back. */
  lifted: boolean
}

/** The overlay's first `count` cells, in order, once its popup has mounted. */
async function heroCells(
  list: RefObject<HTMLElement | null>,
  count: number,
): Promise<HTMLElement[]> {
  for (let frame = 0; frame < 10; frame += 1) {
    const cells = list.current?.querySelectorAll<HTMLElement>('[data-hero-cell]')
    if (cells?.length === count)
      return [...cells].sort((a, b) => Number(a.dataset.heroCell) - Number(b.dataset.heroCell))
    await new Promise(requestAnimationFrame)
  }
  throw new Error('The See more overlay did not mount')
}

/** A whole photo in its overlay cell, still itself. */
function cellPose(cell: HTMLElement): FlightPose {
  return {
    corners: quadOf(cell.getBoundingClientRect()),
    texels: quadOf(wholeImage),
    radius: cornerRadius(cell),
  }
}

/**
 * How far the tile, its box `rect` wide, magnifies its grid, `columns` square, as it shows it
 * now: a 4x4 grid whole when zoomed out, else at its 2x crop, where the flight's clip (tileClip)
 * hides the outer cells behind the tile's edge; a 2x2 grid always whole.
 */
const tileZoom = (rect: Rect, zoomedOut: boolean, columns: number) =>
  columns === 4 && !zoomedOut ? seeMoreRestZoom(rect.width) : 1

/**
 * Photos of `aspects` in the tile's cells, a grid `columns` square, its box at `rect`, magnified
 * `zoom` times about its middle. Each has turned into the tile's own photo, so the flight's last
 * frame is the tile's.
 */
function tilePoses(aspects: readonly number[], rect: Rect, zoom: number, columns: number) {
  return aspects.map((aspect, index): FlightPose => ({
    corners: quadOf(seeMoreCellRect(rect, index, zoom, columns)),
    texels: quadOf(coverCrop(aspect, 1)),
    radius: SEE_MORE_CELL_RADIUS * zoom,
    blend: 1,
  }))
}

/**
 * The overlay cells that fly back into the tile, by tile cell: in each of the `columns` masonry
 * columns, as many as the tile has rows, from `skip` rows past the first still in view (tileCells'
 * startRow), or its last near its end, into the tile's column. At the top of the overlay these are the tile's
 * own photos; scrolled down, the photos in view fly home and turn into the tile's on the way, so
 * the close starts from what's on screen. A cell whose photo hasn't loaded flies the tile's own
 * photo from its place, and a short column's missing cells fly the tile's own cells.
 */
function closingCells(
  list: HTMLElement,
  columns: number,
  skip: number,
  heroes: readonly HTMLImageElement[],
): { cell: HTMLElement; image: HTMLImageElement }[] {
  const picked: (HTMLElement | undefined)[] = []
  for (const [column, ul] of [...list.children].entries()) {
    const cells = [...ul.querySelectorAll<HTMLElement>('button')]
    const first = cells.findIndex((cell) => cell.getBoundingClientRect().bottom > 0)
    const from = first < 0 ? cells.length : first + skip
    const start = Math.max(0, Math.min(from, cells.length - columns))
    for (let row = 0; row < columns; row += 1) picked[row * columns + column] = cells[start + row]
  }
  return heroes.map((hero, index) => {
    const cell = picked[index]
    const heroIndex = cell?.dataset.heroCell
    const img = cell?.querySelector('img')
    // The 640px file if it is decoded, else whichever file the cell shows.
    const shown = img?.complete && img.naturalWidth > 0 ? img : undefined
    const image =
      heroIndex === undefined
        ? (decodedNow(img?.getAttribute('src') ?? '') ?? shown)
        : heroes[Number(heroIndex)]
    if (cell) return { cell, image: image ?? hero }
    const own = list.querySelector<HTMLElement>(`[data-hero-cell="${index}"]`)
    if (!own) throw new Error(`The See more overlay has no cell ${index}`)
    return { cell: own, image: hero }
  })
}

/**
 * How far the tile's grid has shrunk under a press (SeeMoreTile), where the open takes off from:
 * the press has just lifted as the click opens it, so it is on its way back.
 */
function pressScale(tile: HTMLElement) {
  const pressed = tile.querySelector('[data-see-more-press]')
  const scale = pressed ? Number.parseFloat(getComputedStyle(pressed).scale) : Number.NaN
  return scale > 0 ? scale : 1
}

/** The tile's box, at `rect`, and its corner radius, which the flying cells are clipped to. */
function tileClip(tile: HTMLElement, rect: Rect) {
  return { rect, radius: cornerRadius(tile) }
}

/**
 * Each cell's corner lags, as a single photo's are (cornerLags), led across all the cells: opening,
 * the corner with the farthest to go leads and the grid stretches out; closing, the corner nearest
 * its place in the tile lands first and the far side trails in.
 */
function cellLags(
  from: readonly FlightPose[],
  to: readonly FlightPose[],
  direction: 'open' | 'close',
) {
  const lags = cornerLags(
    from.flatMap((pose) => pose.corners),
    to.flatMap((pose) => pose.corners),
    diagonal(viewportRect()),
    direction === 'open' ? 'farthest' : 'nearest',
  )
  return from.map((_, index) => lags.slice(index * 4, index * 4 + 4))
}

/**
 * Opens and closes the See more overlay. Where WebGPU runs, the tile's photos fly out of its
 * cells into their rows of the masonry columns (tileCells), each corner on its own spring
 * (src/lib/gallery-flight.ts), led as a single photo's are. Closing flies them back into the
 * tile, turning around with their speed if the open is still under way, straight into the cells
 * as it shows them. They are clipped to the tile's rounded edge grown by how far they still are
 * from home, softened by half that, so the outer cells of the 2x crop slide under the tile's rim
 * as they land, and out from under it opening, in one motion. Scrolled down, the photos in view
 * fly home instead and turn into the tile's on the way (closingCells), so however long the list
 * grows, the close starts from what's on screen. Without WebGPU it fades.
 *
 * `photos` are the tile's, in its order, a grid `columns` square; `tileRef` is its grid's box,
 * `zoomedOutRef` whether it shows the whole grid, and `zoomTileRef` zooms it out or in. A close
 * with the pointer over the tile lands in its whole grid and zooms the tile out at once, behind
 * the flight: the tile is hovered once the overlay has gone, too late for the landing. With `scrollsPage` (useOverlayScrollsPage) the
 * page holds still behind the overlay, which the page scrolls, from opening until it has gone.
 * Returns the dialog root's `open`, `onOpenChange` and `onOpenChangeComplete`, `prepare` to warm
 * the photos up on hover, and the overlay's state.
 */
export function useSeeMoreOverlay({
  stage,
  photos,
  columns,
  tileRef,
  zoomedOutRef,
  zoomTileRef,
  scrollsPage,
  landing,
}: {
  stage: FlightStage
  photos: readonly GalleryPhoto[]
  columns: number
  tileRef: RefObject<HTMLElement | null>
  zoomedOutRef: RefObject<boolean>
  zoomTileRef: RefObject<((zoomedOut: boolean) => void) | null>
  scrollsPage: boolean
  /** The close's landing: galleryTuning.landing, or DialKit's on the dev tools. */
  landing: GalleryTuning['landing']
}) {
  const [shown, setShown] = useState<Shown | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  // Bumped by every open and close, so a step still waiting on an earlier one can tell it's stale.
  const flightToken = useRef(0)
  const returnTo = useRef<{ tile: HTMLElement; keyboard: boolean } | null>(null)
  /** Stops the opening run's notes still to come, so a quick close doesn't sound like an open. */
  const stopOpenRun = useRef<(() => void) | null>(null)
  /** Lets the page go (holdPage), once the overlay has left the flow. */
  const releasePage = useRef<(() => void) | null>(null)
  const letPageGo = () => {
    releasePage.current?.()
    releasePage.current = null
  }
  useLayoutEffect(() => letPageGo, [])

  // The light's drift holds still behind the open overlay, until its close starts (light-hold.ts).
  const landed = shown?.phase === 'open'
  useLayoutEffect(() => (landed ? holdLight() : undefined), [landed])

  // The tile stays empty while its photos are out, in flight or in the overlay.
  const tileLifted = shown?.lifted ?? false
  useLayoutEffect(() => {
    const tile = tileLifted ? tileRef.current : null
    tile?.setAttribute('data-lifted', '')
    return () => tile?.removeAttribute('data-lifted')
  }, [tileLifted, tileRef])

  // Where a mouse or pen last was while the overlay is up, from the click that opened it on; none
  // after a touch, which leaves no hover behind, or a key.
  const pointerAt = useRef<{ x: number; y: number } | null>(null)
  const overlayUp = shown !== null
  useEffect(() => {
    if (!overlayUp) return
    const moved = (event: PointerEvent) => {
      pointerAt.current =
        event.pointerType === 'touch' ? null : { x: event.clientX, y: event.clientY }
    }
    window.addEventListener('pointermove', moved, { passive: true })
    return () => window.removeEventListener('pointermove', moved)
  }, [overlayUp])

  // Decodes the photos the open flies and uploads them ahead of it, a frame at a time.
  const prepare = () => {
    Promise.all(photos.map((photo) => decodedImage(photo.small)))
      .then((images) => stage.flightRef.current?.prepareCells(images))
      .catch(() => {})
  }

  const openOverlay = () => {
    const flight = stage.flightRef.current
    const tile = tileRef.current
    const token = ++flightToken.current
    const current = () => flightToken.current === token
    if (!flight || !tile || photos.length !== columns * columns) {
      setShown({ phase: 'open', flies: false, lifted: false })
      return
    }
    // The overlay mounts with the first cells empty, to be filled by the flight.
    setShown({ phase: 'opening', flies: true, lifted: false })
    // The overlay's cells take over from the flight, or replace it if it fails.
    const settle = () => {
      if (!current()) return
      setShown((shown) => (shown ? { ...shown, phase: 'open' } : shown))
      stage.hide(false)
    }
    const tileRect = tile.getBoundingClientRect()
    const from = tilePoses(
      photos.map((photo) => photo.width / photo.height),
      tileRect,
      tileZoom(tileRect, zoomedOutRef.current, columns) * pressScale(tile),
      columns,
    )
    let cells: HTMLElement[] = []
    Promise.all(photos.map((photo) => decodedImage(photo.small)))
      .then(async (images) => {
        cells = await heroCells(listRef, photos.length)
        // Closed before the photos were ready: they never take off.
        if (!current()) return false
        const to = cells.map(cellPose)
        const landing = flight.flyCells({
          photos: images,
          from,
          to,
          lags: cellLags(from, to, 'open'),
          direction: 'open',
          clip: tileClip(tile, tileRect),
        })
        setShown((shown) => (shown && current() ? { ...shown, lifted: true } : shown))
        stage.show()
        return landing
      })
      .then(async (landed) => {
        // Keep the flight's last frame up until the cells can replace it, then swap them in one
        // commit. A flight cut short by a failure gives way to them at once.
        if (landed) {
          const images = cells.flatMap((cell) => [...cell.querySelectorAll('img')])
          await Promise.all(images.map((image) => image.decode().catch(() => {})))
        }
        settle()
      })
      .catch((error) => {
        console.warn('The See more overlay opened without its expand:', error)
        settle()
      })
  }

  /** `voiced` unless the close button asked: it carries its own cue, which bind() plays. */
  const closeOverlay = (voiced = true) => {
    if (!shown || shown.phase === 'closing') return
    stopOpenRun.current?.()
    if (voiced) play('close')
    const flight = stage.flightRef.current
    const tile = tileRef.current
    const token = ++flightToken.current
    const heroes = photos.flatMap((photo) => decodedNow(photo.small) ?? [])
    const list = listRef.current
    // Without the renderer, or before the photos took off, there is nothing to fly back.
    if (
      !flight ||
      !tile ||
      !shown.lifted ||
      !list ||
      heroes.length !== photos.length ||
      list.children.length !== columns
    ) {
      setShown(null)
      return
    }
    // Mid-open, the overlay is at its top, so these are the tile's photos, still in the air, and
    // the flight turns them around where they are (Flight.flyCells).
    const flown = closingCells(list, columns, tileCells(columns).startRow, heroes)
    const sources = flown.map(({ image }) => image)
    const from = flown.map(({ cell }) => cellPose(cell))
    // Where the tile will be once the page behind the overlay has grown back.
    const tileRect = fullScaleRect(tile)
    const aspects = sources.map(imageAspect)
    // Under the pointer, the tile is hovered once the overlay has gone: it shows its whole grid.
    const pointer = pointerAt.current
    const hovered =
      pointer !== null &&
      pointer.x >= tileRect.x &&
      pointer.x <= tileRect.x + tileRect.width &&
      pointer.y >= tileRect.y &&
      pointer.y <= tileRect.y + tileRect.height
    if (hovered && !zoomedOutRef.current) zoomTileRef.current?.(true)
    // The flight lands in the whole grid a little small, and springs on from there into the
    // tile as it shows it, in one motion (Flight.flyCells' `settle`).
    const to = tilePoses(aspects, tileRect, landing.scale, columns)
    const rest = tilePoses(
      aspects,
      tileRect,
      tileZoom(tileRect, zoomedOutRef.current || hovered, columns),
      columns,
    )
    // Measured first: the flown cells leave the overlay as it fades.
    for (const { cell } of flown) cell.setAttribute('data-lifted', '')
    const landed = flight.flyCells({
      photos: sources,
      into: heroes,
      from,
      to,
      lags: cellLags(from, to, 'close'),
      direction: 'close',
      clip: tileClip(tile, tileRect),
      settle: { to: rest, motion: landing.motion, start: landing.start },
      tuning: { close: landing.flight, spread: landing.spread },
    })
    setShown({ ...shown, phase: 'closing', lifted: true })
    stage.show()
    // Landed or not (a lost device ends the flight early), the overlay closes.
    const close = (landed: boolean) => {
      if (flightToken.current !== token) return
      setShown(null)
      // Landed photos fade into the lit tile; ones cut short by a failure just go.
      stage.hide(landed)
    }
    landed.then(close, () => close(false))
  }

  return {
    open: shown !== null,
    onOpenChange: (open: boolean, { reason, event }: Dialog.Root.ChangeEventDetails) => {
      if (open) {
        // A click from the keyboard (Enter or Space) has no click count.
        const keyboard =
          event instanceof KeyboardEvent || (event instanceof MouseEvent && event.detail === 0)
        const pressed = event instanceof MouseEvent && !keyboard
        const touched = event instanceof PointerEvent && event.pointerType === 'touch'
        pointerAt.current = pressed && !touched ? { x: event.clientX, y: event.clientY } : null
        const trigger = tileRef.current?.closest('button')
        returnTo.current = trigger ? { tile: trigger, keyboard } : null
        stopOpenRun.current = playOpenRun()
        // Before the tile is measured: it holds still where it shows, so it measures the same.
        if (scrollsPage && !releasePage.current) releasePage.current = holdPage()
        openOverlay()
      }
      // The tile sits under the overlay once it opens, so a press on it can only be the second
      // click of a double click landing before the overlay did: that opens it, it doesn't close it.
      else if (reason !== 'trigger-press') closeOverlay(reason !== 'close-press')
    },
    /** The page comes back once the overlay has faded out of its flow. */
    onOpenChangeComplete: (open: boolean) => {
      if (!open) letPageGo()
    },
    close: closeOverlay,
    /**
     * For the popup's `finalFocus`: back to the See more tile, as keyboard focus only if a key
     * opened the overlay, since keyboard focus zooms the tile's grid out.
     */
    finalFocus: () => returnFocus(returnTo.current),
    prepare,
    /** The first cells are empty while the flight shows their photos. */
    cellsLifted: shown !== null && shown.phase !== 'open',
    closing: shown?.phase === 'closing',
    /** For GalleryOverlay's `flies`. */
    flies: shown?.flies ?? false,
    /** For GalleryOverlay's `listRef`. */
    listRef,
  }
}

/**
 * The See more overlay: every photo in masonry columns across the viewport. Opening one
 * nests the lightbox in it. Render it inside the dialog root `useSeeMoreOverlay` drives, with
 * that hook's state.
 */
export function GalleryOverlay({
  photos,
  columns,
  scrollsPage,
  photoTuning,
  listRef,
  flies,
  cellsLifted,
  flightAirborne,
  closing,
  onClose,
  onOpenPhoto,
  finalFocus,
}: {
  /** Every photo, the See more tile's among them (tileCells). */
  photos: readonly GalleryPhoto[]
  /** useOverlayColumns'. The See more tile's photos are `columns` squared. */
  columns: number
  /** useOverlayScrollsPage': whether it lies in the page's flow, which the page scrolls. */
  scrollsPage: boolean
  /** Each photo's hover zoom, as the featured photos'. */
  photoTuning: PhotoZoomTuning
  listRef: RefObject<HTMLDivElement | null>
  /** Whether the tile's photos fly in; if not, they enter with the rest. */
  flies: boolean
  cellsLifted: boolean
  /** Whether any flight, this overlay's or a photo's opened from it, is drawn above it. */
  flightAirborne: boolean
  closing: boolean
  onClose: () => void
  onOpenPhoto: OpenPhoto
  /** Where focus goes when it closes (useSeeMoreOverlay's `finalFocus`). */
  finalFocus: () => boolean
}) {
  const tile = tileCells(columns)
  const masonry = masonryColumns(
    photos.map((photo) => photo.height / photo.width),
    columns,
    tile.end,
  )
  const gap = 'gap-1.5 sm:gap-2'
  const popupRef = useRef<HTMLDivElement>(null)
  const glassBackdrop = useOverlayGlassBackdrop(listRef, popupRef)

  return (
    // Portalled to the top of the body (src/lib/dialog-layer.ts), outside main's stacking context,
    // so it covers the Sunlit light and the blind wand. A photo opened from it portals before it, a
    // layer up (z-50).
    <Dialog.Portal container={overlayLayer} className="contents">
      <Dialog.Backdrop className={cn(galleryBackdropClass, 'z-40')}>
        <GalleryBackdropFill closing={closing} />
      </Dialog.Backdrop>
      {/* A click beside the photos closes it, as a click on an open photo closes that: from a
          photo opened in the grid, two clicks lead back to the page. */}
      <Dialog.Popup
        ref={popupRef}
        // The popup, not its first tabbable element: that's the first photo not flying in, further
        // down, or the close button at the end, and focusing either scrolls the list down to it.
        initialFocus={popupRef}
        finalFocus={finalFocus}
        className={cn(
          // On touch screens it lies in the page's flow, and the page scrolls it, so Safari's
          // bars collapse and the photos run under them (src/lib/dialog-layer.ts).
          'z-40 cursor-zoom-out',
          scrollsPage ? 'relative min-h-lvh' : 'fixed inset-0 overflow-y-auto overscroll-contain',
          'transition-opacity duration-300 ease-out outline-none data-ending-style:opacity-0 data-ending-style:duration-200 data-starting-style:opacity-0 motion-reduce:transition-none',
          // Closing, it lets clicks through: a photo opened from it now would fly in a closing dialog.
          closing && 'pointer-events-none opacity-0 duration-200',
        )}
        onClick={(event) => {
          // Not while the tile's photos are still flying in: a second click where See more was
          // would turn them straight back. Escape still can.
          if (cellsLifted) return
          if (event.target instanceof Element && !event.target.closest('button')) onClose()
        }}
      >
        <Dialog.Title className="sr-only">Gallery</Dialog.Title>
        {/* pb-28 lets the last row scroll clear of the close button. */}
        <div className="px-2 pt-2 pb-28 sm:px-4 sm:pt-4">
          {/* Shrinks behind a photo opened from it (src/lib/page-recede.ts). */}
          <div
            ref={listRef}
            data-recede
            data-gallery-set
            className={cn(
              'grid items-start',
              columns === 2 ? 'grid-cols-2' : 'grid-cols-4',
              gap,
              recedeClass,
              // Its photos open only once the tile's have landed, so a click can't cut the flight.
              cellsLifted && 'pointer-events-none',
            )}
          >
            {masonry.map((column) => (
              <ul key={column[0]} className={cn('grid', gap)}>
                {column.map((index) => {
                  const photo = photos[index]
                  const hero = index >= tile.start && index < tile.end
                  const flown = flies && hero
                  // The rest enter in order, the flown photos left out.
                  const enterAt =
                    flies && index >= tile.end ? index - (tile.end - tile.start) : index
                  return (
                    <li
                      key={photo.id}
                      className={cn(
                        !flown && 'animate-enter [--enter-duration:400ms] [--enter-step:30ms]',
                      )}
                      style={flown ? undefined : enterIndex(enterAt)}
                    >
                      <OverlayPhoto
                        photo={photo}
                        tuning={photoTuning}
                        // The tile's photos land here straight away.
                        eager={hero}
                        sizes={`${100 / columns}vw`}
                        heroCell={hero ? index - tile.start : undefined}
                        className={cn(flown && cellsLifted && 'invisible')}
                        onOpen={onOpenPhoto}
                      />
                    </li>
                  )
                })}
              </ul>
            ))}
          </div>
        </div>
        {/* Floats over the photos, which scroll under it. A flight draws above the whole dialog
            (z-60), so the button would sit under the flying photos and pop in front as they land:
            it waits out every flight and enters once they have handed over. */}
        <div
          className={cn(
            'fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2',
            floatingControlClass(cellsLifted || flightAirborne),
          )}
        >
          {/* Live glass refracts the photos scrolling under it. */}
          <LiveGlassSourceProvider source={glassBackdrop}>
            <Dialog.Close
              render={
                <IconButton aria-label="Close gallery" size="4xl" glass="live" data-cuelume-close />
              }
            >
              <IconX aria-hidden="true" />
            </Dialog.Close>
          </LiveGlassSourceProvider>
        </div>
      </Dialog.Popup>
    </Dialog.Portal>
  )
}

/**
 * What the close button's live glass sees: the overlay's photos near it, on the dialog's
 * backdrop, read as --surface-1 (the backdrop is that colour at 80% over the blurred page).
 * A photo lifted out for a flight is left out, as it is hidden.
 */
function useOverlayGlassBackdrop(
  listRef: RefObject<HTMLDivElement | null>,
  popupRef: RefObject<HTMLDivElement | null>,
): LiveGlassSource {
  return useMemo(
    () => ({
      scene(near) {
        const photos = []
        for (const image of listRef.current?.querySelectorAll('img') ?? []) {
          if (image.closest('[data-lifted]')) continue
          const rect = image.getBoundingClientRect()
          if (
            rect.right < near.left ||
            rect.left > near.right ||
            rect.bottom < near.top ||
            rect.top > near.bottom
          )
            continue
          photos.push({ image, rect, radius: 8 /* rounded-lg */ })
        }
        const background = getComputedStyle(document.documentElement)
          .getPropertyValue('--surface-1')
          .trim()
        return { background: background || 'white', photos }
      },
      // The popup scrolls, or on touch screens the page.
      subscribe(wake) {
        const popup = popupRef.current
        const scrolled = () => wake({ scrolled: true })
        popup?.addEventListener('scroll', scrolled, { passive: true })
        window.addEventListener('scroll', scrolled, { passive: true })
        return () => {
          popup?.removeEventListener('scroll', scrolled)
          window.removeEventListener('scroll', scrolled)
        }
      },
    }),
    [listRef, popupRef],
  )
}
