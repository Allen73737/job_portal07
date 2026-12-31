import { useLayoutEffect } from 'react';

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const prefersReducedMotion = reduced;

const INTRO_MS = 1350;
/** Lifts the logo screen once the app is on the page; resolves as it starts to leave. */
export const introDone = new Promise((resolve) => {
  const intro = document.getElementById('intro');
  if (!intro || document.documentElement.classList.contains('no-intro')) {
    intro?.remove();
    return resolve();
  }
  setTimeout(() => {
    intro.classList.add('leave');
    setTimeout(() => intro.remove(), 700);
    resolve();
  }, Math.max(0, INTRO_MS - performance.now()));
});

// Text the server already painted stays put on a visit without the intro, rather than vanishing to animate in
let keepPainted = !!document.getElementById('root')?.hasAttribute('data-prerendered') && document.documentElement.classList.contains('no-intro');

const TARGETS = '[data-reveal], .page > header, .page ul.card > li, .page aside > *';

/** Watches every reveal target inside the page, including ones that load later. */
export function useScrollReveal(ref) {
  useLayoutEffect(() => {
    if (reduced()) return;
    const viewport = new IntersectionObserver((entries) => {
      let order = 0;
      entries.forEach(({ target, isIntersecting, boundingClientRect, rootBounds }) => {
        // Things that arrive together follow each other in.
        if (isIntersecting) target.style.setProperty('--wait', `${Math.min(order++, 8) * 60}ms`);
        target.dataset.seen = isIntersecting ? 'in' : boundingClientRect.top < (rootBounds?.top ?? 0) ? 'above' : 'below';
      });
    }, { rootMargin: '-64px 0px -40px 0px' });

    const watched = new WeakSet();
    const scan = () => ref.current?.querySelectorAll(TARGETS).forEach((el) => {
      if (watched.has(el)) return;
      watched.add(el);
      el.dataset.seen = keepPainted && el.getBoundingClientRect().top < innerHeight ? 'in' : 'below';
      introDone.then(() => viewport.observe(el));
    });
    scan();
    keepPainted = false;
    const added = new MutationObserver(scan);
    added.observe(ref.current, { childList: true, subtree: true });
    return () => { added.disconnect(); viewport.disconnect(); };
  }, [ref]);
}
