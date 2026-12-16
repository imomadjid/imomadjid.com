import type { ReactNode, SVGProps } from 'react'

// The site's Fill Duo icons (the duotone-icons skill, imomadjid/duotone-icons): an 18 px grid,
// 1.5 lines with round caps, main shapes inset 1.75, drawn with the skill's stroke shortcut.
export type DuoIconProps = Omit<SVGProps<SVGSVGElement>, 'children'>

export const stroke = {
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  fill: 'none',
} as const

// Bodies are a single 0.4-opacity layer (group opacity avoids fill/stroke overlap); details are
// solid primary on top.
export const tint = { opacity: 0.4 } as const
export const body = { ...stroke, fill: 'currentColor' } as const

export function DuoIcon(props: DuoIconProps & { children: ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 18 18"
      width={18}
      height={18}
      aria-hidden="true"
      {...props}
    />
  )
}
