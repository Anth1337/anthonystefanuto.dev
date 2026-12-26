// The ground under the name: the gate of the graveyard from "my mind". Scrolling walks in, along the path, to the page that got finished.
import { clamp, colors, drawFinished, drawStone, ease, finishedPage, mix, prepare, rule, seeded, Sheet, wireframes, type Pen, type Stone, type Wireframe } from './blog-drawing';
import { el } from './ui';

const BUILD_MS = 2600;
/** The quickest the whole walk can go, so a flick of the wheel is still a walk. */
export const WALK_MS = 1000;
/** Depths are measured from where the visitor first stands. At LENS away, one unit is one pixel. */
const LENS = 1000;
const EYE_HEIGHT = 190;
const GATE = 690;
const PAGE = 2380;
/** How far the walk goes: up to the finished page, not past it. */
const WALK = PAGE - 800;
const ROWS = [980, 1190, 1420, 1680, 1960, 2290, 2700, 3250, 4000, 5100, 6800, 9400];
/** Dealt out up close, so neighbours never stall at the same point. */
const STOPS = [.52, .3, .7, .44, .6, .34, .78, .4, .66];
/** Wide screens with little height: no gateposts. The same query is in style.css. */
const SHORT = '(max-height: 560px) and (orientation: landscape)';
/** On a phone, three that are sure to be read: how far off, and pixels from the middle. */
const FRONT: [name: Wireframe, z: number, aside: number][] = [['phone', 1040, -86], ['signIn', 1150, 94], ['phone', 1620, -47]];


interface Grave extends Omit<Stone, 'x' | 'y' | 'scale'> {
  /** The middle of its ground line. */
  across: number;
  z: number;
  stop: number;
  attention: number;
  /** Left out while the ironwork stands in front of it, so the lines do not pile up. */
  veiled?: boolean;
}

/** How far the page scrolls while the gate is held in place. Nothing on phones, where it scrolls away as you walk. See .hero-stage. */
export const heldScroll = (track: HTMLElement) => () => track.offsetHeight - track.firstElementChild!.clientHeight - 1;

