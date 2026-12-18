/**
 * The pixels one unit of a wheel event's delta stands for: a line is 16 px, as browsers take it,
 * and a page is `page` (the scroller's own size along the scroll).
 */
export const wheelUnit = (event: WheelEvent, page: number) =>
  event.deltaMode === WheelEvent.DOM_DELTA_LINE
    ? 16
    : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
      ? page
      : 1
