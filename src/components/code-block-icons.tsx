import { type DuoIconProps, DuoIcon, body, stroke, tint } from './duo-icon'

/** Two sheets: the front one the body, the back one's corner a solid line stopping 1 short of it. */
export function CopyDuoIcon(props: DuoIconProps) {
  return (
    <DuoIcon {...props}>
      <g {...tint}>
        <rect x="6.75" y="6.75" width="9.5" height="9.5" rx="2" {...body} />
      </g>
      <path
        d="M4.25 11.25H3.75C2.645 11.25 1.75 10.355 1.75 9.25V3.75C1.75 2.645 2.645 1.75 3.75 1.75H9.25C10.355 1.75 11.25 2.645 11.25 3.75V4.25"
        {...stroke}
      />
    </DuoIcon>
  )
}

/** Copied: a check on a round body. */
export function CopiedDuoIcon(props: DuoIconProps) {
  return (
    <DuoIcon {...props}>
      <g {...tint}>
        <circle cx="9" cy="9" r="7.25" {...body} />
      </g>
      <path d="M5.75 9.25L7.75 11.25L12.25 6.75" {...stroke} />
    </DuoIcon>
  )
}
