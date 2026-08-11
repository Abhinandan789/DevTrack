/** Page numbers for the pager, with ellipses when the range is large. */
export function getPaginationItems(
  current: number,
  total: number,
): Array<number | "ellipsis"> {
  if (total <= 1) {
    return [];
  }

  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }

  const safeCurrent = Math.min(Math.max(1, current), total);
  const candidates = new Set([
    1,
    total,
    safeCurrent - 2,
    safeCurrent - 1,
    safeCurrent,
    safeCurrent + 1,
    safeCurrent + 2,
  ]);
  const pages = [...candidates]
    .filter((page) => page >= 1 && page <= total)
    .sort((left, right) => left - right);

  const items: Array<number | "ellipsis"> = [];
  let previous = 0;

  for (const page of pages) {
    if (page - previous > 1) {
      items.push("ellipsis");
    }
    items.push(page);
    previous = page;
  }

  return items;
}

/** Clamps a page number into the valid range, defaulting to 1 for garbage. */
export function clampPage(page: number, totalPages: number) {
  if (!Number.isFinite(page)) {
    return 1;
  }

  return Math.min(Math.max(1, page), Math.max(1, totalPages));
}
