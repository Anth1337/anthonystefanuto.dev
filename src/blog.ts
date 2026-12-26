import './blog.css';
import { clamp, mix, prepare } from './blog-drawing';
import { createField } from './blog-field';
import { scenes, type Scene } from './blog-scenes';
import { postHash, type BlogPost } from './content';
import { el } from './ui';

export interface Blog {
  section: HTMLElement;
  page: HTMLElement;
  /** Puts a post on the page. `backLabel` says where its back links lead. */
  show(post: BlogPost, backLabel: string): void;
  /** Draws whichever of the two is visible. Call it as soon as one is shown, so it never appears empty. */
  refresh(): void;
  /** The link to a post in the section. */
  titleOf(post: BlogPost): HTMLElement;
  /** Opens a post's page out of the field, then calls `done`. Returns a way to call it off, or null if there is nothing to animate. */
  animateOpen(post: BlogPost, done: () => void): (() => void) | null;
  /** The reverse, once the section is back on screen. */
  animateClose(post: BlogPost): (() => void) | null;
}

// Windows asks for this whenever its animation effects are off. The drawings still move then, since they stay in place and
// answer the pointer or the scrolling. What is left out is what sweeps across the whole screen.
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const ARROW = '<svg viewBox="0 0 18 10" aria-hidden="true"><path d="M18 5H1M5 1 1 5l4 4"/></svg>';
const CHEVRON = '<svg viewBox="0 0 12 8" aria-hidden="true"><path d="m1 1.5 5 5 5-5"/></svg>';

const postMeta = (post: BlogPost) => el('div', { className: 'mind-meta' }, ...[post.tag, post.date, post.readTime].map(item => el('span', {}, item)));

export function createBlog(posts: BlogPost[]): Blog {
  // ── Section ──
  const [newest, ...older] = posts;
  const field = createField(posts.map(postHash));
  const titles = posts.map(post => el('a', { href: postHash(post) }, post.title));
  // A second link to the same place would only be noise for keyboards and screen readers.
  const readLink = el('a', { className: 'mind-read', href: postHash(newest), tabindex: '-1', 'aria-hidden': 'true' }, 'Read the post');
  const lead = el('div', { className: 'mind-lead' },
    postMeta(newest),
    el('h3', { className: 'mind-title' }, titles[0]),
    el('div', {}, el('p', { className: 'mind-excerpt' }, newest.excerpt), readLink),
  );
  const section = el('section', { id: 'blog', className: 'section', 'aria-labelledby': 'blog-heading' },
    el('div', { className: 'container' }, el('h2', { id: 'blog-heading', className: 'section-label' }, 'my mind'), lead),
    field.root,
  );
  if (older.length) {
    const list = el('ul', { className: 'mind-more', role: 'list' });
    older.forEach((post, i) => list.appendChild(el('li', {}, el('h3', {}, titles[i + 1]), postMeta(post))));
    section.appendChild(el('div', { className: 'container' }, list));
  }
  titles.forEach((title, i) => field.follow(title, i));
  field.follow(readLink, 0);

  // ── Page ──
  const page = el('main', { className: 'post' });
  page.hidden = true;
  let reader: Reader | null = null;
  const visible = () => !page.hidden && page.offsetParent !== null;
  let request = 0;
  const readSoon = () => {
    if (!request && visible()) request = requestAnimationFrame(() => { request = 0; reader?.read(); });
  };
  // Draws even when the reading position has not moved: the drawing's size, or whether it shows at all, may have changed.
  const redrawSoon = () => requestAnimationFrame(() => { if (visible()) reader?.read(true); });
  window.addEventListener('scroll', readSoon, { passive: true });
  window.addEventListener('resize', redrawSoon);
  // The text moves, and the labels in the drawings change, once the fonts arrive.
  document.fonts.ready.then(redrawSoon);

  // ── Between the two ──
  const windowFrame = () => new DOMRect(0, 0, document.documentElement.clientWidth, window.innerHeight);
  const frameOf = (post: BlogPost) => {
    if (reducedMotion.matches || !field.root.offsetParent) return null;
    const frame = field.frameOf(posts.indexOf(post));
    return frame.bottom > 0 && frame.top < window.innerHeight ? frame : null;
  };

  return {
    section, page,
    show(post, backLabel) {
      reader?.stop();
      reader = createReader(post, backLabel);
      page.replaceChildren(reader.root);
    },
    refresh() {
      if (visible()) reader?.read(true); else field.refresh();
    },
    titleOf: post => titles[posts.indexOf(post)],
    animateOpen(post, done) {
      const frame = frameOf(post);
      return frame && moveFrame(frame, windowFrame(), done);
    },
    animateClose(post) {
      const frame = frameOf(post);
      return frame && moveFrame(windowFrame(), frame);
    },
  };
}

