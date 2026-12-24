import { useEffect } from 'react';

/** Give the browser bars the color of the scene. Put the old colors back when the page closes. */
export function useBrowserColor(color: string) {
  useEffect(() => {
    const meta = document.querySelector('#site-theme-color');
    const metaBefore = meta?.getAttribute('content');
    // iOS Safari reads the background of the page. Other browsers read the meta element.
    const pages = [document.documentElement, document.body];
    const pagesBefore = pages.map((page) => page.style.backgroundColor);

    meta?.setAttribute('content', color);
    for (const page of pages) page.style.backgroundColor = color;
    return () => {
      if (metaBefore) meta?.setAttribute('content', metaBefore);
      pages.forEach((page, i) => { page.style.backgroundColor = pagesBefore[i]; });
    };
  }, [color]);
}
