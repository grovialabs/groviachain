import './styles/tokens.css';
import './styles/layout.css';
import './styles/hero.css';
import './styles/components.css';
import './styles/reduced-motion.css';

import { DEFAULT_CONFIG, applyConfigToDOM } from './core/configState';
import { fetchPublicConfig } from './core/apiClient';
import { initCopyButtons, initThemeToggle, mountConcierge, renderNavigation } from './ui/chrome';

async function bootDocs() {
  renderNavigation('/docs');
  initThemeToggle();
  initCopyButtons();

  const { config } = await fetchPublicConfig();
  const cfg = config || DEFAULT_CONFIG;
  applyConfigToDOM(cfg);
  mountConcierge(() => cfg);

  // Scroll-spy for Docs TOC
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('.docs-toc a'));
  const headings = links
    .map((a) => document.querySelector<HTMLElement>(a.getAttribute('href') || ''))
    .filter((el): el is HTMLElement => Boolean(el));

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          const id = `#${e.target.id}`;
          links.forEach((l) => {
            l.dataset.active = l.getAttribute('href') === id ? 'true' : 'false';
          });
        }
      }
    },
    { rootMargin: '-20% 0px -65% 0px' }
  );
  headings.forEach((h) => io.observe(h));
}

void bootDocs();
