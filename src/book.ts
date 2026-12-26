// The About section as a book, drawn like the graves. It stands closed, and scrolling opens it. The pages are ordinary text; only their boards move.
import './book.css';
import { about } from './content';
import { clamp, ease, mix } from './blog-drawing';
import { el } from './ui';

/** Without this much room it is plain text. The same queries are in book.css. */
const BOOK = '(min-width: 340px) and (min-height: 561px)';
/** Narrower than this it shows one page at a time. */
const SPREAD = '(min-width: 900px)';
/** How far apart the boards and leaves lie, in pixels, so none of them flicker through each other. */
const GAP = 1.5;

/** Something that turns on the spine, with a front and a back. */
const leaf = (className: string, front: HTMLElement, back: HTMLElement) => {
  front.classList.add('book-face', 'book-front');
  back.classList.add('book-face', 'book-back');
  return el('div', { className: `book-leaf ${className}` }, front, back);
};

/** Pages nobody finished, like the ones in the graveyard. Each is drawn on a sheet 100 wide and 132 high. */
const SKETCHES = [
  'M12 14h52M12 22h34M12 34h76v40H12zM12 34l76 40M88 34 12 74M12 86h76M12 94h76M12 102h31',
  'M12 14h30M12 28h34v26H12zM54 28h34v26H54zM12 64h34v26H12zM54 64h34v11M12 100h22',
  'M12 14h44M12 30v52h76M18 74l14-16 13 9 16-24 11 8M12 94h60M12 102h38',
  'M50 20a10 10 0 1 1-.1 0M30 50h40M20 64h60v12H20zM20 84h60v12H20zM20 104h23',
];
const sketch = (index: number) => el('div', { className: 'book-paper', 'aria-hidden': 'true',
  innerHTML: `<svg viewBox="0 0 100 132" fill="none" stroke="currentColor"><path vector-effect="non-scaling-stroke" d="${SKETCHES[index]}"/></svg>` });

/** The heading on the first page carries `headingId`. */
export function createBook(headingId: string): HTMLElement {
  const title = el('div', { className: 'book-cloth', 'aria-hidden': 'true' },
    el('span', { className: 'book-title' }, 'About'),
    // The finished page from the graveyard.
    el('span', { className: 'book-mark', innerHTML: '<svg viewBox="0 0 60 78" fill="none" stroke="currentColor"><path d="M-3 1h66M59-3v84M63 77H-3M1 81V-3M11 37h38M11 45h38M11 53h24"/><path d="M11 14h38M11 24h26" stroke-width="5"/></svg>' }),
    el('span', { className: 'book-author' }, 'Anthony Stefanuto'));

  const points = el('div', { className: 'book-paper book-text' },
    el('h2', { id: headingId, className: 'section-label' }, 'About'),
    el('ul', { className: 'about-points', role: 'list' }, ...about.points.map(point => el('li', {}, point))));
  const story = el('div', { className: 'book-paper book-text book-block' },
    ...about.paragraphs.map(paragraph => el('p', {}, paragraph)),
    el('div', { className: 'about-quote' },
      el('p', { className: 'section-label about-quote-intro' }, about.quoteIntro),
      el('blockquote', { className: 'about-quote-text' }, about.quote)));

  // On a phone the points are the front of their leaf, and in a spread the back. book.css turns them over.
  const leaves = [
    leaf('book-cover', title, el('div', { className: 'book-cloth book-endpaper', 'aria-hidden': 'true' })),
    leaf('book-flyleaf', sketch(0), sketch(1)),
    leaf('book-flyleaf', sketch(2), sketch(3)),
    leaf('book-points', points, sketch(0)),
  ];
  const side = (name: string) => el('div', { className: `book-side book-${name}`, 'aria-hidden': 'true' });
  const book = el('div', { className: 'book' }, side('board'), side('edge'), side('foot'), side('head'), side('spine'), ...leaves, story);
  const stage = el('div', { className: 'book-stage' }, book);
  const track = el('div', { className: 'book-track' }, stage);

  const isBook = window.matchMedia(BOOK);
  const isSpread = window.matchMedia(SPREAD);
  let shown = -1;
  let request = 0;
  let lastFrame = 0;

  function place(at: number): void {
    const spread = isSpread.matches;
    const opening = spread ? ease(at, .04, .58) : ease(at, .03, .34);
    // It is picked up at an angle, and turns to face the reader as it opens.
    // It moves back a little meanwhile, so what swings towards the reader stays within the screen.
    const back = Math.sin(Math.PI * clamp(spread ? (at - .02) / .85 : at / .34));
    book.style.setProperty('--open', (spread ? opening : 0).toFixed(3));
    book.style.transform = `translateZ(${(-330 * back).toFixed(1)}px) translateX(${spread ? 50 * opening : 0}%) rotateX(${mix(16, 0, opening)}deg) rotateY(${mix(-30, 0, opening)}deg)`;
    leaves.forEach((item, i) => {
      const last = i === leaves.length - 1;
      const start = spread ? .04 + i * .07 : last ? .5 : .03;
      const turned = spread ? ease(at, start, start + .6) : last ? ease(at, .5, .86) : opening;
      const height = mix(leaves.length - i, i - leaves.length, turned) * GAP;
      item.style.transform = `translateZ(${height}px) rotateY(${-180 * turned}deg)`;
      // Seen from the side an upright line gets thinner than a pixel and breaks up, so it is drawn wider there.
      const facing = Math.abs(Math.cos(Math.PI * (turned + (1 - opening) / 6)));
      item.style.setProperty('--weight', `${Math.min(5, Math.round(2 / Math.max(.2, facing)) / 2)}px`);
    });
  }

  /** How far through the section the page is scrolled, from 0 to 1. */
  const reached = () => clamp(-track.getBoundingClientRect().top / Math.max(1, track.offsetHeight - stage.offsetHeight));

  function frame(now: number): void {
    request = 0;
    const target = reached();
    const elapsed = lastFrame ? Math.min(48, now - lastFrame) : 16;
    shown = shown < 0 ? target : shown + (target - shown) * (1 - Math.exp(-elapsed / 80));
    if (Math.abs(target - shown) < .0008) shown = target;
    place(shown);
    lastFrame = shown === target ? 0 : now;
    if (shown !== target) wake();
  }
  function wake(): void {
    if (!request && isBook.matches && track.offsetParent) request = requestAnimationFrame(frame);
  }

  window.addEventListener('scroll', wake, { passive: true });
  isSpread.addEventListener('change', wake);
  // Also runs when the original view is first shown. The book is then already where the page is scrolled to.
  new ResizeObserver(() => {
    if (!isBook.matches || !track.offsetParent) { shown = -1; return; }
    shown = reached();
    place(shown);
  }).observe(stage);
  return track;
}
