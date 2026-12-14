import { DialRoot } from 'dialkit'

import { useTheme } from '#/lib/theme'

import dialkitCss from 'dialkit/styles.css?url'

/**
 * DialKit's panel and its styles, for every panel on the homepage (the Gallery's "See more close",
 * the Sunlit "Glass light"): only on the dev tools. dev.imomadjid.com is a production build, so it
 * asks for it.
 */
export function DevDialRoot() {
  return (
    <>
      <link rel="stylesheet" href={dialkitCss} precedence="default" />
      <DialRoot theme={useTheme()} defaultOpen={false} productionEnabled />
    </>
  )
}
