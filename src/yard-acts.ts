// What the graves get up to while a starter question is pointed at: one act for each of the four boxes.
// Every act is a pose for each moment, so it can be left at any point: it runs back the way it came, and two can overlap.
import { clamp, colors, drawGround, drawStone, ease, mix, rule, stand, type Pen, type Spot, type Stone, type Wireframe } from './blog-drawing';

export interface Grave extends Stone { name: Wireframe; depth: number; stop: number; delay: number }

interface Look { progress: number; shade: number; alpha: number }
/** Nothing may rise above the bottom of the `words` from under them. */
interface Stage { width: number; graves: Grave[]; finished: Spot[]; plot: Spot; words: { left: number; right: number; bottom: number } }

export interface Acts {
  /** Gives out the parts again. Call it whenever the graves have moved. */
  cast(stage: Stage): void;
  /** Moves every act on: the `active` one forwards, the others back to rest. False once nothing is left to move. */
  advance(active: number | null, seconds: number): boolean;
  reset(): void;
  draw(pen: Pen, grave: Grave, look: Look): void;
}

/** In seconds, in the order of the boxes. */
const [WALK, TOPPLE, HIDE, DOOR] = [0, 1, 2, 3];
const LENGTHS = [1.6, 1.45, 1.6, 1.5];
const REWIND = 2.6;
/** When the hidden ones dare to look. */
const PEEKS = [.74, 1, 1.14];
/** Where the eyes of each page open: height, and how many. The first two use their window buttons. */
const EYES: Record<Wireframe, [y: number, count: number]> = { site: [148, 2], terminal: [116, 3], dashboard: [160, 2], phone: [169, 2], signIn: [146, 2], article: [198, 2] };
const hasButtons = ({ name }: Grave) => name === 'site' || name === 'terminal';

const { sin, cos, tan, abs, PI, exp } = Math;
const share = (t: number, start: number, end: number) => clamp((t - start) / (end - start));
/** Up and down again. */
const bump = (t: number, start: number, end: number) => sin(PI * share(t, start, end));
/** Arrives a little too far, then comes back. */
const spring = (t: number, start: number, end: number, over = 1.7) => {
  const left = share(t, start, end) - 1;
  return 1 + (over + 1) * left ** 3 + over * left ** 2;
};
/** A knock that dies out. */
const rattle = (t: number, start: number, speed = 24, fade = 9) => t < start ? 0 : sin((t - start) * speed) * exp((start - t) * fade);

const isFramed = ({ sheet, stop }: Grave) => stop * sheet.length >= sheet.framed;

// ── Dominoes ──

/** The right end of the ground a stone stands on, which it falls over. */
const heel = ({ x, sheet, scale, tilt }: Grave) => x + sheet.width * scale * (1 + cos(tilt)) / 2;

/** How far a stone can fall before it meets the edge from (ax, ay) to (bx, by), measured from its heel. */
function meets(reach: number, ax: number, ay: number, bx: number, by: number): number {
  const [dx, dy] = [bx - ax, by - ay];
  const a = dx * dx + dy * dy;
  const b = ax * dx + ay * dy;
  const root = b * b - a * (ax * ax + ay * ay - reach * reach);
  if (a < 1e-6 || root <= 0) return PI / 2;
  const [from, to] = [clamp((-b - Math.sqrt(root)) / a), clamp((-b + Math.sqrt(root)) / a)];
  if (from >= to) return PI / 2;
  return Math.min(...[from, to].map(at => clamp(Math.atan2(ax + dx * at, Math.max(0, ay + dy * at)), 0, PI / 2)));
}

