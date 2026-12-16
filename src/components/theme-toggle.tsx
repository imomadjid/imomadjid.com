import { iconSwap } from '#/lib/icon-swap'
import { getThemeSnapshot, setTheme, useTheme } from '#/lib/theme'
import { cn } from '#/lib/utils'

import { MonitorDuoIcon, MoonDuoIcon, SunDuoIcon } from './theme-icons'
import { IconButton } from './ui/icon-button'

const themes = {
  system: {
    icon: MonitorDuoIcon,
    label: 'System',
    next: 'light',
    className:
      'in-data-[theme=system]:scale-100 in-data-[theme=system]:opacity-100 in-data-[theme=system]:blur-none',
  },
  light: {
    icon: SunDuoIcon,
    label: 'Light',
    next: 'dark',
    className:
      'in-data-[theme=light]:scale-100 in-data-[theme=light]:opacity-100 in-data-[theme=light]:blur-none',
  },
  dark: {
    icon: MoonDuoIcon,
    label: 'Dark',
    next: 'system',
    className:
      'in-data-[theme=dark]:scale-100 in-data-[theme=dark]:opacity-100 in-data-[theme=dark]:blur-none',
  },
} as const

// The icon on show follows the document's theme attribute, not React state, so the server's HTML
// shows the right one before hydration: `iconShown` (#/lib/icon-swap) under each theme's variant.
export function ThemeToggle() {
  const current = themes[useTheme()]
  const label = `Theme: ${current.label}. Switch to ${themes[current.next].label}`

  return (
    <IconButton
      data-cuelume-toggle
      aria-label={label}
      title={label}
      onClick={() => {
        const next = themes[getThemeSnapshot()].next
        setTheme(next)
      }}
    >
      <span
        data-theme-icons
        aria-hidden="true"
        className="relative grid size-[18px] place-items-center"
      >
        {Object.entries(themes).map(([mode, { icon: Icon, className }]) => (
          <span key={mode} data-theme-icon={mode} className={cn(iconSwap, className)}>
            <Icon />
          </span>
        ))}
      </span>
    </IconButton>
  )
}