/** `section` is what is drawn on, and `track` the taller part of the page that it is held in. */
export function createHeroGate(section: HTMLElement, content: HTMLElement, track: HTMLElement): void {
  const held = heldScroll(track);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = el('canvas', { 'aria-hidden': 'true' }) as HTMLCanvasElement;
  const link = el('a', { href: '#projects', className: 'hero-page' }, el('span', {}, 'Projects'));
  // Out of sight, and so out of the tab order, until it has been drawn.
  link.style.visibility = 'hidden';
  section.prepend(canvas);
  content.after(link);

  let width = 0;
  let height = 0;
  let horizon = 0;
  let unit = 1;
  /** From the middle of the gate to a post, and how wide a post is. */
  let opening = 300;
  let post = 34;
  /** How tall the posts are, up to their caps. */
  let postHeight = 330;
  /** Shortens the leaves where they would reach up into the links, or over the posts. */
  let leafSize = 1;
  let short = false;
  let narrow = false;
  let graves: Grave[] = [];

  let built = 0;
  let walked = 0;
  let fill = 0;
  let onScreen = false;
  let request = 0;
  let lastFrame = 0;
  const eye = { x: 0, y: 0, strength: 0, target: 0 };
  const active = new Set<string>();

  /** The path bends once each way, and is straight ahead at both ends. It is gentler where the gate is narrow. */
  const pathAt = (z: number) => {
    const share = Math.PI * clamp((1 / GATE - 1 / z) / (1 / GATE - 1 / PAGE));
    return opening ** 2 / 1240 * Math.sin(2 * share) * Math.sin(share) ** 2;
  };
  const scaleAt = (z: number) => LENS / Math.max(1, z - walked * WALK) * unit;
  const project = (x: number, y: number, z: number): [x: number, y: number] => {
    const scale = scaleAt(z);
    return [width / 2 + (x - pathAt(GATE + walked * WALK)) * scale, horizon + (EYE_HEIGHT - y) * scale];
  };

  function layout(): void {
    width = section.clientWidth;
    height = section.clientHeight;
    if (!width) return;
    short = window.matchMedia(SHORT).matches;
    narrow = width < 600;
    const below = content.offsetTop + content.offsetHeight;
    // With little height the page matters more than the near ground, which runs off the bottom.
    horizon = below + (short ? 34 : clamp(height * .13, 58, 120));
    unit = short ? height / 500 : (height - horizon) / 340;
    post = narrow ? 14 : width < 1000 ? 24 : 34;
    opening = Math.min(310, (width / 2 - 4) / (LENS / GATE * unit) - post - 9);
    leafSize = Math.min(1, (EYE_HEIGHT + (horizon - below - 6) / (LENS / GATE * unit * .86)) / 294);
    // The posts, finials and all, stop clear below the name.
    const name = content.querySelector<HTMLElement>('.hero-name')!;
    const limit = content.offsetTop + name.offsetTop + name.offsetHeight * .8 + clamp(height * .07, 32, 64);
    postHeight = Math.min(330, EYE_HEIGHT + (horizon - limit) / (LENS / GATE * unit) - 28);
    if (!short) leafSize = Math.min(leafSize, (postHeight - 4) / 294);

    const random = seeded(width < 1000 ? 6 : 8);
    const names = Object.keys(wireframes) as Wireframe[];
    let previous: Wireframe | undefined;
    let dealt = 0;
    graves = [];
    for (const z of ROWS) {
      const reach = width / 2 / (LENS / z * unit) + 220;
      let left = -reach + random() * 160;
      while (left < reach) {
        let name: Wireframe;
        do name = names[Math.floor(random() * names.length)]; while (name === previous);
        previous = name;
        const sheet = wireframes[name](random);
        // Clear ground along the path, and a clear view from the gate to the whole finished page.
        const lane = z < PAGE ? pathAt(z) : 0;
        const view = z < PAGE ? z / PAGE : 0;
        const clear = z < PAGE ? Math.min(128, opening * .8) : z < PAGE + 1000 ? 170 : 0;
        const far = Math.max(lane + clear, 165 * view);
        // On the far side of the path the row starts again at the kerb.
        if (clear && left < far && left + sheet.width > Math.min(lane - clear, -110 * view)) left = far + random() * 40;
        const stop = z < 2300 ? STOPS[dealt++ % STOPS.length] : .2 + .66 * random();
        if (random() > .08) graves.push({
          sheet, across: left + sheet.width / 2, z: z + (random() - .5) * 90, stop,
          tilt: (random() - .5) * .24, sunk: stop < .3 ? 0 : random() * 34, attention: 0,
        });
        left += sheet.width + 40 + random() * 95;
      }
    }
    if (narrow) placeFront();
    graves.sort((a, b) => b.z - a.z);
    veil();
  }

  /** Makes room for the three, and stands them there. */
  function placeFront(): void {
    const random = seeded(3);
    const front = FRONT.map(([name, z, aside]): Grave =>
      ({ sheet: wireframes[name](random), across: aside / (LENS / z * unit), z, stop: .8, tilt: (random() - .5) * .12, sunk: 0, attention: 0 }));
    const overlap = (a: Grave, b: Grave) => Math.abs(a.across / a.z - b.across / b.z) * 2 < (a.sheet.width / a.z + b.sheet.width / b.z) * .9;
    graves = [...graves.filter(grave => !front.some(other => grave.z < other.z + 500 && overlap(grave, other))), ...front];
  }

  /** Behind the leaves and the fence, one drawing deep is plenty: the ironwork is the second. Nearest keep their place. */
  function veil(): void {
    const long = opening * .94;
    const swing = swingAt(0);
    const inner = (opening - Math.cos(swing) * long) * LENS / (GATE + Math.sin(swing) * long) * unit;
    const taken = new Set<string>();
    const cell = 8;
    for (let i = graves.length - 1; i >= 0; i--) {
      const grave = graves[i];
      const scale = LENS / grave.z * unit;
      const left = width / 2 + (grave.across - grave.sheet.width / 2) * scale;
      const right = left + grave.sheet.width * scale;
      const cells: string[] = [];
      let crowded = 0;
      for (let x = Math.max(0, left); x < Math.min(width, right); x += cell) {
        if (Math.abs(x - width / 2) < inner) continue;
        for (let y = horizon + (EYE_HEIGHT - grave.sheet.height) * scale; y < horizon + EYE_HEIGHT * scale; y += cell) {
          const key = `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
          cells.push(key);
          if (taken.has(key)) crowded++;
        }
      }
      grave.veiled = crowded > cells.length * .3;
      if (!grave.veiled) for (const key of cells) taken.add(key);
    }
  }

  // ── Drawing ──

  /** How far the leaves stand open. On a phone they are folded further back, out of the way. */
  const swingAt = (share: number) => narrow ? mix(1.57, 1.7, share) : mix(1.28, 1.5, share);

  function drawPath(pen: Pen): void {
    const near = walked * WALK + 460;
    const drawn = ease(built, .12, .72);
    pen.lineWidth = 1;
    pen.strokeStyle = colors.grey(112);
    for (const side of [-1, 1]) {
      const points: number[] = [];
      for (let i = 0; i <= 80; i++) {
        const z = 1 / mix(1 / near, 1 / PAGE, i / 80);
        const [x, y] = project(pathAt(z) + side * 46, 0, z);
        points.push(x, -y);
      }
      const tip = rule(pen, new Sheet(1, 1).line(...points), drawn);
      if (tip && drawn < 1) { pen.fillStyle = '#f0f0f0'; pen.fillRect(tip[0] - 2, tip[1] - 2, 4, 4); }
    }
  }

  function drawGate(pen: Pen): void {
    if (GATE - walked * WALK < 70) return;
    const swing = swingAt(ease(walked, 0, .25));
    const spears = narrow ? 4 : 8;
    for (const side of [-1, 1]) {
      const at = (x: number, y: number, z = GATE): [number, number] => {
        const [px, py] = project(side * x, y, z);
        return [px, -py];
      };
      const box = (sheet: Sheet, x: number, y: number, wide: number, tall: number) => sheet
        .line(...at(x, y - 3), ...at(x, y + tall + 3)).line(...at(x - 3, y + tall), ...at(x + wide + 3, y + tall))
        .line(...at(x + wide, y + tall + 3), ...at(x + wide, y - 3)).line(...at(x + wide + 3, y), ...at(x - 3, y));

      // The leaf, standing open: spears above, and below them the usual stand-in for an image.
      const leaf = new Sheet(1, 1);
      const long = opening * .94;
      const on = (share: number, y: number) => at(opening - Math.cos(swing) * long * share, y, GATE + Math.sin(swing) * long * share);
      const top = (share: number) => 196 * leafSize + 74 * leafSize * Math.sin(share * Math.PI / 2);
      const arch: number[] = [];
      for (let i = 0; i <= 12; i++) arch.push(...on(i / 12, top(i / 12)));
      leaf.line(...on(0, 8), ...on(0, top(0) + 6)).line(...arch).line(...on(1, top(1) + 8), ...on(1, 4))
        .line(...on(1, 14), ...on(0, 14)).line(...on(0, 104), ...on(1, 104)).line(...on(0, 14), ...on(1, 104)).line(...on(0, 104), ...on(1, 14));
      const spear = (sheet: Sheet, point: (dx: number, y: number) => [number, number], bottom: number, tip: number) => sheet
        .line(...point(0, bottom), ...point(0, tip - 20)).line(...point(0, tip - 20), ...point(-4, tip - 12), ...point(0, tip), ...point(4, tip - 12), ...point(0, tip - 20));
      for (let i = 1; i <= spears; i++) spear(leaf, (dx, y) => on(i / (spears + 1) + dx / long, y), 104, top(i / (spears + 1)) + 24);
      const leafDrawn = ease(built, .15, .62);
      if (leafDrawn > .5) {
        pen.fillStyle = colors.paper;
        pen.beginPath();
        for (const [x, y] of [on(0, 14), on(1, 14), on(1, 104), on(0, 104)]) pen.lineTo(x, -y);
        pen.fill();
      }
      pen.strokeStyle = colors.grey(135);
      pen.lineWidth = 1;
      rule(pen, leaf, leafDrawn);

      // The fence. On the right somebody stopped part-way.
      const fence = new Sheet(1, 1);
      const start = opening + post;
      const end = side < 0 ? 1000 : start + 78;
      fence.line(...at(start, 142), ...at(end, 142)).line(...at(start, 24), ...at(end - 12, 24));
      for (let x = start + 24, i = 0; x < end; x += 24, i++) {
        if (side > 0 && i === 2) fence.line(...at(x, 0), ...at(x, 92));
        else spear(fence, (dx, y) => at(x + dx, y), 0, 170);
      }
      rule(pen, fence, ease(built, .3, .85));

      // The post.
      if (short) continue;
      const cap = narrow ? 4 : 6;
      const pillar = new Sheet(1, 1);
      box(pillar, opening, 0, post, postHeight);
      box(pillar, opening - cap, postHeight, post + cap * 2, 10);
      box(pillar, opening + post / 2 - cap * 1.5, postHeight + 10, cap * 3, cap * 3);
      const drawn = ease(built, 0, .4);
      if (drawn > .5) {
        const [x1, y1] = at(opening, postHeight);
        const [x2, y2] = at(opening + post, 0);
        pen.fillStyle = colors.paper;
        pen.fillRect(Math.min(x1, x2), -y1, Math.abs(x2 - x1), y1 - y2);
      }
      pen.strokeStyle = colors.grey(190);
      pen.lineWidth = 1.15;
      rule(pen, pillar, drawn);
    }
  }

  /** Work picks up again as you come near, and never quite gets done. */
  const nearness = (grave: Grave) => 1 - ease(grave.z - walked * WALK, 380, 940);

  function draw(): void {
    const { pen } = prepare(canvas);
    drawPath(pen);
    let pageDrawn = false;
    const drawPage = () => {
      pageDrawn = true;
      const [middle, y] = project(0, 0, PAGE);
      const scale = scaleAt(PAGE);
      const [wide, tall] = [finishedPage.width * scale, finishedPage.height * scale];
      drawFinished(pen, { sheet: finishedPage, x: middle - wide / 2, y, scale }, clamp((built - .55) / .45), fill);
      const shown = ease(built, .7, 1);
      Object.assign(link.style, { visibility: shown ? 'visible' : 'hidden', opacity: `${shown}`, left: `${middle - wide / 2}px`, top: `${y - tall}px`, width: `${wide}px`, height: `${tall}px` });
    };
    for (const grave of graves) {
      const { sheet, across, z, stop, attention } = grave;
      if (!pageDrawn && z < PAGE) drawPage();
      const away = z - walked * WALK;
      const alpha = grave.veiled ? ease(walked, .04, .3) : 1;
      if (away < 150 || !alpha) continue;
      const scale = scaleAt(z);
      const [middle, y] = project(across, 0, z);
      const x = middle - sheet.width * scale / 2;
      if (x > width + 60 * scale || x + (sheet.width + 40) * scale < 0) continue;
      // The path reaches the near ones first.
      const start = clamp((z - 900) / 6000) ** .5 * .5 + .12;
      const near = Math.max(nearness(grave), attention);
      drawStone(pen, { sheet, x, y, scale, tilt: grave.tilt, sunk: grave.sunk }, {
        progress: mix(stop, Math.max(stop, .94), near) * ease(built, start, start + .38),
        plan: near * .8,
        shade: clamp(235 - away * .075, 58, 165) + near * 45,
        working: scale > .35 && near > .04 && near < .96,
        alpha,
      });
    }
    drawGate(pen);
  }

  // ── Movement ──

  /** Moves everything on by `elapsed` milliseconds. Returns whether there is more to come. */
  function advance(elapsed: number): boolean {
    const still = reducedMotion.matches;
    const glide = (from: number, to: number, time: number) => {
      const next = from + (to - from) * (1 - Math.exp(-elapsed / time));
      return Math.abs(to - next) < .003 ? to : next;
    };
    const approach = (from: number, to: number, time: number) => still ? to : glide(from, to, time);
    // The walk follows the visitor's own scrolling, so it stays with reduced motion,
    // which Windows asks for whenever its animation effects are off. The glide evens out any steps in the scrolling.
    const room = held();
    const reached = clamp(-track.getBoundingClientRect().top / (room > 40 ? room * .94 : height * .44));
    const step = glide(walked, reached, 70) - walked;
    walked = built ? walked + clamp(step, -elapsed / WALK_MS, elapsed / WALK_MS) : reached;
    built = still ? 1 : Math.min(1, built + elapsed / BUILD_MS);
    eye.strength = still ? 0 : approach(eye.strength, eye.target, 200);
    fill = approach(fill, active.size ? 1 : 0, 110);
    let moving = built < 1 || walked !== reached || eye.strength !== eye.target || fill !== (active.size ? 1 : 0);
    if (still) return walked !== reached;
    for (const grave of graves) {
      const scale = scaleAt(grave.z);
      const [x, y] = project(grave.across, grave.sheet.height / 2, grave.z);
      const target = eye.strength * Math.exp(-(((x - eye.x) / (150 * scale + 30)) ** 2) - ((y - eye.y) / (130 * scale + 24)) ** 2);
      grave.attention = approach(grave.attention, target < .01 ? 0 : target, target > grave.attention ? 260 : 600);
      if (Math.abs(grave.attention - (target < .01 ? 0 : target)) > .003) moving = true;
    }
    return moving;
  }

  function frame(now: number): void {
    request = 0;
    const moving = advance(lastFrame ? Math.min(48, now - lastFrame) : 16);
    lastFrame = moving ? now : 0;
    draw();
    if (moving) wake();
  }

  /** Frames run only while something is changing and the gate can be seen. */
  function wake(): void {
    if (!request && onScreen && width) request = requestAnimationFrame(frame);
  }

  section.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    const bounds = section.getBoundingClientRect();
    Object.assign(eye, { x: event.clientX - bounds.left, y: event.clientY - bounds.top, target: 1 });
    wake();
  });
  section.addEventListener('pointerleave', () => { eye.target = 0; wake(); });
  const light = (reason: string, on: boolean) => { if (on) active.add(reason); else active.delete(reason); wake(); };
  link.addEventListener('pointerenter', () => light('pointer', true));
  link.addEventListener('pointerleave', () => light('pointer', false));
  link.addEventListener('focus', () => light('focus', link.matches(':focus-visible')));
  link.addEventListener('blur', () => light('focus', false));

  window.addEventListener('scroll', wake, { passive: true });
  window.addEventListener('resize', wake);
  new IntersectionObserver(entries => {
    onScreen = entries[entries.length - 1].isIntersecting;
    lastFrame = 0;
    wake();
  }).observe(section);
  // Runs before the browser paints, so a resize never shows an empty or stretched drawing.
  const refresh = () => { layout(); if (width) { advance(0); draw(); } };
  const sizes = new ResizeObserver(refresh);
  sizes.observe(section);
  sizes.observe(content);
  reducedMotion.addEventListener('change', refresh);
}
