// Fluid Functionalism registry copies (`bunx shadcn add @fluid/...`). vite.config.ts relaxes lint
// rules for them. The CSS @source lists, doctor.config.json and .fallowrc.json can't import
// this, so fluid-registry-files.test.ts checks that they name the same files.
export const fluidRegistryFiles = [
  'src/components/fluid-hover-highlight.tsx',
  'src/components/ui/badge.tsx',
  'src/components/ui/button.tsx',
  'src/components/ui/checkbox.tsx',
  'src/components/ui/field.tsx',
  'src/components/ui/input.tsx',
  'src/components/ui/radio-group.tsx',
  'src/components/ui/scroll-area.tsx',
  'src/components/ui/sidebar.tsx',
  'src/components/ui/sidebar-core.tsx',
  'src/components/ui/sidebar-menu.tsx',
  'src/components/ui/slider.tsx',
  'src/components/ui/switch.tsx',
  'src/components/ui/tabs.tsx',
  'src/components/ui/textarea.tsx',
  'src/components/ui/tooltip.tsx',
  'src/hooks/use-fluid-hover.ts',
  'src/hooks/use-touch-primary.tsx',
  'src/lib/font-weight.ts',
  'src/lib/icon-context.tsx',
  'src/lib/key-cap.tsx',
  'src/lib/omit.ts',
  'src/lib/shape-context.tsx',
  'src/lib/size-context.tsx',
  'src/lib/springs.ts',
  'src/lib/type-scale.ts',
]

// The registry files a production page renders (the doohickey figures' controls are FF's Button
// and Tabs),
// with what they render: src/styles.css scans these and excludes the rest.
export const productionFluidFiles = [
  'src/components/ui/button.tsx',
  'src/components/ui/tabs.tsx',
  'src/hooks/use-fluid-hover.ts',
  'src/lib/key-cap.tsx',
  'src/lib/shape-context.tsx',
  'src/lib/size-context.tsx',
]
