import { useEffect, useRef } from 'react';

/** A j that is also a tick. Draws itself each time it comes into view, and again when its link is hovered. `busy` repeats it. */
export default function Logo({ busy, className = 'size-9' }) {
  const ref = useRef(null);
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => ref.current?.toggleAttribute('data-play', e.isIntersecting));
    seen.observe(ref.current);
    return () => seen.disconnect();
  }, []);
  return (
    <svg ref={ref} viewBox="0 0 24 24" aria-hidden="true" className={`logo shrink-0 ${busy ? 'logo-busy' : ''} ${className}`}>
      <rect width="24" height="24" rx="5.5" />
      <path pathLength="1" d="M5.4 13.2 8.7 17.8C10 19.6 12.2 19.3 13 17.2L16 9.2" />
      <circle cx="17.7" cy="4.9" r="1.85" />
    </svg>
  );
}