/** The finished page's frame, growing into the post or shrinking back into the field. Returns a way to call it off. */
function moveFrame(from: DOMRect, to: DOMRect, done?: () => void): () => void {
  // The marks on the page travel with the frame and thin out as it reaches full size.
  const frame = el('div', { className: 'mind-frame', 'aria-hidden': 'true',
    innerHTML: '<svg viewBox="0 0 148 178" preserveAspectRatio="none"><path d="M16 23h104v13H16zM16 43h72v13H16zM16 73h112v1.6H16zM16 85h104v1.6H16zM16 97h110v1.6H16zM16 109h68v1.6H16zM16 132h48v20H16z"/></svg>',
  });
  document.body.appendChild(frame);
  const opening = to.width > from.width;
  const place = ({ left, top, width, height }: DOMRect): Keyframe => ({ left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
  frame.firstElementChild!.animate([{ opacity: opening ? 1 : 0 }, { opacity: opening ? 0 : 1 }], { duration: 400, delay: opening ? 0 : 120, easing: 'ease-in', fill: 'both' });
  frame.animate([place(from), place(to)], { duration: 520, easing: 'cubic-bezier(.6, 0, .15, 1)', fill: 'both' }).onfinish = () => {
    if (!frame.isConnected) return;
    done?.();
    frame.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'both' }).onfinish = () => frame.remove();
  };
  return () => frame.remove();
}

// ── One post ──

interface Reader {
  root: HTMLElement;
  /** Updates the contents list and the drawings. `jumped` skips the movement between two places. */
  read(jumped?: boolean): void;
  stop(): void;
}

