import { ArrowRight, Plus, Settings } from 'lucide-react'

import { Button } from '#/components/ui/button'
import { cn } from '#/lib/utils'

export function GlassFixture() {
  return (
    <div className="max-w-5xl space-y-14">
      <header className="space-y-1">
        <h1 className="text-display font-medium">Glass</h1>
        <p className="text-body text-muted-foreground">
          The Button glass prop. Static glass is matched against iOS 27 simulator captures of
          untinted .regular glass; live glass (backdrop refraction) has its own lab at
          /dev/live-glass.
        </p>
      </header>

      <section className="space-y-5">
        <h2 className="border-b border-border pb-2 text-title font-medium">Reference match</h2>
        <p className="text-body text-muted-foreground">
          Frames matching the simulator captures from tools/glass-tints (capture.sh with the plain
          swatch): 393 × 108 on white, #f2f1f6, #1c1c1e and black, with the glass at the iOS tab bar
          geometry (352.033 × 63.1 at 20.483, 23.85). plainfit.py scores the same tokens against
          them; the <code>dark</code> class on the last two applies the dark glass tokens.
        </p>
        <div className="flex flex-wrap gap-6">
          {tintBackdrops.map((backdrop) => (
            <div
              key={backdrop.name}
              data-glass-capture={backdrop.name}
              inert
              className={cn('relative h-[108px] w-[393px]', backdrop.className)}
            >
              <Button
                glass="static"
                aria-label="Glass reference surface"
                className="absolute top-[23.85px] left-[20.483px] h-[63.1px] w-[352.033px] rounded-full p-0"
              />
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-5">
        <h2 className="border-b border-border pb-2 text-title font-medium">Tinted reference</h2>
        <p className="text-body text-muted-foreground">
          tint-* over static glass, in the geometry of the iOS 27 simulator captures from
          tools/glass-tints (capture.sh, effect style). Each frame's top-left pixel is a magenta
          marker for locating it in 3x headless captures.
        </p>
        <div className="flex flex-wrap gap-6">
          {tintBackdrops.map((backdrop) => (
            <div key={backdrop.name} className="space-y-1">
              <p className="text-caption text-muted-foreground">{backdrop.name}</p>
              {tintSwatches.map((swatch) => (
                <div
                  key={swatch.name}
                  data-tint-capture={`${backdrop.name}-${swatch.name}`}
                  inert
                  className={cn('relative h-[108px] w-[393px]', backdrop.className)}
                >
                  <span className="absolute top-0 left-0 size-px bg-[rgb(255_0_255)]" />
                  <Button
                    glass="static"
                    aria-label={`${swatch.name} tinted glass`}
                    className={cn(
                      'absolute top-[23.85px] left-[20.483px] h-[63.1px] w-[352.033px] rounded-full p-0',
                      swatch.full,
                    )}
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-5">
        <h2 className="border-b border-border pb-2 text-title font-medium">Tint amount</h2>
        <p className="text-body text-muted-foreground">
          After iOS 27's Tint Amount slider (Settings, Appearance, Liquid Glass), from Clear (0%) to
          Tinted (100%), in the geometry of the reference frames above; 50 is the default glass.
          Most of it shows over content: glass-0 and glass-25 frost less and, in light, let more
          through, and glass-75 and glass-100 turn it more opaque. On white a near-white fill looks
          the same at any opacity, so light barely moves here.
        </p>
        <div className="flex flex-wrap gap-6">
          {tintBackdrops.map((backdrop) => (
            <div key={backdrop.name} className="space-y-1">
              <p className="text-caption text-muted-foreground">{backdrop.name}</p>
              {tintAmounts.map((amount) => (
                <div
                  key={amount.name}
                  data-glass-amount-capture={`${backdrop.name}-${amount.name}`}
                  inert
                  className={cn(
                    'relative h-[108px] w-[393px]',
                    backdrop.className,
                    amount.className,
                  )}
                >
                  <Button
                    glass="static"
                    aria-label={`Glass at tint amount ${amount.name}`}
                    className="absolute top-[23.85px] left-[20.483px] h-[63.1px] w-[352.033px] rounded-full p-0"
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-[url(/og.jpg)] bg-cover bg-center p-6">
          {tintAmounts.map((amount) => (
            <Button
              key={amount.name}
              glass="static"
              className={cn('rounded-full', amount.className)}
            >
              {amount.name}
            </Button>
          ))}
        </div>
      </section>

      <section className="space-y-5">
        <h2 className="border-b border-border pb-2 text-title font-medium">Tinted buttons</h2>
        <p className="text-body text-muted-foreground">
          The same tint-* class with glass on and off, at a strong and a light palette step.
        </p>
        <div className="grid gap-6 md:grid-cols-2">
          {[
            'bg-white',
            'bg-surface-1',
            'bg-[linear-gradient(120deg,#f97316,#ec4899_45%,#6366f1)]',
          ].map((backdrop) => (
            <div key={backdrop} className={cn('space-y-3 rounded-xl p-6', backdrop)}>
              {tintSwatches.map((swatch) => (
                <div key={swatch.name} className="flex flex-wrap items-center gap-3">
                  <Button glass="static" className={cn('rounded-full', swatch.full)}>
                    Glass
                  </Button>
                  <Button glass="static" className={cn('rounded-full', swatch.light)}>
                    Glass light
                  </Button>
                  <Button className={cn('rounded-full', swatch.full)}>Solid</Button>
                  <Button className={cn('rounded-full', swatch.light)}>Solid light</Button>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-5">
        <h2 className="border-b border-border pb-2 text-title font-medium">Static glass buttons</h2>
        <div className="grid gap-6 md:grid-cols-2">
          <GlassRow backdrop="bg-white" label="On white" />
          <GlassRow backdrop="bg-surface-1" label="On page background" />
          <GlassRow
            backdrop="bg-[linear-gradient(120deg,#f97316,#ec4899_45%,#6366f1)]"
            label="On color"
          />
          <GlassRow backdrop="bg-[url(/og.jpg)] bg-cover bg-center" label="On an image" />
        </div>
      </section>
    </div>
  )
}

function GlassRow({ backdrop, label }: { backdrop: string; label: string }) {
  return (
    <figure className="space-y-2">
      <div className={`flex flex-wrap items-center gap-3 rounded-xl p-6 ${backdrop}`}>
        <Button glass="static" className="rounded-full">
          Glass
        </Button>
        <Button glass="static" leadingIcon={Plus} className="rounded-full">
          New
        </Button>
        <Button glass="static" trailingIcon={ArrowRight} size="compact" className="rounded-full">
          Next
        </Button>
        <Button glass="static" size="icon" aria-label="Settings" className="rounded-full">
          <Settings />
        </Button>
      </div>
      <figcaption className="text-caption text-muted-foreground">{label}</figcaption>
    </figure>
  )
}

// Literal classes so Tailwind emits them; order matches the simulator capture order.
const tintSwatches = [
  { name: 'red-500', full: 'tint-red-500', light: 'tint-red-100' },
  { name: 'amber-500', full: 'tint-amber-500', light: 'tint-amber-100' },
  { name: 'green-500', full: 'tint-green-500', light: 'tint-green-100' },
  { name: 'blue-600', full: 'tint-blue-600', light: 'tint-blue-100' },
]

// Tint amounts as iOS's slider sets them, Clear (0) to Tinted (100), default 50.
const tintAmounts = [
  { name: '0', className: 'glass-0' },
  { name: '25', className: 'glass-25' },
  { name: '50', className: '' },
  { name: '75', className: 'glass-75' },
  { name: '100', className: 'glass-100' },
]

const tintBackdrops = [
  { name: 'white', className: 'bg-white' },
  { name: 'grey', className: 'bg-[rgb(242_241_246)]' },
  { name: 'dark', className: 'dark bg-[rgb(28_28_30)]' },
  { name: 'black', className: 'dark bg-black' },
]
