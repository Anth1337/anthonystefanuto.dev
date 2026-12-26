// Drawings that go with a post, by post id. They are optional: a post without one shows its text and contents list.
import { clamp, colors, drawFinished, drawStone, ease, finishedPage, mix, rule, seeded, Sheet, wireframes, type Pen, type Stone, type Wireframe } from './blog-drawing';

/** One drawing told in parts: the intro, then each section. It is drawn on a sheet 400 wide and 300 high. */
export interface Scene {
  /** `progress` runs from 0 to 1 through the part. `still` draws a pose that makes sense without the movement around it. */
  draw(pen: Pen, part: number, progress: number, still: boolean): void;
  /** Words from the post that name what the drawing shows. */
  caption(part: number, progress: number): string;
  /** The progress to show for each part when motion is reduced. */
  poses: number[];
}

const { coral: CORAL, grey } = colors;
const GROUND = 262;

/** Draws with the origin on the ground at `x`. */
function standing(pen: Pen, x: number, draw: () => void): void {
  pen.save();
  pen.translate(x, GROUND);
  draw();
  pen.restore();
}

function sideProjects(): Scene {
  // ── The yard: unfinished projects, back to front ──
  const random = seeded(9);
  const yard = ([
    ['phone', 14, 92, .2, .5], ['site', 52, 95, .2, .7], ['signIn', 124, 91, .2, .3], ['dashboard', 172, 94, .2, .6],
    ['article', 252, 92, .2, .8], ['terminal', 300, 95, .2, .4], ['site', 356, 92, .2, .6],
    ['dashboard', -8, 142, .36, .74], ['article', 104, 146, .36, .34], ['terminal', 176, 140, .36, .82],
    ['signIn', 268, 145, .36, .55], ['phone', 336, 142, .36, .66],
    ['site', 14, 262, .72, .56], ['phone', 312, 266, .72, .4],
  ] as [Wireframe, number, number, number, number][]).map(([name, x, y, scale, stop]): Stone & { stop: number } => ({
    sheet: wireframes[name](random), x, y, scale, stop, tilt: (random() - .5) * .11, sunk: stop > .35 ? 4 + random() * 12 : 0,
  }));
  const nextProject: Stone = { sheet: wireframes.article(seeded(3)), x: 278, y: GROUND, scale: .62, tilt: 0, sunk: 0 };

  // ── The project: one page and one endpoint, built around the problem ──
  const PAGE_X = 142;
  const PAGE_WIDTH = 116;
  const PAGE_HEIGHT = 150;
  const page = new Sheet(PAGE_WIDTH, PAGE_HEIGHT).box(0, 0, PAGE_WIDTH, PAGE_HEIGHT, 3.5);
  const endpoint = new Sheet(1, 1).line(PAGE_WIDTH, 16, PAGE_WIDTH + 40, 16).box(PAGE_WIDTH + 40, 4, 24, 24);
  const pageText = new Sheet(1, 1).text(14, 42, PAGE_WIDTH - 28, 3, 11, () => .6);
  const system = new Sheet(1, 1).box(22, 0, 362, 236, 4).line(22, 212, 384, 212).line(32, 224, 74, 224).line(330, 224, 374, 224);
  // Heights run up from just above the ground.
  const rooms = [
    { name: 'auth', x: 34, y: 4, width: 88, height: 62, cut: .4 },
    { name: 'admin panel', x: 34, y: 74, width: 88, height: 98, cut: .5 },
    { name: 'API versioning', x: 278, y: 4, width: 94, height: 108, cut: .66 },
  ].map(room => ({ ...room, sheet: new Sheet(1, 1).box(room.x, room.y, room.width, room.height, 3) }));

  function drawYard(pen: Pen, part: number, progress: number): void {
    // It leaves once there is a real problem, and is there again at the end.
    const alpha = part === 0 ? 1 : part === 1 ? 1 - ease(progress, 0, .3) : part === 5 ? ease(progress, .05, .5) : 0;
    if (!alpha) return;
    for (const stone of yard) {
      if (part === 5 && stone.scale > .7) continue;
      const reached = part === 0 ? mix(.72, 1, ease(progress, 0, .8)) : 1;
      drawStone(pen, stone, { progress: stone.stop * reached, shade: mix(88, 185, stone.scale), alpha });
    }
  }

  function drawGround(pen: Pen, reach: number): void {
    pen.strokeStyle = grey(85);
    pen.lineWidth = 1;
    pen.beginPath();
    pen.moveTo(200 - 184 * reach, GROUND + .5);
    pen.lineTo(200 + 184 * reach, GROUND + .5);
    pen.stroke();
  }

  function drawProblem(pen: Pen, height: number, size = 1): void {
    pen.fillStyle = CORAL;
    pen.fillRect(PAGE_X + PAGE_WIDTH / 2 - 7 * size, GROUND - height - 7 * size, 14 * size, 14 * size);
  }

  /** Small, and in the way: every pass has to go around it. */
  function drawDetours(pen: Pen, progress: number): void {
    const middle = PAGE_X + PAGE_WIDTH / 2;
    pen.lineWidth = 1.1;
    standing(pen, 0, () => {
      for (let i = 0; i < 9; i++) {
        const drawn = ease(progress, .3 + i * .055, .5 + i * .055);
        if (!drawn) continue;
        const y = i * 24 + 2;
        const top = y + 34 * (1 - i / 9) ** 1.3;
        const half = 18 + i * 9;
        pen.strokeStyle = grey(mix(205, 70, i / 8));
        rule(pen, new Sheet(1, 1).line(16, y, middle - half, y, middle - half, top, middle + half, top, middle + half, y, 384, y), drawn);
      }
    });
  }

  /** The works: an outer frame and rooms nobody asked for, crossed out until one page is left. */
  function drawSystem(pen: Pen, progress: number, still: boolean): void {
    const drawn = ease(progress, .02, .34);
    pen.lineWidth = 1.1;
    pen.strokeStyle = grey(150);
    standing(pen, 0, () => { pen.globalAlpha = 1 - ease(progress, .74, .9); rule(pen, system, drawn); });
    for (const room of rooms) {
      const strike = still ? 1 : ease(progress, room.cut, room.cut + .07);
      const visible = still ? .65 : 1 - ease(progress, room.cut + .07, room.cut + .16);
      if (!visible) continue;
      standing(pen, 0, () => {
        pen.translate(0, -6);
        pen.globalAlpha = visible;
        pen.strokeStyle = grey(150);
        rule(pen, room.sheet, drawn);
        pen.fillStyle = grey(224);
        const lines = pen.measureText(room.name).width > room.width - 10 ? room.name.split(' ') : [room.name];
        lines.forEach((line, i) => {
          const middle = room.x + room.width / 2;
          const y = -room.y - room.height / 2 + (i - (lines.length - 1) / 2) * 15;
          const half = pen.measureText(line).width / 2 + 5;
          pen.globalAlpha = visible * ease(progress, .2, .34);
          pen.fillText(line, middle, y);
          if (!strike) return;
          pen.globalAlpha = visible;
          pen.strokeStyle = CORAL;
          pen.lineWidth = 1.5;
          pen.beginPath();
          pen.moveTo(middle - half, y);
          pen.lineTo(middle - half + 2 * half * strike, y);
          pen.stroke();
        });
      });
    }
    standing(pen, PAGE_X, () => {
      pen.strokeStyle = grey(mix(150, 232, ease(progress, .6, .9)));
      pen.lineWidth = 1.3;
      rule(pen, page, drawn);
      rule(pen, endpoint, ease(progress, .84, .98));
    });
  }

  /** Seven days, two of them the weekend. The posts at each end do not move. */
  function drawWindow(pen: Pen, progress: number): void {
    const start = PAGE_X - 56;
    const day = 36;
    const drawn = ease(progress, 0, .25);
    standing(pen, PAGE_X, () => {
      pen.strokeStyle = grey(232);
      pen.lineWidth = 1.3;
      rule(pen, page, 1);
      rule(pen, endpoint, 1);
      rule(pen, pageText, ease(progress, .35, .95));
    });
    standing(pen, start, () => {
      pen.strokeStyle = grey(190);
      pen.lineWidth = 1.1;
      pen.beginPath();
      for (let i = 0; i <= 7; i++) if (i / 7 <= drawn) { pen.moveTo(i * day + .5, 8); pen.lineTo(i * day + .5, 24); }
      for (const y of [8.5, 24.5]) { pen.moveTo(0, y); pen.lineTo(7 * day * drawn, y); }
      pen.stroke();
      pen.setLineDash([2, 4]);
      pen.beginPath();
      for (const x of [.5, 7 * day + .5]) { pen.moveTo(x, 0); pen.lineTo(x, -188 * drawn); }
      pen.stroke();
      pen.fillStyle = CORAL;
      const days = ease(progress, .2, .98) * 7;
      for (let i = 0; i < days; i++) pen.fillRect(i * day + 3.5, 12, 30 * clamp(days - i), 9);
    });
  }

  /** Shipped crooked, straightened out afterwards. */
  function drawShipped(pen: Pen, progress: number): void {
    const placed = ease(progress, 0, .42);
    const ugly = 1 - ease(progress, .58, .96);
    const block = (delay: number, [x, y, width, height]: number[], [shiftX, shiftY, turn]: number[]) => {
      const shown = ease(placed, delay * .13, delay * .13 + .3);
      if (!shown) return;
      pen.save();
      pen.translate(x + shiftX * ugly, -y + shiftY * ugly);
      pen.rotate(turn * ugly);
      pen.fillRect(0, -height, width * shown, height);
      pen.restore();
    };
    standing(pen, PAGE_X, () => {
      pen.strokeStyle = pen.fillStyle = CORAL;
      pen.lineWidth = 1.6;
      pen.save();
      pen.translate(PAGE_WIDTH / 2, 0);
      pen.transform(1, -.02 * ugly, -.045 * ugly, 1, 0, 0);
      pen.translate(-PAGE_WIDTH / 2, 0);
      rule(pen, page, 1);
      pen.restore();
      pen.save();
      pen.translate(0, 5 * ugly);
      rule(pen, endpoint, 1);
      pen.restore();
      block(0, [14, 118, 82, 12], [9, 7, .07]);
      block(1, [14, 101, 56, 12], [-9, -1, -.09]);
      [86, 81, 50].forEach((width, i) => block(2 + i * .5, [14, 84 - i * 10, width, 1.6], [i * 9 - 4, i * -3, .05 - i * .06]));
      block(4, [14, 24, 40, 18], [40, -7, -.13]);
      block(5, [PAGE_WIDTH + 48, 12, 8, 8], [5, -3, .3]);
    });
  }

  /** It takes its place among the others. And then the next one. */
  function drawPractice(pen: Pen, progress: number, still: boolean): void {
    const back = ease(progress, 0, .45);
    drawFinished(pen, { sheet: finishedPage, x: mix(121, 96, back), y: GROUND, scale: mix(PAGE_WIDTH / finishedPage.width * 1.3, .66, back) }, 1);
    drawStone(pen, nextProject, {
      progress: ease(progress, .55, 1) * .5, plan: ease(progress, .45, .7), shade: 224, working: !still && progress > .56 && progress < .97,
    });
  }

  return {
    draw(pen, part, progress, still) {
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      drawYard(pen, part, progress);
      if (part > 0) drawGround(pen, part === 1 ? ease(progress, 0, .35) : 1);
      if (part === 5) { drawPractice(pen, progress, still); return; }
      // Fewer parts, closer look: the view moves in as the rest is cut away.
      const zoom = part === 2 ? mix(1, 1.3, ease(progress, .78, 1)) : part > 2 ? 1.3 : 1;
      pen.save();
      pen.translate(212, GROUND);
      pen.scale(zoom, zoom);
      pen.translate(-212, -GROUND);
      if (part === 1) { drawProblem(pen, 14, ease(progress, .2, .55)); drawDetours(pen, progress); }
      if (part === 2) { drawProblem(pen, mix(14, PAGE_HEIGHT / 2, ease(progress, 0, .2))); drawSystem(pen, progress, still); }
      if (part === 3) { drawProblem(pen, PAGE_HEIGHT / 2); drawWindow(pen, progress); }
      if (part === 4) drawShipped(pen, progress);
      pen.restore();
    },
    caption: (part, progress) => [
      'a graveyard of unfinished side projects',
      'a genuine annoyance',
      progress < .72 ? 'the full system' : 'the absolute minimum version',
      'a weekend or a week, a fixed window',
      progress < .5 ? "a thing I'm working on" : 'a thing that exists',
      'the practice',
    ][part],
    poses: [1, 1, .6, 1, 1, 1],
  };
}

export const scenes: Record<string, () => Scene> = {
  'building-side-projects': sideProjects,
};