function createReader(post: BlogPost, backLabel: string): Reader {
  const scene: Scene | undefined = scenes[post.id]?.();
  const figure = () => el('figure', { className: 'post-scene', 'aria-hidden': 'true' }, el('canvas'), el('figcaption'));
  const paragraphs = (texts: string[]) => texts.map(text => el('p', {}, text));
  const backLink = () => el('a', { className: 'post-back', href: '#blog' }, el('span', { className: 'post-icon', innerHTML: ARROW }), el('span', { className: 'post-back-label' }, backLabel));

  const heading = el('h1', { tabindex: '-1' }, post.title);
  const parts = [
    el('section', { className: 'post-part post-intro' }, ...paragraphs(post.intro)),
    ...post.sections.map(({ heading: title, paragraphs: texts }) => el('section', { className: 'post-part' }, el('h2', { tabindex: '-1' }, title), ...paragraphs(texts))),
  ];
  if (scene) parts.forEach(part => part.prepend(figure()));
  const text = el('div', { className: 'post-text' }, ...parts, el('div', { className: 'post-end' }, backLink()));

  // ── Contents ──
  // Buttons, not links: the address belongs to the post, and Back should leave it in one step.
  const entries: { button: HTMLElement; part: number }[] = [];
  const contents = () => {
    const list = el('ul', { className: 'post-contents', role: 'list' });
    post.sections.forEach(({ heading: title }, i) => {
      const button = el('button', { type: 'button' }, title);
      button.addEventListener('click', () => {
        toggleSheet(false);
        window.scrollTo({ top: landings()[i + 1], behavior: reducedMotion.matches ? 'instant' : 'smooth' });
        parts[i + 1].querySelector('h2')!.focus({ preventScroll: true });
      });
      entries.push({ button, part: i + 1 });
      list.appendChild(el('li', {}, button));
    });
    // Not a <nav>: that element is styled as the site's top bar.
    return el('div', { role: 'navigation', 'aria-label': 'In this post' }, list);
  };
  const here = el('span', { className: 'post-here' }, post.title);
  const toggle = el('button', { type: 'button', className: 'post-toggle', 'aria-expanded': 'false', 'aria-controls': 'post-sheet' },
    el('span', { className: 'post-hidden' }, 'Contents. Now reading: '), here, el('span', { className: 'post-icon', innerHTML: CHEVRON }));
  const sheet = el('div', { className: 'post-sheet', id: 'post-sheet' });
  const track = el('div', { className: 'post-track', 'aria-hidden': 'true' });
  const bar = el('div', { className: 'post-bar' }, el('div', { className: 'container' }, backLink()), track);
  const rail = el('aside', { className: 'post-rail' });
  const railScene = scene && rail.appendChild(figure());
  if (post.sections.length) {
    sheet.appendChild(contents());
    rail.appendChild(contents());
    bar.firstElementChild!.appendChild(toggle);
    bar.appendChild(sheet);
  }
  const toggleSheet = (open: boolean) => { sheet.hidden = !open; toggle.setAttribute('aria-expanded', String(open)); };
  toggleSheet(false);
  toggle.addEventListener('click', () => toggleSheet(sheet.hidden));

  const root = el('article', {}, bar,
    el('header', { className: 'post-head container' }, heading, postMeta(post)),
    el('div', { className: 'post-columns container' }, ...(rail.childElementCount ? [rail] : []), text),
  );
  root.addEventListener('pointerdown', event => { if (!bar.contains(event.target as Node)) toggleSheet(false); });
  root.addEventListener('focusin', event => { if (!bar.contains(event.target as Node)) toggleSheet(false); });
  root.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || sheet.hidden) return;
    toggleSheet(false);
    toggle.focus();
  });

  // ── Drawings ──
  function drawPart(target: HTMLElement, position: number): void {
    if (!scene) return;
    const part = clamp(Math.floor(position), 0, parts.length - 1);
    const progress = clamp(position - part);
    const { pen, width } = prepare(target.querySelector('canvas')!);
    const scale = width / 400;
    pen.save();
    pen.scale(scale, scale);
    pen.font = `400 ${Math.max(12, 12 / scale)}px Inter, sans-serif`;
    scene.draw(pen, part, progress);
    pen.restore();
    const caption = target.querySelector('figcaption')!;
    const words = scene.caption(part, progress);
    if (caption.textContent !== words) caption.textContent = words;
  }

  // The drawing beside the text follows the reading position a moment behind, so a small scroll still plays a whole step.
  let shown = 0;
  let target = 0;
  let request = 0;
  let lastFrame = 0;
  function follow(now: number): void {
    request = 0;
    if (!railScene?.offsetParent) return;
    const elapsed = lastFrame ? Math.min(48, now - lastFrame) : 16;
    lastFrame = now;
    shown += clamp((target - shown) * (1 - Math.exp(-elapsed / 90)), -elapsed / 260, elapsed / 260);
    if (Math.abs(target - shown) < .002) shown = target;
    drawPart(railScene, shown);
    if (shown === target) lastFrame = 0; else request = requestAnimationFrame(follow);
  }

  // ── Reading position ──
  const topOf = (part: HTMLElement) => part.getBoundingClientRect().top + window.scrollY;
  const scrollEnd = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

  /**
   * Where the contents list scrolls to for each part. The page ends before the last headings can reach the top of a tall
   * window, so those share out the last stretch of scrolling instead. Each keeps a place of its own without padding out the page.
   */
  function landings(): number[] {
    const end = scrollEnd();
    const margin = parseFloat(getComputedStyle(parts[0]).scrollMarginTop) || 0;
    const step = Math.min(120, end / parts.length);
    return parts.map((part, i) => {
      if (!i) return 0;
      // In a short window the drawing above a heading can fill the screen. Go to the heading itself then.
      const heading = topOf(part.querySelector('h2')!);
      const top = heading - topOf(part) + margin > window.innerHeight * .8 ? heading : topOf(part);
      return Math.min(top - margin, end - (parts.length - 1 - i) * step);
    });
  }

  // Where the last read left off, so the same words stay in view when a new width moves the text.
  let last = { width: 0, scrollY: 0, part: 0, progress: 0 };

  function read(jumped = false): void {
    const { innerHeight } = window;
    let { scrollY } = window;
    const width = document.documentElement.clientWidth;
    const end = scrollEnd();
    // A part counts as being read once it passes a line a third of the way down,
    // but always after the place the contents list gives the one before, and ahead of its own.
    const places = landings();
    const starts = parts.map((part, i) => {
      const crossing = topOf(part) - innerHeight * .32;
      return i ? clamp(crossing, mix(places[i - 1], places[i], .3), mix(places[i - 1], places[i], .5)) : Math.max(0, crossing);
    });
    if (last.width && width !== last.width && scrollY && (Math.abs(scrollY - last.scrollY) < 2 || scrollY > end - 2)) {
      window.scrollTo({ top: mix(starts[last.part], starts[last.part + 1] ?? end, last.progress), behavior: 'instant' });
      scrollY = window.scrollY;
    }
    let current = 0;
    starts.forEach((start, i) => { if (start <= scrollY + 1) current = i; });
    const finish = starts[current + 1] ?? end;
    const progress = scrollY >= finish - 1 ? 1 : clamp((scrollY - starts[current]) / (finish - starts[current]));

    last = { width, scrollY, part: current, progress };

    if (railScene?.offsetParent) {
      target = current + Math.min(.9999, progress);
      if (jumped) { shown = target; drawPart(railScene, shown); }
      else if (!request && shown !== target) request = requestAnimationFrame(follow);
    } else if (scene) parts.forEach((part, i) => {
      const drawing = part.querySelector<HTMLElement>('.post-scene')!;
      const { top, bottom } = drawing.getBoundingClientRect();
      if (bottom < -80 || top > innerHeight + 80) return;
      drawPart(drawing, i + .9999 * clamp((innerHeight * .92 - top) / (innerHeight * .74)));
    });

    for (const { button, part } of entries) {
      button.style.setProperty('--read', part < current ? '1' : part === current ? progress.toFixed(3) : '0');
      if (part === current) button.setAttribute('aria-current', 'true'); else button.removeAttribute('aria-current');
    }
    track.style.setProperty('--read', (end ? clamp(scrollY / end) : 1).toFixed(4));
    const label = post.sections[current - 1]?.heading ?? post.title;
    if (here.textContent !== label) here.textContent = label;
  }

  return { root, read, stop: () => cancelAnimationFrame(request) };
}
