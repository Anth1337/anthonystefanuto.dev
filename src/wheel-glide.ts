// A mouse wheel moves in clicks of about 100 pixels. Browsers do not always smooth them, and never on Windows with its
// animation effects off, so the page would jump. Here each click moves the destination, and the page glides there.
const GLIDE_MS = 110;

/** Whether this comes from a wheel that clicks. Trackpads and fine wheels are smooth already. */
function clicks(event: WheelEvent): boolean {
  // Read before deltaY: Firefox only reports lines to pages that ask.
  if (event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL) return true;
  // One click is 120 here, whatever the distance. For a trackpad it is always three times the distance.
  const { wheelDeltaY = 0 } = event as WheelEvent & { wheelDeltaY?: number };
  return wheelDeltaY !== 0 && wheelDeltaY % 120 === 0 && Math.abs(wheelDeltaY + 3 * event.deltaY) > 1;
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

/** Smooths the mouse wheel over `root`, which scrolls with the window. */
export function glideWheel(root: HTMLElement): void {
  let request = 0;
  let lastFrame = 0;
  let destination = 0;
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
    position += (destination - position) * (1 - Math.exp(-elapsed / GLIDE_MS));
    lastFrame = now;
    if (Math.abs(destination - position) < .5) position = destination;
    window.scrollTo({ top: position, behavior: 'instant' });
    if (position !== destination) request = requestAnimationFrame(frame);
  }

  root.addEventListener('wheel', event => {
    if (event.defaultPrevented || !event.cancelable || event.ctrlKey || event.shiftKey || !clicks(event) || !event.deltaY
      || scrollsInside(event.target as Element, root, event.deltaY > 0)) { stop(); return; }
    event.preventDefault();
    if (!request) {
      position = destination = scrollY;
      lastFrame = performance.now();
      request = requestAnimationFrame(frame);
    }
    destination = Math.max(0, Math.min(end(), destination + distance(event)));
  }, { passive: false });
  for (const type of ['keydown', 'pointerdown', 'hashchange', 'popstate']) window.addEventListener(type, stop, { passive: true });
}
