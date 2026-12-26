import './chat.css';
import * as content from './content';
import { createEngine, MAX_QUERY, type Block, type Context, type Part } from './chat-engine';
import { createSuggester, type Suggestion } from './chat-suggest';
import { createYard } from './chat-yard';
import { skillLogos } from './skill-logos';
import { el, experienceEntry, projectCard, projectLinks, socialLinks } from './ui';

const FIRST_CARDS = 4;
const REVEAL_MS = 600;
// One is shown each time the page opens or a new chat starts. A first visit gets the first one.
const TITLES = [
  'What would you like to know about Anthony?',
  'Got a question about Anthony?',
  'Where should we start?',
  'What brings you to Anthony’s portfolio?',
  'Curious what Anthony has built?',
  'Which project should we look at?',
  'Hiring? Ask about Anthony’s work.',
  'What should we talk about?',
];
const PLACEHOLDER = "Ask about Anthony's work";
const EXAMPLES = ['Tell me about Macrova', 'Any AI agent work?', 'Which projects use Python?', 'Type / for shortcuts'];
const EXAMPLE_MS = 3200;

export interface ChatView {
  root: HTMLElement;
  /** Call after the view becomes visible. */
  shown(moveFocus: boolean): void;
  /** Call before the view is hidden. */
  leaving(): void;
}

/** Picks any title except the last one shown, which is remembered between visits. */
function nextTitle(): string {
  const key = 'chat-title';
  let last: string | null = null;
  try { last = localStorage.getItem(key); } catch { /* Storage can be blocked. */ }
  const others = TITLES.filter(title => title !== last);
  const title = last === null ? TITLES[0] : others[Math.floor(Math.random() * others.length)];
  try { localStorage.setItem(key, title); } catch { /* As above. */ }
  return title;
}

