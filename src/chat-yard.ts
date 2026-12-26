// The ground under the opening page: the same graveyard as in "my mind", seen from inside its gate, with one empty plot.
// The plot takes whatever is being asked. Left alone, a half-typed question leans like the rest. Sent, it is finished.
import { clamp, colors, drawFinished, drawStone, ease, finishedPage, mix, prepare, rule, seeded, Sheet, wireframes, type Pen, type Random, type Spot, type Wireframe } from './blog-drawing';
import { el } from './ui';
import { createActs, type Grave } from './yard-acts';

const BUILD_MS = 1300;
const FINISH_MS = 260;
const FLIGHT_MS = 420;
/** How long an unsent question stands upright before it settles like the others. */
const ABANDONED_AFTER_MS = 4500;
const ROWS = [.17, .235, .325, .45, .63, .92];
const STOPS = [.5, .24, .72, .36, .62, .17, .8, .44];
type Place = [share: number, depth: number];
/** Where finished pages stand, clear of the path (`path` is half its width at the front): one from the start, then the questions already answered, newest first. */
const WIDE = { path: 112, plot: .865, shipped: [.315, .46], answered: [[.7, .46], [.13, .72], [.425, .26]] } as { path: number; plot: number; shipped: Place; answered: Place[] };
const NARROW = { path: 62, plot: .8, shipped: [.315, .4], answered: [[.68, .25], [.9, .25], [.12, .3]] } as typeof WIDE;
/** The gate the path comes from, before scaling. */
const GATE = { depth: .15, width: 226, height: 262 };

export interface Yard {
  root: HTMLElement;
  /** The question so far. An empty one clears the plot. */
  draft(text: string): void;
  /** The box of a starter question is pointed at, 0 to 3, and the graves react. Null when it is left. A typed question comes first. */
  play(position: number | null): void;
  /** The question was sent: finishes its page. When it came from the `opening` page, the finished page becomes `target`. */
  finish(text: string, target: HTMLElement, opening: boolean, solved: boolean): void;
  /** The opening page is back. */
  reopen(): void;
}

// ── A page for a question ──

interface Draft {
  sheet: Sheet;
  /** Line length once the words are down. What is left, a button and an endpoint, is only built when it is sent. */
  written: number;
}

/** Every word becomes a mark as long as it is: headings first, then lines of text. */
function draftOf(text: string): Draft {
  const sheet = new Sheet(finishedPage.width, finishedPage.height).frame();
  const left = 16;
  const right = 132;
  const rows = [142, 122, 104, 92, 80, 68];
  let row = 0;
  let x = left;
  for (const word of text.trim().split(/\s+/).filter(Boolean)) {
    let letter = row < 2 ? 7 : 4.6;
    if (x > left && x + word.length * letter > right) { row++; x = left; letter = row < 2 ? 7 : 4.6; }
    if (row >= rows.length) break;
    const long = Math.min(right - x, word.length * letter);
    if (row < 2) { sheet.box(x, rows[row], long, 13); sheet.bars.push([x, rows[row], long, 13]); } else sheet.line(x, rows[row], x + long, rows[row]);
    x += long + letter;
  }
  const written = sheet.length;
  sheet.box(16, 26, 48, 20).line(148, 15, 178, 15).box(178, 2, 26, 26);
  sheet.bars.push([16, 26, 48, 20], [187, 11, 8, 8]);
  return { sheet, written };
}

/** The first letters rule the frame, the next few catch up with the words. */
const reached = ({ sheet, written }: Draft, letters: number) =>
  sheet.framed * clamp(letters / 9) + (written - sheet.framed) * clamp((letters - 9) / 6);

// ── The yard ──

/** Few enough that the graves always outnumber what got finished. */
const MAX_ANSWERED = 2;

