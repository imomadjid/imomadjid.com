/**
 * What the readers (`readers.ts`) need of a docs page: its tables, lists and headings, from
 * Markdown or from the HTML some pages put in it, with the formatting that comes and goes
 * (backticks, bold, links, footnotes) taken off, so only a change of what's said matters.
 */

/** Text without its formatting. */
export const plain = (text: string) =>
  text
    .replace(/<[^>]*>/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[`*“”"\\]/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

export type Table = { heading: string; head: readonly string[]; rows: readonly string[][] }

const headingOf = (line: string) => /^#{1,6}\s+(.+?)(?:\s*\{#[^}]*\})?\s*$/.exec(line)?.[1]

/** An HTML table's rows of cells. */
const htmlRows = (html: string) =>
  Array.from(html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi), ([, row]) =>
    Array.from(row.matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi), ([, cell]) => plain(cell)),
  ).filter((row) => row.length > 0)

const pipeCells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/(?<!\\)\|/)
    .map(plain)

/** Every table in the page, its first row as its head, under the heading it follows. */
export function tablesOf(page: string): Table[] {
  const tables: Table[] = []
  let heading = ''
  let rows: string[][] = []
  const close = () => {
    const [head, ...body] = rows
    if (body.length > 0) tables.push({ heading, head, rows: body })
    rows = []
  }
  // HTML tables on a line of their own first, so both kinds are met in the page's order.
  const lines = page
    .replace(/<table\b[\s\S]*?<\/table>/gi, (html) => `\n\u0000${html.replace(/\n/g, ' ')}\n`)
    .split('\n')
  for (const line of lines) {
    if (line.startsWith('\u0000')) {
      close()
      rows = htmlRows(line)
      close()
    } else if (/^\s*\|/.test(line) || (rows.length > 0 && line.includes('|'))) {
      if (!/^[\s|:-]+$/.test(line)) rows.push(pipeCells(line))
    } else {
      close()
      heading = headingOf(line) ?? heading
    }
  }
  close()
  return tables
}

/** Where the column headed by `word` is, wherever it has been moved to; -1 if there is none. */
export const columnOf = (table: Table, word: RegExp) =>
  table.head.findIndex((cell) => word.test(cell))

export type Item = { heading: string; text: string }

/** Every list item in the page, by the heading it's under. */
export function itemsIn(page: string): Item[] {
  const items: Item[] = []
  let heading = ''
  for (const line of page.split('\n')) {
    heading = headingOf(line) ?? heading
    const item = /^\s*(?:[-*+•]|\d+\.)\s+(.+)$/.exec(line)?.[1]
    if (item) items.push({ heading, text: item })
  }
  return items
}

/** A page served as HTML, as the Markdown the readers know: its headings, list items and links. */
export function fromHtml(page: string) {
  if (!/^\s*(?:<!doctype html|<html)/i.test(page)) return page
  return page
    .replace(/<(script|style|svg|head)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<a\b[^>]*\bhref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)')
    .replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_, level: string, text: string) => {
      return `\n\n${'#'.repeat(Number(level))} ${plain(text)}\n\n`
    })
    .replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_, text: string) => {
      return `\n- ${text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')}\n`
    })
    .replace(/<\/?(?:p|div|br|section)\b[^>]*>/gi, '\n\n')
    .replace(/<(?!\/?(?:table|t[hdr]|thead|tbody)\b)[^>]*>/gi, '')
}
