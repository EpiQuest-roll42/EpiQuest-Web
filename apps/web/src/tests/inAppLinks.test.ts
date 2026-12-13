import { afterEach, describe, expect, it } from 'vitest';
import { inAppPath } from '../app/inAppLinks';

const CURRENT = new URL('http://localhost/personnages/mira') as unknown as Location;

function clickOn(markup: string, init: MouseEventInit = {}): MouseEvent {
  document.body.innerHTML = markup;
  const target = document.querySelector('[data-target]') ?? document.body;
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init });
  Object.defineProperty(event, 'target', { value: target });
  return event;
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('inAppPath', () => {
  it('keeps a link of the application in the router, with its query and fragment', () => {
    expect(
      inAppPath(clickOn('<a data-target href="/personnages/mira/niveau-superieur">x</a>'), CURRENT),
    ).toBe('/personnages/mira/niveau-superieur');
    expect(inAppPath(clickOn('<a data-target href="/bestiaire?q=loup#fiche">x</a>'), CURRENT)).toBe(
      '/bestiaire?q=loup#fiche',
    );
  });

  it('finds the link around the clicked icon or text', () => {
    expect(
      inAppPath(
        clickOn('<a href="/campagnes"><svg><path data-target /></svg> Campagnes</a>'),
        CURRENT,
      ),
    ).toBe('/campagnes');
  });

  it('lets the browser open a new tab, a download, another site or an external link', () => {
    const link = '<a data-target href="/campagnes">x</a>';
    expect(inAppPath(clickOn(link, { ctrlKey: true }), CURRENT)).toBeNull();
    expect(inAppPath(clickOn(link, { metaKey: true }), CURRENT)).toBeNull();
    expect(inAppPath(clickOn(link, { shiftKey: true }), CURRENT)).toBeNull();
    expect(inAppPath(clickOn(link, { button: 1 }), CURRENT)).toBeNull();
    expect(
      inAppPath(clickOn('<a data-target href="/fiche.json" download>x</a>'), CURRENT),
    ).toBeNull();
    expect(
      inAppPath(clickOn('<a data-target href="/campagnes" target="_blank">x</a>'), CURRENT),
    ).toBeNull();
    expect(
      inAppPath(clickOn('<a data-target href="https://example.test/">x</a>'), CURRENT),
    ).toBeNull();
    expect(
      inAppPath(clickOn('<a data-target rel="external" href="/api/docs">x</a>'), CURRENT),
    ).toBeNull();
  });

  it('leaves a fragment of the same page and a click already handled to the page', () => {
    expect(
      inAppPath(clickOn('<a data-target href="#contenu-principal">x</a>'), CURRENT),
    ).toBeNull();
    const handled = clickOn('<a data-target href="/campagnes">x</a>');
    handled.preventDefault();
    expect(inAppPath(handled, CURRENT)).toBeNull();
  });

  it('ignores a click outside a link or on an anchor without href', () => {
    expect(inAppPath(clickOn('<button data-target>x</button>'), CURRENT)).toBeNull();
    expect(inAppPath(clickOn('<a data-target>x</a>'), CURRENT)).toBeNull();
  });
});
