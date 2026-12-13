export function inAppPath(event: MouseEvent, current: Location): string | null {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    !(event.target instanceof Element)
  ) {
    return null;
  }
  const anchor = event.target.closest('a');
  if (
    anchor === null ||
    !anchor.hasAttribute('href') ||
    anchor.hasAttribute('download') ||
    (anchor.target !== '' && anchor.target !== '_self') ||
    anchor.relList.contains('external')
  ) {
    return null;
  }
  const url = new URL(anchor.getAttribute('href') ?? '', current.href);
  if (url.origin !== current.origin) {
    return null;
  }
  if (url.pathname === current.pathname && url.search === current.search && url.hash !== '') {
    return null;
  }
  return `${url.pathname}${url.search}${url.hash}`;
}
