import {
  Aperture,
  Blocks,
  BookOpen,
  Clapperboard,
  Component,
  GlassWater,
  Grid2x2,
  Image,
  Layers,
  LayoutGrid,
  MapPin,
  MousePointer2,
  Moon,
  PenLine,
  Sparkles,
  Stamp,
} from 'lucide-react'

// Single source for the /dev sidebar and the overview page.
export const devPages = [
  {
    to: '/dev',
    label: 'Overview',
    icon: LayoutGrid,
    description: 'Index of the local test pages.',
  },
  {
    to: '/dev/about-parts',
    label: 'About parts',
    icon: Blocks,
    description: "The About section's treatments as production builds them, in light and dark.",
  },
  {
    to: '/dev/components',
    label: 'Components',
    icon: Component,
    description: 'Every installed Fluid Functionalism atom in each variant, size, and state.',
  },
  {
    to: '/dev/gallery-warp',
    label: 'Gallery warp',
    icon: Grid2x2,
    description: "Tune the See more tile's WebGPU warp, which zooms from the middle out.",
  },
  {
    to: '/dev/glass',
    label: 'Glass',
    icon: GlassWater,
    description: 'Static liquid glass on Button, matched against iOS 27 simulator captures.',
  },
  {
    to: '/dev/postmark-footer',
    label: 'Postmark footer',
    icon: BookOpen,
    description:
      "The pile of visitors' postmarks at the foot of the homepage, filled with made-up visitors.",
  },
  {
    to: '/dev/inline',
    label: 'Inline lab',
    icon: Sparkles,
    description: 'Ideas for lively inline elements in the About section, to love or nope.',
  },
  {
    to: '/dev/live-glass',
    label: 'Live glass',
    icon: Aperture,
    description: 'WebGPU liquid glass that refracts its backdrop, fitted to iOS 27 captures.',
  },
  {
    to: '/dev/model-picker-trace',
    label: 'Model picker trace',
    icon: MousePointer2,
    description:
      "The model picker with live graphs of the trackpad's wheel events and what its wheels made of them.",
  },
  {
    to: '/dev/model-picker-video',
    label: 'Model picker video',
    icon: Clapperboard,
    description:
      'A choreographed, looping demo of the model picker with a macOS pointer, recorded by tools/model-picker-video.',
  },
  {
    to: '/dev/og',
    label: 'Social card',
    icon: Image,
    description: 'The Open Graph image: the Sunlit wall with the logo, captured by tools/og.',
  },
  {
    to: '/dev/og-doohickey',
    label: 'Doohickey social card',
    icon: Image,
    description:
      "A doohickey's Open Graph image: its card and name in the sunlight, captured by tools/og.",
  },
  {
    to: '/dev/postmarks',
    label: 'Postmarks',
    icon: MapPin,
    description:
      'Passport-style postmarks for the postmark footer, one design per place and a print per visitor.',
  },
  {
    to: '/dev/sleep',
    label: 'Sleep',
    icon: Moon,
    description: "The avatar in Sleep Focus: breaths of Z's, in slow motion, with their paths.",
  },
  {
    to: '/dev/stamps',
    label: 'Stamps',
    icon: Stamp,
    description: "Pick the postmark footer's stamps from what Wikimedia Commons lists per country.",
  },
  {
    to: '/dev/story',
    label: 'Story',
    icon: Clapperboard,
    description: 'The Sunlit wall in portrait, from day to night, recorded by tools/story.',
  },
  {
    to: '/dev/surfaces',
    label: 'Surfaces',
    icon: Layers,
    description: 'The eight-level surface and shadow ladder, with nested elevation.',
  },
  {
    to: '/dev/writing-blocks',
    label: 'Writing blocks',
    icon: PenLine,
    description:
      "Every kind of block a doohickey's essay could use, each with a proposed rule, to pick from.",
  },
] as const
