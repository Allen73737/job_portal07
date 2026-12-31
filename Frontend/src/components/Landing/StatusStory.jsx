import { useEffect, useRef, useState } from 'react';
import { FiCalendar, FiCheck } from 'react-icons/fi';
import { StatusTag } from '../ui';
import Words from './Words';

const STEPS = [
  ['applied', 'You apply', 'One button sends your profile and resume. The job moves onto your applications list straight away.', 'Sent just now'],
  ['shortlisted', 'They read it', 'The employer opens your resume and compares it with the role. If you make the shortlist, your status changes.', 'Oakline added you to the shortlist'],
  ['interview scheduled', 'You get a time', 'Date, time, meeting link and notes arrive together. Add the interview to your calendar from the same screen.', 'Tuesday at 11:00, online'],
  ['hired', 'You get an answer', 'Hired or not selected, the result shows on your list, so you never have to guess whether to keep waiting.', 'Congratulations, you got the job'],
];

/** A sticky example application that changes as each step scrolls past. */
export default function StatusStory() {
  const [active, setActive] = useState(0);
  const listRef = useRef(null);

  useEffect(() => {
    const middle = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) setActive(Number(e.target.dataset.step)); });
    }, { rootMargin: '-55% 0px -40% 0px' });
    [...listRef.current.children].forEach((el) => middle.observe(el));
    return () => middle.disconnect();
  }, []);

  const [status, , , detail] = STEPS[active];
  return (
    <section className="mx-auto max-w-6xl px-4 pt-24 sm:px-6 lg:pt-36">
      <h2 data-reveal="words" className="max-w-4xl text-5xl font-bold tracking-[-0.02em] sm:text-7xl"><Words>Follow it from sent to signed</Words></h2>

      <div className="mt-10 grid lg:grid-cols-2 lg:gap-20">
        <div className="z-10 max-lg:sticky max-lg:top-16 max-lg:-mx-4 max-lg:bg-paper max-lg:px-4 max-lg:py-4">
          <figure className="lg:sticky lg:top-[calc(50vh-11rem)]">
            <div className="card overflow-hidden shadow-[0_24px_50px_-28px_rgb(0_0_0/0.45)]">
              <div className="flex justify-between gap-3 p-5 max-sm:flex-col sm:items-center sm:p-6">
                <div>
                  <p className="font-display text-2xl font-semibold">Frontend developer</p>
                  <p className="text-soft">Oakline, Pune</p>
                </div>
                <span key={status} className="rise"><StatusTag status={status} /></span>
              </div>
              <div className="px-5 sm:px-6" aria-hidden="true">
                <div className="relative flex justify-between">
                  <span className="absolute inset-x-3 top-1/2 h-1 -translate-y-1/2 bg-sunken" />
                  <span className="absolute inset-x-3 top-1/2 h-1 origin-left -translate-y-1/2 bg-mark transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]" style={{ transform: `scaleX(${active / 3})` }} />
                  {STEPS.map(([key], i) => (
                    <span key={key} className={`relative grid size-8 place-items-center rounded-full border-3 transition-colors duration-500 ${i <= active ? 'border-mark bg-mark text-on-mark' : 'border-line bg-raised text-transparent'}`}><FiCheck size={16} strokeWidth={3} /></span>
                  ))}
                </div>
              </div>
              <p key={detail} className="rise flex items-center gap-3 p-5 font-medium sm:p-6"><FiCalendar className="shrink-0 text-soft" aria-hidden="true" /> {detail}</p>
            </div>
            <figcaption className="mt-3 text-sm text-soft max-lg:hidden">An example application</figcaption>
          </figure>
        </div>

        <ol ref={listRef} className="lg:py-[6vh]">
          {STEPS.map(([key, title, text], i) => (
            <li key={key} data-step={i} className={`flex min-h-[46vh] flex-col justify-center transition-opacity duration-500 lg:min-h-[48vh] ${i === active ? '' : 'opacity-35'}`}>
              <h3 className="text-4xl font-bold sm:text-5xl">{title}</h3>
              <p className="mt-4 max-w-md text-lg">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
