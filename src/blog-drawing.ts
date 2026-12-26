// Drafting tools for the blog drawings: wireframes ruled line by line, some abandoned, some finished.

export type Pen = CanvasRenderingContext2D;
export type Random = () => number;

const CORAL = '#f05a5a';
const PAPER = '#0d0d0d';
export const colors = { coral: CORAL, paper: PAPER, grey: (value: number) => `rgb(${value | 0}, ${value | 0}, ${value | 0})` };

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const mix = (from: number, to: number, share: number) => from + (to - from) * share;
/** How far `value` is from `start` to `end`, eased, from 0 to 1. */
export const ease = (value: number, start: number, end: number) => {
  const share = clamp((value - start) / (end - start));
  return share * share * (3 - 2 * share);
};

/** The same seed always gives the same drawing. */
export function seeded(seed: number): Random {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── Sheets ──

interface Stroke { points: number[]; length: number }
type Bar = [x: number, y: number, width: number, height: number];

/**
 * A drawing as a list of strokes, in the order a person would rule them. x runs right and y runs up from the ground.
 * Progress is a share of the total line length, so any amount is a believable place to stop.
 */
export class Sheet {
  strokes: Stroke[] = [];
  length = 0;
  /** Line length at which the outer frame is complete. */
  framed = 0;
  /** Solid bars, for finished pages. */
  bars: Bar[] = [];

  constructor(readonly width: number, readonly height: number) {}

  line(...points: number[]): this {
    let length = 0;
    for (let i = 2; i < points.length; i += 2) length += Math.hypot(points[i] - points[i - 2], points[i + 1] - points[i - 1]);
    this.strokes.push({ points, length });
    this.length += length;
    return this;
  }

  /** Ruled, not traced: each side can run a little past its corners. */
  box(x: number, y: number, width: number, height: number, over = 0): this {
    return this
      .line(x, y - over, x, y + height + over)
      .line(x - over, y + height, x + width + over, y + height)
      .line(x + width, y + height + over, x + width, y - over)
      .line(x + width + over, y, x - over, y);
  }

  /** The usual stand-in for an image. */
  picture(x: number, y: number, width: number, height: number): this {
    return this.box(x, y, width, height).line(x, y, x + width, y + height).line(x, y + height, x + width, y);
  }

  frame(): this {
    this.box(0, 0, this.width, this.height, 3.5);
    this.framed = this.length;
    return this;
  }

  /** Lines of text from the top down. The last one is short. */
  text(x: number, y: number, width: number, lines: number, gap = 9, random: Random = () => .5): this {
    for (let i = 0; i < lines; i++) this.line(x, y - i * gap, x + width * (i === lines - 1 ? .55 : .82 + random() * .18), y - i * gap);
    return this;
  }
}

// ── What gets drawn ──

export const wireframes = {
  site(random: Random): Sheet {
    const sheet = new Sheet(214, 156).frame().line(0, 140, 214, 140);
    sheet.box(8, 145, 6, 6).box(18, 145, 6, 6).line(150, 148, 166, 148).line(174, 148, 204, 148);
    sheet.box(14, 112, 84, 11).box(14, 96, 62, 11).picture(122, 66, 78, 60).text(14, 84, 84, 3, 8, random);
    for (const x of [14, 78, 142]) sheet.box(x, 14, 58, 38).line(x + 6, 30, x + 38, 30).line(x + 6, 22, x + 48, 22);
    return sheet;
  },
  dashboard(random: Random): Sheet {
    const sheet = new Sheet(252, 176).frame().line(56, 0, 56, 176).box(10, 154, 12, 12);
    for (let i = 0; i < 6; i++) sheet.line(10, 138 - i * 14, 30 + random() * 16, 138 - i * 14);
    sheet.line(56, 152, 252, 152);
    for (const x of [68, 126, 184]) sheet.box(x, 112, 50, 28).line(x + 6, 120, x + 26, 120);
    sheet.line(68, 100, 68, 46, 184, 46);
    const chart: number[] = [];
    for (let i = 0; i < 8; i++) chart.push(72 + i * 15.5, 54 + random() * 14 + i * 3.4);
    return sheet.line(...chart).box(196, 46, 44, 54).text(68, 34, 172, 3, 10, () => 1);
  },
  phone(random: Random): Sheet {
    const sheet = new Sheet(92, 178).frame().line(0, 160, 92, 160).line(34, 169, 58, 169);
    sheet.picture(10, 112, 72, 40).text(10, 102, 72, 3, 8, random);
    for (const y of [52, 26]) sheet.box(10, y, 34, 22).box(48, y, 34, 22);
    sheet.line(0, 18, 92, 18);
    for (const x of [13, 33, 53, 73]) sheet.box(x, 6, 6, 6);
    return sheet;
  },
  signIn(): Sheet {
    return new Sheet(134, 158).frame().picture(55, 116, 24, 24).line(38, 106, 96, 106)
      .box(18, 78, 98, 17).line(25, 86, 60, 86).box(18, 54, 98, 17).line(25, 62, 50, 62)
      .box(18, 27, 98, 19).line(52, 36.5, 82, 36.5).line(40, 15, 94, 15);
  },
  terminal(random: Random): Sheet {
    const sheet = new Sheet(200, 124).frame().line(0, 108, 200, 108).box(8, 113, 6, 6).box(18, 113, 6, 6).box(28, 113, 6, 6);
    for (let i = 0; i < 6; i++) {
      const y = 94 - i * 14;
      if (i % 3 === 0) sheet.line(12, y + 4, 17, y, 12, y - 4).line(24, y, 70 + random() * 60, y);
      else sheet.line(24, y, 60 + random() * 110, y);
    }
    return sheet.box(24, 7, 7, 10);
  },
  article(random: Random): Sheet {
    return new Sheet(140, 206).frame().line(0, 190, 140, 190).line(12, 198, 40, 198)
      .picture(12, 122, 116, 58).box(12, 100, 92, 11).text(12, 88, 116, 4, 9, random)
      .line(12, 48, 128, 48).box(12, 12, 52, 28).box(76, 12, 52, 28);
  },
};
export type Wireframe = keyof typeof wireframes;

/** The finished page: a single page and one endpoint. Deliberately the least of them. */
export const finishedPage = new Sheet(148, 178).frame()
  .line(16, 104, 128, 104).line(16, 92, 120, 92).line(16, 80, 126, 80).line(16, 68, 84, 68)
  .line(148, 15, 184, 15).box(184, 2, 26, 26);
finishedPage.bars = [[16, 142, 104, 13], [16, 122, 72, 13], [16, 26, 48, 20], [193, 11, 8, 8]];

// ── Drawing ──

/** Rules the strokes from one share of the sheet to another. Returns where the pen stopped. `place` puts a point of the sheet on the canvas. */
export function rule(pen: Pen, sheet: Sheet, to: number, from = 0, place = (x: number, y: number): [x: number, y: number] => [x, -y]): [x: number, y: number] | null {
  let left = to * sheet.length;
  let skip = from * sheet.length;
  let tip: [number, number] | null = null;
  pen.beginPath();
  for (const { points, length } of sheet.strokes) {
    if (left <= .5) break;
    if (skip >= length) { skip -= length; left -= length; continue; }
    pen.moveTo(...place(points[0], points[1]));
    let rest = left;
    for (let i = 2; i < points.length && rest > 0; i += 2) {
      const step = Math.hypot(points[i] - points[i - 2], points[i + 1] - points[i - 1]) || 1e-6;
      const share = Math.min(1, rest / step);
      tip = place(mix(points[i - 2], points[i], share), mix(points[i - 1], points[i + 1], share));
      pen.lineTo(...tip);
      rest -= step;
    }
    left -= length;
    skip = 0;
  }
  pen.stroke();
  return tip;
}

/** Where a sheet stands: the left end of its ground line, and its scale. */
export interface Spot { sheet: Sheet; x: number; y: number; scale: number }
/** An abandoned project leans, and may have sunk into the ground. */
export interface Stone extends Spot { tilt: number; sunk: number; /** How far it has fallen over its right end. */ fallen?: number }

interface StoneLook {
  progress: number;
  /** 0 to 1: how clearly the part that was never built shows, as dots. */
  plan?: number;
  shade: number;
  alpha?: number;
  /** Show the pen while it moves. */
  working?: boolean;
}

/** The ground a stone stands on, with a hatched shadow up close. */
export function drawGround(pen: Pen, width: number, scale: number, shade: number, shadow = 1): void {
  pen.lineWidth = 1 / scale;
  pen.strokeStyle = colors.grey(shade * .62);
  pen.beginPath();
  pen.moveTo(-16, 0);
  pen.lineTo(width + 34, 0);
  if (scale > .3) for (let i = 0; i < 5 * shadow; i++) {
    pen.moveTo(width + 6 + i * 6, 0);
    pen.lineTo(width - 4 + i * 7, 5 + (4 - i) * .6);
  }
  pen.stroke();
}

/** From the ground a stone stands on to the lower left corner of its sheet. */
export function stand(pen: Pen, { sheet: { width }, tilt, sunk, fallen = 0 }: Stone): void {
  const heel = width * (1 + Math.cos(tilt)) / 2;
  pen.translate(heel, 0);
  pen.rotate(fallen);
  pen.translate(width / 2 - heel, sunk);
  pen.rotate(tilt);
  pen.translate(-width / 2, 0);
}

export function drawStone(pen: Pen, stone: Stone, { progress, plan = 0, shade, alpha = 1, working = false }: StoneLook): void {
  const { sheet, x, y, scale } = stone;
  const { width, height } = sheet;
  pen.save();
  pen.globalAlpha = alpha;
  pen.translate(x, y);
  pen.scale(scale, scale);

  drawGround(pen, width, scale, shade);

  // Nothing shows below the ground.
  pen.beginPath();
  pen.rect(-400, -400, width + 800, 400);
  pen.clip();
  stand(pen, stone);
  if (progress * sheet.length >= sheet.framed) {
    pen.fillStyle = PAPER;
    pen.fillRect(0, -height, width, height);
  }
  if (plan > .02) {
    pen.strokeStyle = colors.grey(165);
    pen.globalAlpha = alpha * plan * .8;
    pen.setLineDash([2 / scale, 4 / scale]);
    rule(pen, sheet, 1, progress);
    pen.setLineDash([]);
    pen.globalAlpha = alpha;
  }
  pen.strokeStyle = colors.grey(shade);
  pen.lineWidth = (scale > .6 ? 1.15 : .9) / scale;
  const tip = rule(pen, sheet, progress);
  if (working && tip) {
    const size = 4 / scale;
    pen.fillStyle = '#f0f0f0';
    pen.fillRect(tip[0] - size / 2, tip[1] - size / 2, size, size);
  }
  pen.restore();
}

/** The project that got done. `fill` floods it with coral from the ground up. */
export function drawFinished(pen: Pen, { sheet, x, y, scale }: Spot, progress: number, fill = 0): void {
  const { width, height } = sheet;
  pen.save();
  pen.translate(x, y);
  pen.scale(scale, scale);
  pen.lineWidth = 1 / scale;
  pen.strokeStyle = CORAL;
  pen.beginPath();
  pen.moveTo(-26, 0);
  pen.lineTo(mix(-26, width + 92, ease(progress, 0, .4)), 0);
  pen.stroke();
  if (progress > .3) {
    pen.fillStyle = PAPER;
    pen.fillRect(0, -height, width, height);
  }
  const drawFace = (ink: string) => {
    pen.strokeStyle = pen.fillStyle = ink;
    pen.lineWidth = 1.7 / scale;
    rule(pen, sheet, ease(progress, 0, .85));
    sheet.bars.forEach(([left, bottom, long, tall], i) => {
      pen.fillRect(left, -bottom - tall, long * ease(progress, .55 + i * .08, .75 + i * .08), tall);
    });
  };
  drawFace(CORAL);
  if (fill > .001) {
    pen.beginPath();
    pen.rect(0, -height * fill, width, height * fill);
    pen.clip();
    pen.fillStyle = CORAL;
    pen.fillRect(0, -height, width, height);
    drawFace(PAPER);
  }
  pen.restore();
}

/** Matches the canvas to its size on the page and the screen's pixel density, and clears it. */
export function prepare(canvas: HTMLCanvasElement): { pen: Pen; width: number; height: number } {
  const { clientWidth: width, clientHeight: height } = canvas;
  // Small canvases can afford every pixel of a phone screen; at the size of a desktop nobody can see past 2.
  const density = Math.min(window.devicePixelRatio || 1, width * height > 400_000 ? 2 : 3);
  const [deviceWidth, deviceHeight] = [Math.round(width * density), Math.round(height * density)];
  if (canvas.width !== deviceWidth || canvas.height !== deviceHeight) {
    canvas.width = deviceWidth;
    canvas.height = deviceHeight;
  }
  const pen = canvas.getContext('2d')!;
  pen.setTransform(density, 0, 0, density, 0, 0);
  pen.clearRect(0, 0, width, height);
  return { pen, width, height };
}
