// Clarus the dogcow as the Macintosh drew her, one cell a pixel: black on white vinyl, die-cut
// close. The pixel Clarus of WWDC25's sticker set, redrawn by hand for this page from Apple's
// pictures of it; no Apple artwork file is used.

/**
 * Clarus, a row of the grid per string: `#` black, `o` white, `.` the cut-away. The white is a
 * cell wider than the black all round, as the sticker's vinyl is.
 */
const grid = [
  '......oooo..ooooo',
  '.....oo##oooo###o',
  '.....o#oo#oo#oo#o.....................ooo',
  '.....o#oo###ooo#o.....................o#oo',
  '.....o#oooooo##oo.....................o##o',
  '....oo#oooooo##o.....................oo##o',
  '...oo#ooo#ooo##o....................oo#o#o',
  '.ooo#oooooooo##oo.................ooo#oo#o',
  'oo##ooooooooooo#ooo..............oo##ooo#o',
  'o#oooooooooooooo##o..............o#ooooo#o',
  'o#oooooooooooooo##oooooooooooooooo#ooooo#o',
  'o#oooooooooooooooo################ooooo#oo',
  'oo########oooooooooooo##########oooooo#oo',
  '.ooooooooo#oooooooooooo#########oooooo#o',
  '.........o#oooooooooooooo#####ooooooo#oo',
  '.........o#oooooooooooooo#####ooooooo#o',
  '.........oo##oooooooooooooooooooooooo#o',
  '..........o####oooooooooooooooooooooo#o',
  '..........o####oooooooooooooooooooooo#o',
  '..........o####oooooooooooooooooooooo#oo',
  '..........o####oooooooooooooooooooooo#oo',
  '..........o##ooooooooooooooooooooooooo#o',
  '..........o#oooo################oooooo#o',
  '..........o#oooo#ooooooooooooooo#ooooo#o',
  '..........o#oooo#o.............o#ooooo#o',
  '..........o#oooo#o.............oo#oooo#o',
  '..........o#oooo#o..............o#oooo#o',
  '.........oo#oooo#o.............oo#oooo#o',
  '.........o#oooo#oo.............o#oooo#oo',
  '........oo#oooo#o............ooo#oooo#o',
  '........o#ooo##oo............o##ooo##oo',
  '........oo###ooo.............ooo###ooo',
  '.........ooooo.................ooooo',
]

/** One path of whole cells, a run of like cells in a row at a time. */
function cells(kinds: string) {
  let d = ''
  for (const [y, row] of grid.entries()) {
    let x = 0
    while (x < row.length) {
      if (!kinds.includes(row[x] ?? '.')) {
        x += 1
        continue
      }
      const from = x
      while (x < row.length && kinds.includes(row[x] ?? '.')) x += 1
      d += `M${from} ${y}h${x - from}v1h${from - x}z`
    }
  }
  return d
}
const vinyl = cells('o#')
const ink = cells('#')
const COLUMNS = Math.max(...grid.map((row) => row.length))
/** How far the cut's rounded corners reach past the white cells. */
const CUT = 0.6

/** Clarus the dogcow on white vinyl, `width` em wide. */
export function ClarusSticker({ width, className }: { width: number; className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${COLUMNS} ${grid.length}`}
      aria-hidden="true"
      className={className}
      style={{ width: `${width}em`, overflow: 'visible' }}
    >
      {/* Its vinyl, the cut rounding the corners of the cells. */}
      <path d={vinyl} fill="#fff" stroke="#fff" strokeWidth={CUT * 2} strokeLinejoin="round" />
      <path d={ink} fill="#0b0b0c" />
    </svg>
  )
}