export function createActs(): Acts {
  const times = LENGTHS.map(() => 0);
  const speeds = LENGTHS.map(() => 0);
  let stage: Stage | null = null;
  let walker: Grave | null = null;
  let door: Grave | null = null;
  let peekers: Grave[] = [];
  /** For each stone, the one it falls on and how far it may fall before a page that must stay clear. */
  let falls = new Map<Grave, { start: number; next: Grave | null; limit: number }>();
  let order: Grave[] = [];
  let angles = new Map<Grave, number>();

  /** The area that can be seen, in pixels. */
  function seen(grave: Grave): number {
    const { graves, finished, plot, width } = stage!;
    const inFront = [...graves.filter(other => other.y > grave.y && isFramed(other)), ...finished.filter(spot => spot.y > grave.y)];
    const box = ({ x, y, scale, sheet }: Spot) => ({ left: x, right: x + sheet.width * scale, top: y - sheet.height * scale, bottom: y });
    const { left, right, top, bottom } = box(grave);
    let visible = 0;
    for (let i = 0; i < 48; i++) {
      const [px, py] = [mix(left, right, (i % 8 + .5) / 8), mix(top, bottom, (Math.floor(i / 8) + .5) / 6)];
      const covers = (spot: Spot) => { const it = box(spot); return px > it.left && px < it.right && py > it.top && py < it.bottom; };
      if (px > 8 && px < width - 8 && !inFront.some(covers)) visible += covers(plot) ? .5 : 1;
    }
    // Half a stone is a much worse actor than a smaller whole one.
    return (visible / 48) ** 2 * (right - left) * (bottom - top);
  }

  function cast(next: Stage): void {
    stage = next;
    const { graves, finished, plot, width, words } = next;
    const middle = width / 2;
    const centre = ({ x, sheet, scale }: Spot) => x + sheet.width * scale / 2;
    const framed = graves.filter(isFramed);
    const best = (from: Grave[], score: (grave: Grave) => number) => {
      const scores = new Map(from.map(grave => [grave, score(grave)]));
      return from.reduce<Grave | null>((top, grave) => !top || scores.get(grave)! > scores.get(top)! ? grave : top, null);
    };
    // Nobody may stand between the walker and the path.
    const beside = framed.filter(grave => !graves.some(other => other.depth === grave.depth && other !== grave
      && (centre(other) - middle) * (centre(grave) - middle) > 0 && abs(centre(other) - middle) < abs(centre(grave) - middle)));
    // Nor may a finished page be walked in front of, or sat down before.
    const hides = (grave: Grave) => finished.some(spot => {
      const [from, half] = [centre(grave), grave.sheet.width * grave.scale / 2 + 6];
      return spot.y < grave.y && spot.y > grave.y - (grave.sheet.height + 40) * grave.scale
        && Math.max(from, middle) + half > spot.x && Math.min(from, middle) - half < spot.x + (spot.sheet.width + 62) * spot.scale;
    });
    const standsUp = ({ sheet, scale, y }: Grave) => y - (sheet.height + 56) * scale > words.bottom;
    walker = best(beside, grave => seen(grave) / (1 + abs(centre(grave) - middle) / 300) * (hides(grave) ? .001 : 1) * (standsUp(grave) ? 1 : .01));
    // A blank page opening on a blank room says nothing, so a door needs something drawn on it. Better a second part for the walker than one nobody can make out.
    const drawnOn = ({ sheet, stop }: Grave) => clamp((stop * sheet.length - sheet.framed) / (sheet.length * .25), .15);
    door = best(framed, grave => seen(grave) * drawnOn(grave) * (grave === walker ? .5 : 1));
    // The buttons at the top of a window look a lot like eyes.
    const eyes = (grave: Grave) => hasButtons(grave) ? 1.5 : 1;
    const first = best(framed, grave => seen(grave) * eyes(grave));
    const apart = (from: Grave[]) => framed.filter(grave => from.every(other => abs(centre(other) - centre(grave)) > width * .2));
    const second = first && best(apart([first]), grave => seen(grave) * eyes(grave));
    const third = first && second && best(apart([first, second]), grave => seen(grave) * eyes(grave));
    peekers = [first, second, third].filter(grave => grave !== null);

    order = [...graves].sort((a, b) => b.x - a.x);
    falls = new Map(order.map((grave, i) => {
      const at = heel(grave);
      const reach = grave.sheet.height * grave.scale;
      let limit = PI / 2;
      // Finished pages hold whatever leans on them.
      for (const spot of finished) {
        if (spot.x > at - 8 && grave.y > spot.y - 24 * spot.scale) limit = Math.min(limit, meets(reach, spot.x - at, 0, spot.x - at, spot.sheet.height * spot.scale + grave.y - spot.y));
      }
      // Whoever would fall on the empty plot only teeters.
      if (plot.x > at - 8 && plot.x - at < reach && grave.y > plot.y - plot.sheet.height * plot.scale * .5) limit = Math.min(limit, .2);
      // Falling lifts the far corner. Without the room for that, it teeters as well.
      const [wide, tall, space] = [grave.sheet.width * grave.scale, reach - grave.sunk * grave.scale, grave.y - words.bottom];
      const highest = Math.hypot(wide, tall);
      if (space < highest && at + reach > words.left && grave.x < words.right) limit = Math.min(limit, Math.max(0, Math.atan2(wide, tall) - Math.acos(clamp(space / highest))));
      const neighbour = order.slice(0, i).reverse().find(other => other.depth === grave.depth) ?? null;
      return [grave, { start: .02 + .74 * clamp(grave.x / width) + grave.delay * .05, next: neighbour, limit }];
    }));
  }

  /** From the last stone to the first, so each one knows what it can rest on. */
  function topple(t: number): void {
    angles = new Map();
    if (!t) return;
    for (const grave of order) {
      const { start, next, limit } = falls.get(grave)!;
      let stop = limit;
      if (next) {
        const [scale, at, angle] = [next.scale, heel(next), angles.get(next)!];
        const reach = (grave.sheet.height - grave.sunk) * grave.scale;
        const turn = (x: number, y: number): [number, number] => [at + x * cos(angle) + y * sin(angle) - heel(grave), y * cos(angle) - x * sin(angle)];
        const [wide, tall, deep] = [next.sheet.width * scale, (next.sheet.height - next.sunk) * scale, -next.sunk * scale];
        stop = Math.min(stop, meets(reach, ...turn(-wide, deep), ...turn(-wide, tall)), meets(reach, ...turn(0, deep), ...turn(-wide, deep)));
      }
      const since = Math.max(0, t - start);
      const time = .4 * (stop / (PI / 2)) ** (1 / 2.3);
      const fallen = PI / 2 * (since / .4) ** 2.3;
      const bounce = since > time ? abs(rattle(since, time, 20, 11)) * .1 : 0;
      angles.set(grave, Math.max(0, Math.min(fallen, stop) - Math.min(bounce, stop * .3)));
    }
  }

  // ── One stone ──

  /** Stones brighten while they are up to something, so the act can be seen without looking straight at it. */
  function lit(grave: Grave): number {
    const passed = times[TOPPLE] - falls.get(grave)!.start;
    const falling = passed > 0 ? 64 * ease(passed, 0, .16) - 40 * ease(passed, .35, .8) : 0;
    const turn = peekers.indexOf(grave);
    return falling + (turn < 0 ? 0 : (turn ? 40 : 60) * ease(times[HIDE], .5, .7));
  }

  /** Where a stone hides, and whether it dares to look. */
  function hidden(grave: Grave, t: number): { sunk: number; tilt: number } {
    const start = abs(grave.x / stage!.width - .5) * .26 + grave.delay * .06;
    const deep = grave.sheet.height + 12 - grave.sunk;
    let sunk = -5 * bump(t, start, start + .14) + deep * share(t, start + .1, start + .32) ** 2.2;
    let tilt = 0;
    const turn = peekers.indexOf(grave);
    if (turn >= 0) {
      const at = PEEKS[turn];
      sunk -= spring(t, at, at + .24, 2.2) * (turn ? 40 : 46) * (t > at ? 1 : 0);
      const side = grave.x < stage!.width / 2 ? 1 : -1;
      // The first one looks the other way before it looks at the question.
      tilt = side * (turn ? .09 * ease(t, at + .1, at + .24) : .18 * ease(t, at + .4, at + .54) - .08 * ease(t, at + .1, at + .24)) - grave.tilt * share(t, at, at + .1);
    }
    return { sunk, tilt };
  }

  /** They open wide, look one way and then the other, and blink once. */
  function drawEyes(pen: Pen, grave: Grave, turn: number, shade: number, t: number): void {
    const eyes = EYES[grave.name];
    const at = PEEKS[turn];
    const open = ease(t, at + .04, at + .2);
    if (!open) return;
    const { scale, x, y } = grave;
    const side = grave.x < stage!.width / 2 ? 1 : -1;
    const look = side * (turn === 0 ? mix(-1, 1, ease(t, at + .38, at + .48)) : 1);
    const lids = 1 - bump(t, at + .66, at + .78);
    const size = hasButtons(grave) ? 6 + 9 * open : 15 * open;
    pen.save();
    pen.translate(x, y);
    pen.scale(scale, scale);
    pen.beginPath();
    pen.rect(-400, -400, 1200, 400);
    pen.clip();
    stand(pen, grave);
    // On the part of the page that can be seen.
    pen.translate(Math.max(0, 4 - x) / scale, 0);
    pen.strokeStyle = colors.grey(shade);
    pen.lineWidth = 1.15 / scale;
    pen.fillStyle = colors.paper;
    pen.fillRect(4, -eyes[0] - 7, eyes[1] * 14 + 6 * open, 14);
    for (let i = 0; i < eyes[1]; i++) {
      const tall = size * Math.max(.06, lids);
      const middle = 11 + i * 10 + (3 + i * 9) * open;
      pen.strokeRect(middle - size / 2, -eyes[0] - tall / 2, size, tall);
      if (lids < .5) continue;
      pen.fillStyle = colors.grey(212);
      const pupil = 4 + 2.5 * open;
      pen.fillRect(middle - pupil / 2 + look * 3 * open, -eyes[0] - pupil / 2 - 2 * open, pupil, pupil);
    }
    pen.restore();
  }

  function drawLegs(pen: Pen, width: number, tilt: number, hip: number, phase: number, way: number, swing: number): void {
    pen.beginPath();
    for (const foot of [0, 1]) {
      const along = phase / 2 + foot / 2;
      const step = along - Math.floor(along);
      const moved = ease(step, .5, 1);
      const x = (foot ? .24 : -.24) * width;
      const top = -hip + x * tan(tilt);
      const lift = sin(PI * share(step, .5, 1)) * 13 * swing;
      const end = x + way * (moved - step + .25) * 62 * swing;
      pen.moveTo(x, top);
      pen.lineTo((x + end) / 2 + way * (3 + lift * .5), (top - lift) / 2);
      pen.lineTo(end, -lift);
      pen.lineTo(end + way * 11, -lift);
    }
    pen.stroke();
  }

  function drawWalker(pen: Pen, grave: Grave, look: Look, t: number): void {
    const { sheet: { width }, scale, x, y, sunk, tilt } = grave;
    const far = (stage!.width / 2 - x) / scale - width / 2;
    const way = Math.sign(far);
    const up = t > .18 ? spring(t, .18, .42, 2.4) : 0;
    const sat = share(t, 1.26, 1.38) ** 2;
    const gone = ease(t, .36, 1.28);
    const steps = 2 * Math.max(2, Math.round(abs(far) / 74));
    const swing = share(t, .34, .5) * (1 - share(t, 1.14, 1.28));
    const phase = gone * steps;
    const legs = 38 * up * (1 - sat) + abs(sin(PI * phase)) * 5 * swing;
    const depth = sunk * (1 - clamp(up)) + 5 * sat + 9 * bump(t, 0, .22) + 7 * bump(t, 1.38, 1.52);
    const lean = mix(tilt, -tilt * .8, gone) + way * .07 * swing + sin(PI * phase) * .055 * swing + rattle(t, 1.38, 22, 14) * .05 * way;
    const shade = mix(look.shade, 176, ease(t, 0, .3));

    pen.save();
    pen.globalAlpha = look.alpha;
    pen.translate(x, y);
    pen.scale(scale, scale);
    drawGround(pen, width, scale, look.shade, 1 - clamp(up));
    pen.translate(far * gone, 0);
    pen.globalAlpha = look.alpha * sat;
    if (sat) drawGround(pen, width, scale, shade);
    pen.globalAlpha = look.alpha;
    pen.beginPath();
    pen.rect(-600, -600, 1400, 600.5);
    pen.clip();
    pen.translate(width / 2, 0);
    pen.strokeStyle = colors.grey(shade);
    pen.lineWidth = 1.5 / scale;
    if (legs > 1) drawLegs(pen, width, lean, legs - depth, phase, way, swing);
    pen.translate(-width / 2, 0);
    stand(pen, { ...grave, sunk: depth - legs, tilt: lean });
    drawFace(pen, grave, look.progress, shade);
    pen.restore();
  }

  function drawDoor(pen: Pen, grave: Grave, look: Look, t: number): void {
    const { sheet, scale, x, y, sunk, tilt } = grave;
    const { width, height } = sheet;
    const shade = mix(look.shade, 176, ease(t, 0, .14));
    const knock = .36 * (bump(t, .02, .13) + bump(t, .17, .28));
    const angle = knock + 1.22 * (t > .36 ? spring(t, .36, .8, 1.5) : 0);
    const sill = sunk + width / 2 * tan(abs(tilt)) + 1;
    // It opens away from the middle of the page, so the way in faces the question.
    const flip = x + width * scale / 2 > stage!.width / 2;
    const swung = (px: number, py: number): [number, number] => {
      const out = flip ? width - px : px;
      const near = 1 / (1 - out * sin(angle) / (width * 5.5));
      const across = out * cos(angle) * near;
      return [flip ? width - across : across, -(height * .5 + (py - height * .5) * near)];
    };

    pen.save();
    pen.globalAlpha = look.alpha;
    pen.translate(x, y);
    pen.scale(scale, scale);
    drawGround(pen, width, scale, look.shade);
    stand(pen, grave);

    // The way in: a frame, and steps going down.
    pen.fillStyle = colors.paper;
    pen.fillRect(0, -height, width, height - sill);
    pen.save();
    pen.beginPath();
    pen.rect(-4, -height - 4, width + 8, height + 4 - sill);
    pen.clip();
    pen.strokeStyle = colors.grey(shade * .55);
    pen.lineWidth = 1 / scale;
    pen.beginPath();
    for (let i = 0; i < 5; i++) {
      const inset = width * .2 * (1 - .7 ** i);
      const rise = sill + 42 * (1 - .7 ** i);
      pen.moveTo(inset, -rise);
      pen.lineTo(width - inset, -rise);
    }
    const [inset, rise] = [width * .2 * (1 - .7 ** 4), sill + 42 * (1 - .7 ** 4)];
    pen.moveTo(0, -height); pen.lineTo(inset, -height + 14); pen.lineTo(inset, -rise);
    pen.moveTo(width, -height); pen.lineTo(width - inset, -height + 14); pen.lineTo(width - inset, -rise);
    pen.moveTo(inset, -height + 14); pen.lineTo(width - inset, -height + 14);
    pen.stroke();

    // Somebody is in.
    const out = t > .8 ? spring(t, .8, 1.06, 2) : 0;
    if (out) {
      const size = Math.min(1.2, height / 120, width / 90);
      pen.save();
      pen.translate(clamp(width * (flip ? .4 : .6), 22 - x / scale, (stage!.width - x) / scale - 26), -sill - mix(-62, 14, out) * size);
      pen.rotate((flip ? -1 : 1) * .2 * bump(t, .98, 1.2) + rattle(t, 1.16, 20, 8) * .22);
      pen.scale(size, size);
      pen.beginPath();
      for (const [px, py] of [[-14, -52], [-14, -8], [-4, -17], [3, 0], [11, -3.5], [4, -20], [18, -20]]) pen.lineTo(px, py);
      pen.closePath();
      pen.fillStyle = colors.grey(212);
      pen.fill();
      pen.restore();
    }
    pen.restore();
    pen.strokeStyle = colors.grey(shade);
    pen.lineWidth = 1.15 / scale;
    pen.strokeRect(0, -height, width, height - sill);

    // The page itself is the door.
    pen.beginPath();
    for (const [px, py] of [[-3.5, sill], [-3.5, height + 3.5], [width + 3.5, height + 3.5], [width + 3.5, sill]]) pen.lineTo(...swung(px, py));
    pen.closePath();
    pen.clip();
    pen.beginPath();
    for (const [px, py] of [[0, sill], [0, height], [width, height], [width, sill]]) pen.lineTo(...swung(px, py));
    pen.closePath();
    pen.fillStyle = colors.paper;
    pen.fill();
    pen.stroke();
    pen.lineWidth = 1.15 / scale;
    rule(pen, sheet, look.progress, 0, swung);
    pen.restore();
  }

  function drawFace(pen: Pen, { sheet, scale }: Grave, progress: number, shade: number): void {
    if (progress * sheet.length >= sheet.framed) {
      pen.fillStyle = colors.paper;
      pen.fillRect(0, -sheet.height, sheet.width, sheet.height);
    }
    pen.strokeStyle = colors.grey(shade);
    pen.lineWidth = (scale > .6 ? 1.15 : .9) / scale;
    rule(pen, sheet, progress);
  }

  return {
    cast(next) { cast(next); topple(times[TOPPLE]); },
    advance(active, seconds) {
      // One grave with both parts has to be back in its place before it starts on the other.
      const busy = walker === door && ((active === WALK && times[DOOR] > 0) || (active === DOOR && times[WALK] > 0));
      if (busy) active = null;
      let moving = busy;
      times.forEach((time, i) => {
        const wanted = i === active ? 1 : -REWIND;
        const end = i === active ? LENGTHS[i] : 0;
        speeds[i] += (wanted - speeds[i]) * (1 - exp(-seconds / .05));
        times[i] = clamp(time + speeds[i] * seconds, 0, LENGTHS[i]);
        if (times[i] === end) speeds[i] = 0; else moving = true;
      });
      topple(times[TOPPLE]);
      return moving;
    },
    reset() { times.fill(0); speeds.fill(0); angles.clear(); },
    draw(pen, grave, look) {
      const away = times[HIDE] ? hidden(grave, times[HIDE]) : { sunk: 0, tilt: 0 };
      const posed = { ...grave, sunk: grave.sunk + away.sunk, tilt: grave.tilt + away.tilt, fallen: angles.get(grave) };
      if (grave === walker && times[WALK]) drawWalker(pen, posed, look, times[WALK]);
      else if (grave === door && times[DOOR]) drawDoor(pen, posed, look, times[DOOR]);
      else {
        const shade = look.shade + lit(grave);
        drawStone(pen, posed, { ...look, shade });
        const turn = peekers.indexOf(grave);
        if (times[HIDE] && turn >= 0) drawEyes(pen, posed, turn, shade, times[HIDE]);
      }
    },
  };
}
