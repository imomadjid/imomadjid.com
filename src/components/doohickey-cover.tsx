import { BackLabel, backClass, DoohickeyContents } from '#/components/doohickey-contents'
import { SampleButton } from '#/components/doohickey-sample'
import { doohickeyById } from '#/lib/doohickeys'

/**
 * The open card as a visit straight to /doohickeys/<id> first paints it, from the server's HTML,
 * before the open view's code has loaded: the page's colour over the whole page, the open card's
 * glass at its place with what it holds, and its name. Without it the homepage showed first and the
 * open card popped in over it. Its boxes mirror `wideRect` in src/lib/doohickey-flight.ts (24 px
 * in, 48 px from 640 px, past the contents from 1024 px; below the 56 px swipe strip on a touch screen; half the screen tall), so
 * the view takes over from it without a jump; the view hides it as it mounts (`setRoot`), and it
 * stays hidden for the rest of the visit.
 */
export function DoohickeyCover({ id }: { id: string }) {
  const doohickey = doohickeyById(id)
  return (
    <div data-doohickey-cover aria-hidden="true" inert className="fixed inset-0 z-50 bg-surface-1">
      <DoohickeyContents
        back={
          <span className={backClass}>
            <BackLabel />
          </span>
        }
      />
      <div className="absolute top-6 right-6 left-6 h-[50dvh] sm:top-12 sm:right-12 sm:left-12 lg:left-48 pointer-coarse:top-14 sm:pointer-coarse:top-14">
        <div className="absolute inset-0 flex items-center justify-center rounded-[32px] glass-surface shadow-glass dark:bg-black/60">
          {doohickey?.sample === 'button' && <SampleButton inCard />}
        </div>
        <p className="absolute top-full left-0 pt-3 text-sm font-medium text-neutral-900 dark:text-neutral-100">
          {doohickey?.name}
        </p>
      </div>
    </div>
  )
}