export function createChat(): ChatView {
  const engine = createEngine(content);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const touch = window.matchMedia('(pointer: coarse)');
  let context: Context | undefined;
  let turnCount = 0;
  let savedScroll = 0;
  let finishReveal: (() => void) | null = null;

  // ── Structure ──
  const root = el('div', { className: 'chat-view is-empty', id: 'chat' });
  const newChat = el('button', { type: 'button', className: 'chat-pill chat-pill-icon', 'aria-label': 'New chat', title: 'New chat',
    innerHTML: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4H7a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-5"/><path d="M18.4 3.6a1.7 1.7 0 0 1 2.4 2.4L13 13.8l-3.2.8.8-3.2z"/></svg>',
  });
  const views = el('details', { className: 'chat-views' },
    el('summary', { className: 'chat-pill' }, 'Views'),
    el('div', {}, el('a', { href: '#classic' }, 'Original view'), el('a', { href: '/minimal/' }, 'Ultra minimal view'))) as HTMLDetailsElement;
  document.addEventListener('click', event => {
    if (!views.querySelector('summary')!.contains(event.target as Node)) views.open = false;
  });
  views.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !views.open) return;
    views.open = false;
    views.querySelector('summary')!.focus();
  });
  const bar = el('header', { className: 'chat-bar' },
    el('span', { className: 'chat-name' }, 'Anthony Stefanuto'),
    newChat,
    el('a', { href: '#classic', className: 'chat-pill' }, 'Original view'),
    el('a', { href: '/minimal/', className: 'chat-pill chat-pill-minimal' }, 'Ultra minimal view'),
    views,
  );

  const heading = el('h1', { className: 'chat-heading', tabindex: '-1' }, nextTitle());
  const thread = el('div', { className: 'chat-thread' });
  const scroller = el('div', { className: 'chat-scroll' }, el('h1', { className: 'chat-sr-only' }, 'Chat about Anthony Stefanuto'), thread);
  scroller.hidden = true;

  const input = el('textarea', {
    className: 'chat-input', rows: '1', maxlength: String(MAX_QUERY), 'aria-label': 'Ask a question about Anthony',
    'aria-describedby': 'chat-note', placeholder: PLACEHOLDER, enterkeyhint: 'send', autocomplete: 'off', 'aria-autocomplete': 'list', 'aria-controls': 'chat-menu',
  }) as HTMLTextAreaElement;
  const send = el('button', { type: 'submit', className: 'chat-send', 'aria-label': 'Send question',
    innerHTML: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/></svg>',
  }) as HTMLButtonElement;
  const menu = el('ul', { className: 'chat-menu', id: 'chat-menu', role: 'listbox', 'aria-label': 'Suggestions' });
  menu.hidden = true;
  const composer = el('form', { className: 'chat-composer' }, menu, input, send) as HTMLFormElement;
  const note = el('p', { className: 'chat-note' },
    el('span', { id: 'chat-note' }, "Answers come straight from Anthony's portfolio."),
    " Don't like the chat? ", el('a', { href: '#classic' }, 'Try the original view'),
    ' or the ', el('a', { href: '/minimal/' }, 'ultra minimal view'), '.');

  // Two sets of starter questions side by side. One shows; the other is inert until it is slid to.
  const sets = [engine.starters, engine.moreStarters].map((prompts, index, all) => {
    const set = promptList(prompts, 'chat-set', `Suggested questions, set ${index + 1} of ${all.length}`);
    set.boxes.forEach(playOn);
    return set;
  });
  const slides = el('div', { className: 'chat-slides', tabindex: '-1' }, ...sets.map(set => set.list));
  const arrow = (label: string, path: string, step: number) => {
    const button = el('button', { type: 'button', className: 'chat-arrow', 'aria-label': label,
      innerHTML: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`,
    });
    button.addEventListener('click', () => turnTo(shownSet + step));
    return button;
  };
  const previous = arrow('Previous questions', 'm14.5 6-6 6 6 6', -1);
  const next = arrow('Next questions', 'm9.5 6 6 6-6 6', 1);
  const marks = sets.map(() => el('span'));
  const starters = el('div', { className: 'chat-starters' },
    slides, el('div', { className: 'chat-slider-controls' }, previous, el('span', { className: 'chat-marks', 'aria-hidden': 'true' }, ...marks), next));
  let shownSet = 0;
  /** The set a button or key is sliding to, until it gets there. */
  let boundFor: number | null = null;
  markSet();
  const live = el('div', { className: 'chat-sr-only', role: 'status' });
  const yard = createYard(starters);
  root.append(bar, el('main', { className: 'chat-main' }, heading, scroller, composer, note, starters), yard.root, live);

  function promptList(prompts: string[], className: string, label: string): { list: HTMLElement; boxes: HTMLElement[] } {
    const boxes = prompts.map(prompt => {
      const button = el('button', { type: 'button' }, prompt);
      button.addEventListener('click', () => ask(prompt, false));
      return button;
    });
    return { list: el('ul', { className, role: 'list', 'aria-label': label }, ...boxes.map(button => el('li', {}, button))), boxes };
  }

  /** Pointing at a starter box, or reaching it by keyboard, sets off the graves, each position in its own way. */
  function playOn(button: HTMLElement, position: number): void {
    const start = () => yard.play(position);
    const stop = () => yard.play(null);
    button.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') start(); });
    button.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') stop(); });
    button.addEventListener('focus', () => { if (button.matches(':focus-visible')) start(); });
    button.addEventListener('blur', stop);
  }

  // ── The starter slider ──
  function markSet(): void {
    sets.forEach(({ list }, i) => { list.inert = i !== shownSet; });
    marks.forEach((mark, i) => mark.classList.toggle('is-current', i === shownSet));
    // aria-disabled, not disabled: a button that has just been pressed keeps the focus.
    previous.setAttribute('aria-disabled', String(shownSet === 0));
    next.setAttribute('aria-disabled', String(shownSet === sets.length - 1));
  }

  /** Puts the shown set in place. Also needed after the slider was hidden or changed width. */
  function place(behavior: ScrollBehavior): void {
    const left = shownSet * slides.clientWidth;
    boundFor = behavior === 'smooth' && Math.abs(slides.scrollLeft - left) > 1 ? shownSet : null;
    slides.scrollTo({ left, behavior });
  }

  function turnTo(index: number): void {
    if (index < 0 || index >= sets.length || index === shownSet) return;
    // From a box, focus goes to the box in the same position, which the list label announces.
    const position = sets[shownSet].boxes.indexOf(document.activeElement as HTMLElement);
    yard.play(null);
    shownSet = index;
    sets[index].list.inert = false;
    if (position >= 0) sets[index].boxes[position].focus({ preventScroll: true });
    else announce(`Question set ${index + 1} of ${sets.length}`);
    markSet();
    place(reducedMotion.matches ? 'instant' : 'smooth');
  }

  starters.addEventListener('keydown', event => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    turnTo(shownSet + step);
  });
  // A swipe on a touch screen or trackpad scrolls by itself; follow it.
  slides.addEventListener('scroll', () => {
    const width = slides.clientWidth;
    if (!width) return;
    if (boundFor !== null) {
      if (Math.abs(slides.scrollLeft - boundFor * width) > 1) return;
      boundFor = null;
    }
    const index = Math.round(slides.scrollLeft / width);
    if (index === shownSet) return;
    yard.play(null);
    shownSet = index;
    markSet();
  }, { passive: true });
  // A hand on the slider takes over from a slide that is still going.
  for (const type of ['wheel', 'touchstart']) slides.addEventListener(type, () => { boundFor = null; }, { passive: true });
  new ResizeObserver(() => { if (slides.clientWidth) place('instant'); }).observe(slides);

  // ── Results ──
  function projectGrid(projects: content.Project[], prefix: string): HTMLElement {
    const wrap = el('div');
    const grid = el('div', { className: `project-grid${projects.length === 1 ? ' is-single' : ''}` });
    const add = (list: content.Project[]) => list.map(project => grid.appendChild(projectCard(project, prefix)));
    // One leftover card is not worth a button.
    const first = projects.length <= FIRST_CARDS + 1 ? projects.length : FIRST_CARDS;
    add(projects.slice(0, first));
    wrap.appendChild(grid);
    if (first < projects.length) {
      const more = el('button', { type: 'button', className: 'chat-more' }, `Show ${projects.length - first} more projects`);
      more.addEventListener('click', () => {
        const [next] = add(projects.slice(first));
        more.remove();
        next.querySelector<HTMLElement>('.project-title-button')?.focus({ preventScroll: true });
      });
      wrap.appendChild(more);
    }
    return wrap;
  }

  function labelled(links: HTMLElement, className: string): HTMLElement {
    links.classList.add(className);
    links.querySelectorAll<HTMLAnchorElement>('a').forEach(link => {
      const name = link.title.replace(/ \(opens in a new tab\)$/, '');
      if (!link.textContent?.includes(name)) link.append(el('span', {}, name));
    });
    return links;
  }

  function render(block: Block, prefix: string): HTMLElement {
    switch (block.type) {
      case 'projects': return projectGrid(block.projects, prefix);
      case 'experience': {
        const timeline = el('div', { className: 'experience-timeline' }, ...block.entries.map(experienceEntry));
        // A question about one company should not need another tap to see the answer on a phone.
        if (block.entries.length <= 2) timeline.querySelectorAll<HTMLElement>('.mobile-disclosure-toggle[aria-expanded="false"]').forEach(toggle => toggle.click());
        return timeline;
      }
      case 'skills': return el('div', { className: 'chat-skills' }, ...block.groups.map(([title, skills]) => {
        const list = el('ul', { className: 'skill-list', role: 'list' });
        for (const skill of skills) {
          const logo = skillLogos[skill];
          list.appendChild(el('li', {}, ...(logo ? [el('img', { src: logo, alt: '', width: '24', height: '24', loading: 'lazy', className: 'skill-logo' })] : []), el('span', {}, skill)));
        }
        return el('div', {}, ...(title ? [el('h3', {}, title)] : []), list);
      }));
      case 'education': {
        const { school, degree, graduation, logo, courses } = content.education;
        return el('div', { className: 'education-entry' },
          el('img', { className: 'education-logo', src: logo, alt: `${school} logo`, width: '60', height: '60' }),
          el('div', { className: 'education-details' },
            el('h3', {}, school), el('p', { className: 'education-degree' }, degree), el('p', { className: 'education-grad' }, graduation),
            el('p', { className: 'education-courses' }, `Relevant courses: ${courses.join(', ')}`)));
      }
      case 'words': return el('blockquote', { className: 'chat-words' }, ...block.text.map(line => el('p', {}, line)));
      case 'points': return el('ul', { className: 'project-highlights', role: 'list' }, ...block.items.map(item => el('li', {}, item)));
      case 'project-links': return labelled(projectLinks(block.project), 'chat-links');
      case 'contact': return labelled(socialLinks('chat-links'), 'chat-links');
      case 'resume': return el('div', { className: 'chat-links' }, el('a', { href: block.url, target: '_blank', rel: 'noopener noreferrer' }, block.label));
      case 'blog': return el('div', { className: 'chat-posts' }, ...block.posts.map(post => el('article', { className: 'chat-post' },
        el('p', { className: 'chat-post-meta' }, `${post.tag} · ${post.date} · ${post.readTime}`),
        el('h3', {}, post.title),
        el('p', {}, post.excerpt),
        el('a', { href: content.postHash(post) }, 'Read the post'))));
    }
  }

  // ── Conversation ──
  /** Shows the words over a fixed short time, then each part's results. Calling the result finishes at once. */
  function reveal(target: HTMLElement, parts: Part[], prefix: string, done: () => void): () => void {
    const steps = parts.map(part => ({ part, words: part.text.split(' '), line: el('p', { className: 'chat-text' }) }));
    const total = steps.reduce((sum, step) => sum + step.words.length, 0);
    const duration = reducedMotion.matches ? 0 : Math.min(REVEAL_MS, total * 30);
    let index = 0;
    let finished = false;
    let frame = 0;
    const start = performance.now();
    const paint = (shown: number) => {
      let before = 0;
      for (let i = 0; i < steps.length; i++) {
        const { part, words, line } = steps[i];
        if (i >= index && shown > before) {
          if (!line.isConnected) target.appendChild(line);
          line.textContent = words.slice(0, shown - before).join(' ');
          if (shown >= before + words.length) {
            if (part.blocks.length) target.appendChild(el('div', { className: 'chat-results' }, ...part.blocks.map((block, n) => render(block, `${prefix}-${i}-${n}-`))));
            index = i + 1;
          }
        }
        before += words.length;
      }
      if (shown >= total && !finished) { finished = true; done(); }
    };
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      paint(Math.max(1, Math.ceil(progress * total)));
      if (!finished) frame = requestAnimationFrame(tick);
    };
    if (duration) frame = requestAnimationFrame(tick); else paint(total);
    return () => { cancelAnimationFrame(frame); if (!finished) paint(total); };
  }

  function ask(question: string, typed: boolean): void {
    const query = question.trim();
    if (!query) return;
    finishReveal?.();
    finishReveal = null;
    closeMenu();
    stopExamples();
    const answer = engine.answer(query, context);
    // A follow-up such as "tell me more" means nothing in a link, so only offer one for questions that stand alone.
    const said = (parts: Part[]) => parts.map(part => part.text).join('\n');
    const standsAlone = !context || said(engine.answer(query).parts) === said(answer.parts);
    context = answer.context;

    const opening = root.classList.contains('is-empty');
    dockComposer();
    thread.querySelectorAll('.chat-prompts').forEach(list => list.remove());
    const asked = el('h2', { className: 'chat-question', tabindex: '-1' }, el('span', { className: 'chat-sr-only' }, 'You asked: '), query);
    const response = el('div', { className: 'chat-answer' });
    const turn = el('section', { className: 'chat-turn' }, asked, response);
    thread.appendChild(turn);

    // The question goes to the top once; after that the reader is in charge of scrolling.
    const top = turn.offsetTop - thread.offsetTop;
    scroller.scrollTo({ top, behavior: reducedMotion.matches || thread.childElementCount === 1 ? 'instant' : 'smooth' });

    const solved = !answer.intent.split('+').every(intent => ['unknown', 'private', 'offtopic'].includes(intent));
    yard.finish(query, asked, opening, solved);
    finishReveal = reveal(response, answer.parts, `chat-${++turnCount}`, () => {
      if (standsAlone) response.appendChild(copyLink(query));
      if (answer.suggestions.length) response.appendChild(promptList(answer.suggestions, 'chat-prompts', 'Suggested next questions').list);
    });
    announce(answer.parts.map(part => part.text).join(' '));

    // On touch screens a tapped prompt should not raise the keyboard over the answer.
    if (typed || !touch.matches) input.focus({ preventScroll: true }); else asked.focus({ preventScroll: true });
  }

  function copyLink(question: string): HTMLElement {
    const label = el('span', {}, 'Copy link');
    const button = el('button', { type: 'button', className: 'chat-copy', title: 'Copy a link that opens this answer',
      innerHTML: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3A4.5 4.5 0 0 0 13 4.6l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3A4.5 4.5 0 0 0 11 19.4l1-1"/></svg>',
    });
    button.appendChild(label);
    let reset = 0;
    button.addEventListener('click', async () => {
      const url = `${location.origin}${location.pathname}?${new URLSearchParams({ q: question })}`;
      try {
        await navigator.clipboard.writeText(url);
        label.textContent = 'Link copied';
      } catch {
        label.textContent = "Couldn't copy";
      }
      announce(label.textContent);
      clearTimeout(reset);
      reset = window.setTimeout(() => { label.textContent = 'Copy link'; }, 2000);
    });
    return button;
  }

  // ── Suggestions while typing ──
  const suggest = createSuggester(content, [...engine.starters, ...engine.moreStarters]);
  let options: Suggestion[] = [];
  let active = -1;

  function setActive(index: number): void {
    active = index;
    [...menu.children].forEach((item, i) => item.setAttribute('aria-selected', String(i === index)));
    if (index < 0) input.removeAttribute('aria-activedescendant');
    else {
      input.setAttribute('aria-activedescendant', menu.children[index].id);
      menu.children[index].scrollIntoView({ block: 'nearest' });
    }
  }

  function closeMenu(): void {
    options = [];
    menu.hidden = true;
    menu.replaceChildren();
    setActive(-1);
  }

  function openMenu(): void {
    options = suggest(input.value);
    if (!options.length) { closeMenu(); return; }
    menu.replaceChildren(...options.map((option, index) => {
      const item = el('li', { role: 'option', id: `chat-option-${index}`, 'aria-selected': 'false' }, el('span', {}, option.label));
      if (option.hint) item.appendChild(el('span', { className: 'chat-menu-hint' }, option.hint));
      // Keep focus in the input, so the menu is not closed before the click lands.
      item.addEventListener('pointerdown', event => event.preventDefault());
      item.addEventListener('mousedown', event => event.preventDefault());
      item.addEventListener('click', () => choose(index));
      return item;
    }));
    menu.hidden = false;
    // Enter runs the first shortcut, but never replaces a question someone typed out.
    setActive(input.value.trimStart().startsWith('/') ? 0 : -1);
  }

  function choose(index: number): void {
    const { question } = options[index];
    input.value = '';
    resize();
    ask(question, !touch.matches);
  }

  // ── Example questions in the empty input ──
  let exampleTimer = 0;
  function stopExamples(): void {
    clearTimeout(exampleTimer);
    input.classList.remove('is-changing');
    input.placeholder = PLACEHOLDER;
  }
  /** Runs through the examples once, then rests on the last one. */
  function startExamples(index = 0): void {
    clearTimeout(exampleTimer);
    if (reducedMotion.matches || index >= EXAMPLES.length) return;
    exampleTimer = window.setTimeout(() => {
      input.classList.add('is-changing');
      exampleTimer = window.setTimeout(() => {
        input.placeholder = EXAMPLES[index];
        input.classList.remove('is-changing');
        startExamples(index + 1);
      }, 200);
    }, EXAMPLE_MS);
  }

  let announcing = 0;
  function announce(text: string): void {
    live.textContent = '';
    clearTimeout(announcing);
    announcing = window.setTimeout(() => { live.textContent = text; }, 100);
  }

  function dockComposer(): void {
    if (!root.classList.contains('is-empty')) return;
    const from = composer.getBoundingClientRect();
    root.classList.remove('is-empty');
    heading.hidden = starters.hidden = true;
    scroller.hidden = false;
    if (reducedMotion.matches) return;
    composer.animate([{ transform: `translateY(${from.top - composer.getBoundingClientRect().top}px)` }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  }

  function resize(): void {
    input.style.height = 'auto';
    // Hidden elements measure as 0; keep the CSS height until the view is visible.
    if (input.scrollHeight) input.style.height = `${input.scrollHeight}px`;
    send.disabled = !input.value.trim();
  }

  input.addEventListener('input', () => { resize(); openMenu(); yard.draft(input.value); });
  input.addEventListener('blur', closeMenu);
  input.addEventListener('keydown', event => {
    if (options.length && !event.isComposing) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        setActive(active < 0 ? (step > 0 ? 0 : options.length - 1) : (active + step + options.length) % options.length);
        return;
      }
      if (event.key === 'Escape') { event.preventDefault(); closeMenu(); return; }
      if (event.key === 'Enter' && !event.shiftKey && event.keyCode !== 229 && active >= 0) { event.preventDefault(); choose(active); return; }
    }
    // keyCode 229 covers Safari, which ends composition before the Enter keydown arrives.
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    composer.requestSubmit();
  });
  composer.addEventListener('submit', event => {
    event.preventDefault();
    const question = input.value;
    if (!question.trim()) return;
    input.value = '';
    resize();
    ask(question, true);
  });
  composer.addEventListener('click', event => { if (event.target === composer) input.focus(); });

  newChat.addEventListener('click', () => {
    finishReveal?.();
    finishReveal = null;
    context = undefined;
    closeMenu();
    stopExamples();
    startExamples();
    if (location.search) history.replaceState(history.state, '', location.pathname);
    clearTimeout(announcing);
    live.textContent = '';
    thread.replaceChildren();
    scroller.hidden = true;
    heading.textContent = nextTitle();
    heading.hidden = starters.hidden = false;
    root.classList.add('is-empty');
    shownSet = 0;
    markSet();
    place('instant');
    input.value = '';
    resize();
    yard.reopen();
    if (touch.matches) heading.focus({ preventScroll: true }); else input.focus({ preventScroll: true });
  });

  // iOS lays the keyboard over the page instead of shrinking it, so size the view to what is visible.
  const viewport = window.visualViewport;
  viewport?.addEventListener('resize', () => {
    const covered = viewport.scale === 1 && window.innerHeight - viewport.height > 100;
    root.style.height = covered ? `${viewport.height}px` : '';
    if (covered && !root.hidden) window.scrollTo(0, 0);
  });
  window.addEventListener('resize', () => { if (!root.hidden) resize(); });
  resize();

  // A shared link such as /?q=projects+with+python opens with that question answered.
  let shared = new URLSearchParams(location.search).get('q')?.trim().slice(0, MAX_QUERY) ?? '';

  return {
    root,
    shown(moveFocus) {
      resize();
      scroller.scrollTo({ top: savedScroll, behavior: 'instant' });
      if (!touch.matches) input.focus({ preventScroll: true });
      else if (moveFocus) (heading.hidden ? newChat : heading).focus({ preventScroll: true });
      if (shared) { ask(shared, false); shared = ''; }
      else if (root.classList.contains('is-empty')) startExamples();
    },
    leaving() {
      yard.play(null);
      savedScroll = scroller.scrollTop;
      closeMenu();
      stopExamples();
    },
  };
}
