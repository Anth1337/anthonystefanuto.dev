// A mouse wheel moves in clicks of about 100 pixels. Browsers do not always smooth them, and never on Windows with its
// animation effects off, so the page would jump. Here each click moves the destination, and the page glides there.
const GLIDE_MS = 95;
/** The quickest the page can go through something it holds in place, such as the gate or the book. */
const HELD_MS = 1000;
const windows = /Windows/.test(navigator.userAgent);

/**
 * Whether this comes from a mouse. Trackpads are smooth already.
 * Mice differ: many send parts of a click, and display scaling changes the distance. So this looks for a trackpad instead.
 */
function fromMouse(event: WheelEvent): boolean {
  // Read before deltaY: Firefox only reports lines to pages that ask.
  if (event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL) return true;
  const { wheelDeltaY = 0 } = event as WheelEvent & { wheelDeltaY?: number };
  // For a trackpad this is three times the distance. On Windows so is a mouse's at some scalings, but in larger steps.
  const trackpad = !wheelDeltaY || Math.abs(wheelDeltaY + 3 * event.deltaY) <= 1;
  return !trackpad || (windows && Math.abs(event.deltaY) >= 30);
}

function distance({ deltaMode, deltaY }: WheelEvent): number {
  if (deltaMode === WheelEvent.DOM_DELTA_LINE) return deltaY * 100 / 3;
  return deltaMode === WheelEvent.DOM_DELTA_PAGE ? deltaY * innerHeight * .9 : deltaY;
}

/** Something inside the page that scrolls by itself, and still has room to. */
function scrollsInside(target: Element, root: HTMLElement, down: boolean): boolean {
  for (let item: Element | null = target; item && item !== root; item = item.parentElement) {
    const room = down ? item.scrollHeight - item.clientHeight - item.scrollTop : item.scrollTop;
    if (room > 1 && item.scrollHeight > item.clientHeight && /auto|scroll/.test(getComputedStyle(item).overflowY)) return true;
  }
  return false;
}

/**
 * Smooths the mouse wheel over `root`, which scrolls with the window.
 * Each of `tracks` holds its first child in place for a while. Through there the page keeps to a pace that can be followed,
 * and a flick ends at the far side, so what happens there is always seen.
 */
export function glideWheel(root: HTMLElement, tracks: HTMLElement[]): void {
  const held = () => tracks.map(track => {
    const from = track.getBoundingClientRect().top + scrollY;
    return { from, to: from + track.offsetHeight - track.firstElementChild!.clientHeight - 1 };
  }).filter(({ from, to }) => to - from > 40);
  let request = 0;
  let lastFrame = 0;
  let destination = 0;
  /** Follows the destination, and the page follows it, so a click starts gently as well as ending gently. */
  let lead = 0;
  let position = 0;
  const end = () => document.documentElement.scrollHeight - innerHeight;
  const stop = () => { cancelAnimationFrame(request); request = 0; };

  function frame(now: number): void {
    request = 0;
    // Something else moved the page, such as a link or the scrollbar. That goes first.
    if (Math.abs(scrollY - position) > 2) return;
    destination = Math.min(destination, end());
    // A frame can be stamped slightly before the click that asked for it.
    const elapsed = Math.max(0, Math.min(48, now - lastFrame));
    const share = 1 - Math.exp(-elapsed / GLIDE_MS);
    lead += (destination - lead) * share;
    const within = held().find(({ from, to }) => position >= from && position < to);
    const most = within ? Math.max((within.to - within.from) / HELD_MS, .4) * elapsed : Infinity;
    position += Math.max(-most, Math.min(most, (lead - position) * share));
    lastFrame = now;
    if (Math.abs(destination - position) < .5 && Math.abs(destination - lead) < .5) position = destination;
    window.scrollTo({ top: position, behavior: 'instant' });
    if (position !== destination) request = requestAnimationFrame(frame);
  }

  root.addEventListener('wheel', event => {
    if (event.defaultPrevented || !event.cancelable || event.ctrlKey || event.shiftKey || !fromMouse(event) || !event.deltaY
      || scrollsInside(event.target as Element, root, event.deltaY > 0)) { stop(); return; }
    event.preventDefault();
    if (!request) {
      position = lead = destination = scrollY;
      lastFrame = performance.now();
      request = requestAnimationFrame(frame);
    }
    const move = distance(event);
    // Turning round takes effect at once.
    if (move * (destination - position) < 0) destination = lead = position;
    const next = move > 0 && held().find(({ to }) => position < to - 1);
    const furthest = next ? Math.min(end(), next.to) : end();
    destination = Math.max(0, Math.min(furthest, destination + move));
  }, { passive: false });
  for (const type of ['keydown', 'pointerdown', 'hashchange', 'popstate']) window.addEventListener(type, stop, { passive: true });
}
