import ipad from '#/assets/about/academy/ipad-pro-landscape.webp'
import iphone from '#/assets/about/academy/iphone-18-pro-burgundy.webp'
import duoDark from '#/assets/about/academy/iphone-duo-outer-dark.webp'
import duoLight from '#/assets/about/academy/iphone-duo-outer-light.webp'
import macbook from '#/assets/about/academy/macbook-pro-proled.webp'
import type { Wallpaper } from '#/lib/about/academy-devices'

// The devices' wallpapers, a few hundred bytes each, sized to cover each screen at 3x. The
// drawing imports this module once it is in view, so they stay out of the page's first load.

const wallpapers = { iphone, duoLight, duoDark, ipad, macbook } satisfies Record<Wallpaper, string>

export default wallpapers