/** `content` is what has to stay readable: the drawing keeps below it. */
export function createYard(content: HTMLElement): Yard {
  // Windows asks for this whenever its animation effects are off. The drawing still moves then: it is small, stays in place,
  // and mostly answers the visitor. What is left out is a page flying across the screen, and one leaning over unasked.
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = el('canvas') as HTMLCanvasElement;
  const root = el('div', { className: 'chat-yard', 'aria-hidden': 'true' }, canvas);

  let width = 0;
  let height = 0;
  /** No room, no drawing: a phone on its side, or with its keyboard up. */
  let room = false;
  let places = WIDE;
  let horizon = 0;
  let unit = 1;
  let graves: Grave[] = [];
  let shipped: Spot[] = [];
  let plot: Spot = { sheet: finishedPage, x: 0, y: 0, scale: 1 };
  let fence: Sheet[] = [];
  const acts = createActs();
  let pointedAt: number | null = null;

  let text = '';
  let page = draftOf('');
  const answered: Sheet[] = [];

  let built = 0;
  let drawn = 0;
  let lean = 0;
  let leaning = false;
  let settling = 0;
  /** 0 to 1 while a sent question is being finished. */
  let finishing = 0;
  let target: HTMLElement | null = null;
  let flight: HTMLElement | null = null;
  let request = 0;
  let lastFrame = 0;

  const groundAt = (depth: number) => horizon + (height + 4 - horizon) * depth;
  const spotAt = (sheet: Sheet, share: number, depth: number): Spot => ({
    sheet, x: clamp(width * share - sheet.width * unit * depth / 2, 14, width - (sheet.width + 66) * unit * depth), y: groundAt(depth), scale: unit * depth,
  });

  function layout(): void {
    width = root.clientWidth;
    height = root.clientHeight;
    const top = root.getBoundingClientRect().top;
    const words = content.getBoundingClientRect();
    const clear = words.bottom - top + 16;
    room = width > 0 && height - clear > 64;
    if (!room) return;
    unit = Math.max(.36, Math.min((height - clear) / 222, width / 520, 1.16));
    horizon = clear + 34 * unit;
    places = width < 900 ? NARROW : WIDE;
    plot = spotAt(page.sheet, places.plot, .94);
    shipped = [spotAt(finishedPage, ...places.shipped), ...answered.slice(0, places.answered.length).map((sheet, i) => spotAt(sheet, ...places.answered[i]))];

    const random = seeded(12);
    const names = Object.keys(wireframes) as Wireframe[];
    let previous: Wireframe | undefined;
    let dealt = 0;
    graves = [];
    for (const depth of ROWS) {
      const scale = unit * depth;
      let x = -scale * (20 + random() * 120);
      while (x < width + 20) {
        let name: Wireframe;
        do name = names[Math.floor(random() * names.length)]; while (name === previous);
        previous = name;
        const sheet = wireframes[name](random);
        const stop = STOPS[dealt++ % STOPS.length];
        const grave: Grave = {
          name, sheet, x, scale, depth, stop, y: groundAt(depth) + (random() - .5) * 9 * scale,
          tilt: (random() - .5) * .15, sunk: stop < .3 ? 0 : 6 + random() * 20, delay: random(),
        };
        if (fits(grave, words, clear)) graves.push(grave);
        x += (sheet.width + 34 + random() * 70) * scale;
      }
    }
    graves.sort((a, b) => a.y - b.y);
    acts.cast({ width, graves, finished: shipped, plot, words: { left: words.left, right: words.right, bottom: clear - 12 } });
    fence = buildFence(seeded(5));
  }

  function fits({ sheet, x, y, scale, depth }: Grave, words: DOMRect, clear: number): boolean {
    const right = x + sheet.width * scale;
    const top = y - (sheet.height + 6) * scale;
    // Nothing rises behind the words.
    if (top < clear && right > words.left - 24 && x < words.right + 24) return false;
    // Nobody is buried under the path.
    if (right + 14 * scale > width / 2 - places.path * unit * depth && x - 14 * scale < width / 2 + places.path * unit * depth) return false;
    // Only the far rows show behind the empty plot, so its outline reads against the dark.
    if (right > plot.x - 26 * plot.scale && x < plot.x + 236 * plot.scale && y > plot.y - 138 * plot.scale) return false;
    return shipped.every(spot => {
      if (right < spot.x - 26 * spot.scale || x > spot.x + 236 * spot.scale) return true;
      return y > spot.y - 40 * spot.scale ? top > spot.y + 8 : y < spot.y - 96 * spot.scale;
    });
  }

  /** A railing along the horizon, given up on here and there. It runs outwards from the gate. */
  function buildFence(random: Random): Sheet[] {
    const scale = unit * GATE.depth;
    const start = GATE.width * scale / 2 + 5;
    const tall = Math.max(7, 74 * scale);
    const step = Math.max(5, 52 * scale);
    return [-1, 1].map(side => {
      const sheet = new Sheet(1, 1);
      let gap = 0;
      for (let x = start; x < width / 2 + step; x += step) {
        if (gap > 0) { gap--; if (random() < .3) sheet.line(side * x, 0, side * x, tall * random()); continue; }
        if (random() < .055) gap = 3 + Math.floor(random() * 6);
        sheet.line(side * x, 0, side * x, tall).line(side * x, tall * .78, side * (x + step), tall * .78);
      }
      return sheet;
    });
  }

  // ── Drawing ──

  function drawGrounds(pen: Pen, alpha: number): void {
    const opened = ease(built, 0, .8);
    const line = groundAt(GATE.depth);
    const scale = unit * GATE.depth;
    pen.save();
    pen.globalAlpha = alpha;
    pen.lineWidth = 1;
    pen.translate(Math.round(width / 2) + .5, Math.round(line) + .5);
    pen.strokeStyle = colors.grey(58);
    for (const side of fence) rule(pen, side, opened);
    pen.beginPath();
    pen.moveTo(-width / 2 * opened, 0);
    pen.lineTo(width / 2 * opened, 0);
    pen.stroke();

    // The gate is a browser window with nothing in it.
    pen.strokeStyle = colors.grey(132);
    const [half, tall] = [GATE.width * scale / 2, GATE.height * scale];
    pen.fillStyle = colors.paper;
    pen.fillRect(-half, -tall, half * 2, tall + 1);
    const lintel = tall * .8;
    const dot = Math.max(2, tall * .07);
    const gate = new Sheet(1, 1).line(-half, 0, -half, tall + 2).line(-half - 2, tall, half + 2, tall).line(half, tall + 2, half, 0).line(-half, lintel, half, lintel);
    for (let i = 0; i < 3; i++) gate.box(-half + dot * (1.2 + i * 1.9), lintel + (tall - lintel - dot) / 2, dot, dot);
    rule(pen, gate, opened);

    // The path runs from the gate to the reader.
    pen.strokeStyle = colors.grey(74);
    const near = places.path * unit;
    const drop = height + 4 - line;
    pen.beginPath();
    for (const side of [-1, 1]) {
      pen.moveTo(side * half * .9, 0);
      pen.lineTo(side * mix(half * .9, near, opened), drop * opened);
    }
    pen.stroke();
    pen.restore();
  }

  function drawPlot(pen: Pen): void {
    const { sheet, written } = page;
    if (finishing) { drawFinished(pen, { ...plot, sheet }, mix(.85 * drawn / sheet.length, 2, finishing)); return; }
    const progress = drawn / sheet.length;
    const alpha = ease(built, .5, 1);
    drawStone(pen, { ...plot, sheet, tilt: -.052 * lean, sunk: 15 * lean }, {
      progress, plan: mix(drawn < sheet.framed ? .62 : .42, .16, lean), shade: mix(238, 150, lean), alpha, working: !leaning && drawn < written + 1,
    });
    if (drawn > 1) return;
    // The pen waits at the corner where the frame starts.
    pen.save();
    pen.globalAlpha = alpha;
    pen.fillStyle = '#f0f0f0';
    pen.fillRect(plot.x - 2, plot.y - 4, 4, 4);
    pen.restore();
  }

  function draw(): void {
    const { pen } = prepare(canvas);
    if (!room) return;
    const alpha = 1 - ease(finishing, 0, .8);
    drawGrounds(pen, alpha);
    const items: (Grave | Spot)[] = [...graves, ...shipped].sort((a, b) => a.y - b.y);
    for (const item of items) {
      if (!('stop' in item)) {
        pen.globalAlpha = alpha;
        drawFinished(pen, item, 2 * clamp((built - .3) / .7));
        pen.globalAlpha = 1;
        continue;
      }
      acts.draw(pen, item, { progress: item.stop * ease(built, item.delay * .4, item.delay * .4 + .6), shade: mix(56, 112, item.depth), alpha });
    }
    drawPlot(pen);
  }

  // ── Movement ──
  // Frames run only while the yard is first drawn, the pen has something to catch up with, or a page is being finished.

  function frame(now: number): void {
    request = 0;
    const elapsed = lastFrame ? Math.min(48, now - lastFrame) : 16;
    const approach = (from: number, to: number, time: number, near: number) => Math.abs(to - from) < near ? to : from + (to - from) * (1 - Math.exp(-elapsed / time));
    const wanted = reached(page, text.trim().length);
    built = Math.min(1, built + elapsed / BUILD_MS);
    if (!finishing) drawn = approach(drawn, wanted, wanted > drawn ? 130 : 90, 1);
    lean = approach(lean, leaning ? 1 : 0, leaning ? 420 : 110, .004);
    const acting = built === 1 && acts.advance(text || finishing ? null : pointedAt, elapsed / 1000);
    if (finishing) finishing = Math.min(1, finishing + elapsed / FINISH_MS);
    draw();
    if (finishing === 1) { takeOff(); return; }
    const moving = built < 1 || drawn !== wanted || lean !== (leaning ? 1 : 0) || finishing > 0 || acting;
    lastFrame = moving ? now : 0;
    if (moving) wake();
  }

  function wake(): void {
    if (finishing && !root.offsetParent) { stopWork(); root.classList.remove('is-finishing'); return; }
    if (!request && root.offsetParent && (finishing || content.offsetParent)) request = requestAnimationFrame(frame);
  }

  /** The finished page leaves the ground and becomes the question at the top of the answer. */
  function takeOff(): void {
    const { left, top } = root.getBoundingClientRect();
    const { x, y, scale } = plot;
    const { width: wide, height: tall, bars } = page.sheet;
    const to = target?.getBoundingClientRect();
    stopWork();
    root.classList.remove('is-finishing');
    if (!to?.width) return;
    const marks = bars.slice(0, -1).map(([bx, by, long, high]) => `<rect x="${bx}" y="${tall - by - high}" width="${long}" height="${high}"/>`).join('');
    const sheet = flight = el('div', { className: 'chat-page', 'aria-hidden': 'true', innerHTML: `<svg viewBox="0 0 ${wide} ${tall}" preserveAspectRatio="none">${marks}</svg>` });
    document.body.appendChild(sheet);
    const place = (box: { left: number; top: number; width: number; height: number }, radius: string): Keyframe =>
      ({ left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, borderRadius: radius });
    sheet.firstElementChild!.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FLIGHT_MS * .7, easing: 'ease-in', fill: 'both' });
    sheet.animate([
      place({ left: left + x, top: top + y - tall * scale, width: wide * scale, height: tall * scale }, '0px'),
      place(to, getComputedStyle(target!).borderRadius),
    ], { duration: FLIGHT_MS, easing: 'cubic-bezier(.6, 0, .15, 1)', fill: 'both' }).onfinish = () => {
      sheet.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'both' }).onfinish = () => sheet.remove();
    };
  }

  function stopWork(): void {
    cancelAnimationFrame(request);
    clearTimeout(settling);
    request = lastFrame = finishing = lean = drawn = 0;
    leaning = false;
    text = '';
    page = draftOf('');
    pointedAt = null;
    acts.reset();
  }

  // Runs before the browser paints, so the yard never shows late or at the wrong size.
  function measure(): void {
    if (finishing || !root.clientWidth || !content.offsetParent) return;
    layout();
    draw();
    wake();
  }
  new ResizeObserver(measure).observe(root);
  document.fonts.ready.then(measure);

  return {
    root,
    draft(next) {
      const trimmed = next.trim();
      if (trimmed === text || finishing || !content.offsetParent) return;
      if (trimmed) {
        page = draftOf(trimmed);
        // Another question starts on the same frame.
        if (!trimmed.startsWith(text) && !text.startsWith(trimmed)) drawn = Math.min(drawn, page.sheet.framed);
        drawn = Math.min(drawn, page.written);
      }
      text = trimmed;
      leaning = false;
      clearTimeout(settling);
      if (text && !reducedMotion.matches) settling = window.setTimeout(() => { leaning = true; wake(); }, ABANDONED_AFTER_MS);
      wake();
    },
    play(position) {
      if (position === pointedAt || (position !== null && (finishing || !content.offsetParent))) return;
      pointedAt = position;
      wake();
    },
    finish(question, bubble, opening, solved) {
      // A question without an answer is not finished: nothing is left standing for it.
      if (!solved) { stopWork(); return; }
      // On a narrow screen the page would fly over the answer.
      const seen = opening && room && width > 540 && !!root.offsetParent && built > 0;
      page = draftOf(question);
      answered.unshift(page.sheet);
      answered.length = Math.min(answered.length, MAX_ANSWERED);
      if (!seen || reducedMotion.matches) { stopWork(); return; }
      clearTimeout(settling);
      drawn = Math.min(drawn, page.written);
      lean = 0;
      leaning = false;
      finishing = .001;
      target = bubble;
      built = 1;
      root.classList.add('is-finishing');
      wake();
    },
    reopen() {
      stopWork();
      flight?.remove();
      root.classList.remove('is-finishing');
      measure();
    },
  };
}
