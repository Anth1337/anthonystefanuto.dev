// The drawing under "my mind": a field of abandoned projects, with one finished page for every post.
import { clamp, drawFinished, drawStone, ease, finishedPage, mix, prepare, seeded, wireframes, type Spot, type Stone, type Wireframe } from './blog-drawing';
import { el } from './ui';

const BUILD_MS = 2300;
/** The share of the width and the depth (1 is nearest) where the first pages stand. Later ones find their own place. */
const PREFERRED: [share: number, depth: number][] = [[.6, .86], [.25, .62], [.82, .5], [.44, .42], [.1, .4], [.68, .32]];
const ROWS = [.1, .145, .2, .28, .39, .55, .76, 1];
/** Up close the stopping points are dealt out, so neighbours never stall at the same one. */
const NEAR_STOPS = [.52, .74, .2, .63, .38, .81, .46, .68, .29];

interface Abandoned extends Stone {
  depth: number;
  /** How far it got before it was dropped. */
  stop: number;
  /** 0 to 1: when it starts to draw in. */
  delay: number;
  progress: number;
  /** 0 to 1: how much attention it is getting. */
  attention: number;
}

interface Finished extends Spot {
  link: HTMLElement;
  /** Links to the post that are hovered or focused. */
  active: Set<EventTarget>;
  fill: number;
}

export interface Field {
  root: HTMLElement;
  /** Lights up a post's page while `link` is hovered or focused. */
  follow(link: HTMLElement, index: number): void;
  /** Where a post's page stands in the window. */
  frameOf(index: number): DOMRect;
  /** Measures and draws at once, for when the field has just come back on screen. */
  refresh(): void;
}

type Box = [left: number, top: number, right: number, bottom: number];
/** The clear ground a finished page needs around it. */
const groundOf = ({ x, y, scale }: Spot): Box => [x - 20 * scale, y - 190 * scale, x + 232 * scale, y + 10 * scale];
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

/** Stands `count` finished pages in the field, nearest first, without one covering another. */
function placePages(count: number, width: number, at: (share: number, depth: number) => Spot): Spot[] {
  const placed: Spot[] = [];
  for (let i = 0; i < count; i++) {
    const candidates: [number, number][] = [];
    if (i < PREFERRED.length) candidates.push(i === 0 && width < 700 ? [.5, PREFERRED[0][1]] : PREFERRED[i]);
    for (let depth = Math.max(.15, .86 * .86 ** i); depth > .1; depth *= .88) {
      // Steps by the golden ratio, which spreads any number of tries evenly.
      for (let n = 0; n < 40; n++) candidates.push([.05 + .9 * ((.3 + (i + n) * .618034) % 1), depth]);
    }
    let best: Spot | null = null;
    let least = Infinity;
    for (const [share, depth] of candidates) {
      const spot = at(share, depth);
      const box = groundOf(spot);
      const outside = Math.max(0, -box[0], box[2] - width) * 200;
      const covered = placed.reduce((sum, other) => sum + overlap(box, groundOf(other)), outside);
      if (covered < least) { best = spot; least = covered; }
      if (!covered) break;
    }
    if (best) placed.push(best);
  }
  return placed;
}

export function createField(hrefs: string[]): Field {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = el('canvas') as HTMLCanvasElement;
  const root = el('div', { className: 'mind-field', 'aria-hidden': 'true' }, canvas);
  // The pages can be clicked, but the titles are the links for keyboards and screen readers.
  const finished: Finished[] = hrefs.map(href => ({ sheet: finishedPage, x: 0, y: 0, scale: 1, fill: 0, active: new Set(), link: root.appendChild(el('a', { href, tabindex: '-1' })) }));
  let abandoned: Abandoned[] = [];
  let inOrder: (Abandoned | Finished)[] = [];
  let width = 0;
  let height = 0;

  // ── Movement ──
  // Attention is the only thing that moves work forward here: the pointer, a finger, or the scroll passing by.
  const eye = { x: 0, y: 0, strength: 0, target: 0 };
  let built = 0;
  let buildTarget = 0;
  let onScreen = false;
  let request = 0;
  let lastFrame = 0;
  let resting = 0;

  /** Where a project stands when nobody is looking. */
  const settledAt = (stone: Abandoned) => stone.stop * ease(built, stone.delay * .4, stone.delay * .4 + .55);

  function layout(): void {
    width = root.clientWidth;
    height = root.clientHeight;
    if (!width) return;
    const unit = clamp(width / 1250, .74, 1.12);
    const groundAt = (depth: number) => height * (.1 + .86 * depth);
    placePages(finished.length, width, (share, depth) => ({
      sheet: finishedPage, x: width * share - finishedPage.width * unit * depth / 2, y: groundAt(depth), scale: unit * depth,
    })).forEach((spot, i) => {
      const page = Object.assign(finished[i], spot);
      Object.assign(page.link.style, {
        left: `${spot.x - 8}px`, top: `${spot.y - finishedPage.height * spot.scale - 8}px`,
        width: `${218 * spot.scale + 16}px`, height: `${finishedPage.height * spot.scale + 16}px`,
      });
    });

    const random = seeded(41);
    const names = Object.keys(wireframes) as Wireframe[];
    let previous: Wireframe | undefined;
    let dealt = 0;
    abandoned = [];
    for (const depth of ROWS) {
      const scale = unit * depth;
      let x = -scale * (30 + random() * 170);
      while (x < width + 20) {
        let name: Wireframe;
        do name = names[Math.floor(random() * names.length)]; while (name === previous);
        previous = name;
        const sheet = wireframes[name](random);
        const stone: Abandoned = {
          sheet, x, scale, depth, y: groundAt(depth) + (random() - .5) * 16 * scale,
          tilt: (random() - .5) * .13, sunk: random() * 20,
          stop: depth > .5 ? NEAR_STOPS[dealt++ % NEAR_STOPS.length] : .1 + .74 * random() ** .85,
          delay: random(), progress: 0, attention: 0,
        };
        if (stone.stop < .3) stone.sunk = 0;
        stone.progress = settledAt(stone);
        if (!crowds(stone) && random() > .1) abandoned.push(stone);
        x += (sheet.width + 38 + random() * 90) * scale;
      }
    }
    inOrder = [...abandoned, ...finished].sort((a, b) => a.y - b.y);
  }

  /** Finished work keeps clear ground around it. */
  function crowds({ sheet, x, y, scale }: Abandoned): boolean {
    return finished.some(page => {
      if (x + sheet.width * scale <= page.x - 40 * page.scale || x >= page.x + 262 * page.scale) return false;
      const inFront = y > page.y - 60 * page.scale;
      return inFront ? y - sheet.height * scale < page.y + 12 : y > page.y - 104 * page.scale;
    });
  }

  /** Moves everything on by `elapsed` milliseconds. Returns whether there is more to come. */
  function advance(elapsed: number): boolean {
    const still = reducedMotion.matches;
    const approach = (from: number, to: number, time: number) => still ? to : from + (to - from) * (1 - Math.exp(-elapsed / time));
    built = still ? 1 : Math.min(buildTarget, built + elapsed / BUILD_MS);
    eye.strength = still ? 0 : approach(eye.strength, eye.target, 260);
    let moving = !still && (built < buildTarget || Math.abs(eye.target - eye.strength) > .004);
    for (const page of finished) {
      const fill = page.active.size ? 1 : 0;
      page.fill = approach(page.fill, fill, 110);
      if (Math.abs(fill - page.fill) > .002) moving = true; else page.fill = fill;
    }
    const reach = clamp(width * .17, 120, 230);
    for (const stone of abandoned) {
      const { sheet, x, y, scale, stop } = stone;
      const distance = Math.hypot(x + sheet.width * scale / 2 - eye.x, (y - sheet.height * scale / 2 - eye.y) * 1.25);
      stone.attention = approach(stone.attention, eye.strength * Math.exp(-1.6 * (distance / reach) ** 2), 160);
      // It gets further while you are there. It never gets finished.
      const target = mix(settledAt(stone), Math.max(stop, .93), stone.attention);
      stone.progress = approach(stone.progress, target, target > stone.progress ? 240 : 620);
      if (isWorking(stone)) moving = true;
    }
    return moving;
  }

  const isWorking = (stone: Abandoned) => Math.abs(mix(settledAt(stone), Math.max(stone.stop, .93), stone.attention) - stone.progress) > .003;

  function draw(): void {
    const { pen } = prepare(canvas);
    for (const item of inOrder) {
      if ('link' in item) { drawFinished(pen, item, clamp((built - .3) / .7), item.fill); continue; }
      drawStone(pen, item, {
        progress: item.progress, plan: item.attention, shade: mix(52, 128, item.depth ** .8) + item.attention * 95,
        working: item.scale > .3 && item.attention > .25 && isWorking(item),
      });
    }
  }

  function frame(now: number): void {
    request = 0;
    const moving = advance(lastFrame ? Math.min(48, now - lastFrame) : 16);
    lastFrame = moving ? now : 0;
    draw();
    if (moving) wake();
  }

  /** Frames run only while something is changing and the field can be seen. */
  function wake(): void {
    if (!request && onScreen) request = requestAnimationFrame(frame);
  }

  function refresh(): void {
    if (root.clientWidth !== width || root.clientHeight !== height) layout();
    if (!width) return;
    notice(false);
    advance(0);
    draw();
  }

  // ── Attention ──
  const lookAt = (x: number, y: number) => { eye.x = x; eye.y = y; eye.target = 1; clearTimeout(resting); wake(); };
  const lookAway = () => { eye.target = 0; wake(); };
  const lookAwayIn = (delay: number) => { clearTimeout(resting); resting = window.setTimeout(lookAway, delay); };
  const point = (event: PointerEvent) => {
    const bounds = root.getBoundingClientRect();
    lookAt(event.clientX - bounds.left, event.clientY - bounds.top);
  };
  root.addEventListener('pointermove', point);
  root.addEventListener('pointerdown', point);
  root.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') lookAway(); else lookAwayIn(1100); });

  /** Draws the field in as it comes up the window. Scrolling also leads the eye across it. */
  function notice(scrolled: boolean): void {
    const { top, height: tall } = root.getBoundingClientRect();
    const shown = window.innerHeight - top;
    buildTarget = Math.max(buildTarget, clamp(shown / Math.min(tall * .8, window.innerHeight * .5)));
    if (scrolled && !reducedMotion.matches && !root.matches(':hover')) {
      lookAt(width * mix(-.15, 1.15, clamp(shown / (window.innerHeight + tall))), height * .62);
      lookAwayIn(700);
    }
  }

  function follow(link: HTMLElement, index: number): void {
    const { active } = finished[index];
    const start = () => { active.add(link); wake(); };
    const stop = () => { active.delete(link); wake(); };
    link.addEventListener('pointerenter', start);
    link.addEventListener('pointerleave', stop);
    // Focus that came from a click, or from closing a post with the mouse, is not worth pointing out.
    link.addEventListener('focus', () => { if (link.matches(':focus-visible')) start(); });
    link.addEventListener('blur', stop);
  }
  finished.forEach(({ link }, i) => follow(link, i));

  window.addEventListener('scroll', () => { if (onScreen) { notice(true); wake(); } }, { passive: true });
  new IntersectionObserver(entries => {
    onScreen = entries[entries.length - 1].isIntersecting;
    if (onScreen) { notice(false); wake(); return; }
    cancelAnimationFrame(request);
    request = lastFrame = eye.strength = eye.target = 0;
    for (const page of finished) { page.fill = 0; page.active.clear(); }
  }).observe(root);
  // Runs before the browser paints, so neither the first view nor a resize shows an empty field.
  new ResizeObserver(refresh).observe(root);
  // The pixel density can change without the size, when the window moves to another screen.
  window.addEventListener('resize', wake);
  reducedMotion.addEventListener('change', () => { if (width) refresh(); });

  return {
    root, follow, refresh,
    frameOf(index) {
      const { left, top } = root.getBoundingClientRect();
      const { x, y, scale } = finished[index];
      return new DOMRect(left + x, top + y - finishedPage.height * scale, finishedPage.width * scale, finishedPage.height * scale);
    },
  };
}
