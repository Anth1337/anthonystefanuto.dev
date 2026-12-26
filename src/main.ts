import './style.css';
import { createBlog, type Blog } from './blog';
import { createChat } from './chat';
import { about, blogPosts, education, experiences, postHash, projects, skillGroups, type BlogPost } from './content';
import { createHeroGate, heldScroll } from './hero-walk';
import { glideWheel } from './wheel-glide';
import { skillLogos } from './skill-logos';
import { el, experienceEntry, mobileDisclosure, mobileLayout, projectCard, socialLinks } from './ui';

// interface Track { title: string; artist: string; duration: string; color: string; }
// interface BookRec { title: string; author: string; cover: string; palette: 'teal'|'warm'|'cool'; why: string; }
// interface ReadItem { title: string; author: string; }
// interface Team { name: string; league: string; note: string; color: string; initial: string; }
// interface CollageImg { src: string; cls: string; }
//
// type Interest =
//   | { num: string; name: string; kicker: string; tagline: string; type: 'collage'; images: CollageImg[] }
//   | { num: string; name: string; kicker: string; tagline: string; type: 'spotify'; tracks: Track[] }
//   | { num: string; name: string; kicker: string; tagline: string; type: 'books'; recommendations: BookRec[]; readList: ReadItem[] }
//   | { num: string; name: string; kicker: string; tagline: string; type: 'teams'; teams: Team[] };

// const interests: Interest[] = [
//   { num: '01', name: 'Cooking', kicker: 'in the kitchen', tagline: 'Chefin it up with my roommates.', type: 'collage',
//     images: [
//       { src: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=800', cls: 'c-big' },
//       { src: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=600', cls: 'c-tall' },
//       { src: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600', cls: 'c-sq-lg' },
//       { src: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=600', cls: 'c-wide' },
//       { src: 'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=600', cls: 'c-sq-lg' },
//       { src: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=600', cls: 'c-sq-sm' },
//     ] },
//   { num: '02', name: 'Reading', kicker: 'between the pages', tagline: 'Lost in a good book, then writing notes in the margins.', type: 'books',
//     recommendations: [
//       { title: 'The Almanack of Naval Ravikant', author: 'Eric Jorgenson', cover: 'Almanack', palette: 'teal', why: 'Sharp first-principles thinking on wealth, happiness, and how to live. The book I quote most.' },
//       { title: 'Shoe Dog', author: 'Phil Knight', cover: 'Shoe Dog', palette: 'warm', why: 'Honest, messy origin story of Nike. Builders and anyone stuck on "what if" should read this.' },
//       { title: "Man's Search for Meaning", author: 'Viktor Frankl', cover: "Man's Search", palette: 'cool', why: 'Short, heavy, clarifying. Reframes how I think about hard days, ownership, and purpose.' },
//     ],
//     readList: [
//       { title: 'Atomic Habits', author: 'James Clear' }, { title: 'Deep Work', author: 'Cal Newport' },
//       { title: 'The Psychology of Money', author: 'Morgan Housel' }, { title: 'Range', author: 'David Epstein' },
//       { title: 'Zero to One', author: 'Peter Thiel' }, { title: 'Meditations', author: 'Marcus Aurelius' },
//       { title: 'The Lean Startup', author: 'Eric Ries' }, { title: 'Sapiens', author: 'Yuval Harari' },
//       { title: 'The Pragmatic Programmer', author: 'Hunt & Thomas' }, { title: 'Born a Crime', author: 'Trevor Noah' },
//     ] },
//   { num: '03', name: 'Fitness', kicker: 'iron & pavement', tagline: 'Early runs and late lifts, clearing my head one rep at a time.', type: 'collage',
//     images: [
//       { src: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800', cls: 'c-big' },
//       { src: 'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?w=600', cls: 'c-tall' },
//       { src: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=600', cls: 'c-sq-lg' },
//       { src: 'https://images.unsplash.com/photo-1486218119243-13883505764c?w=600', cls: 'c-wide' },
//       { src: 'https://images.unsplash.com/photo-1540497077202-7c8a3999166f?w=600', cls: 'c-sq-lg' },
//       { src: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=600', cls: 'c-sq-sm' },
//     ] },
//   { num: '04', name: 'Teams', kicker: 'game day', tagline: 'Living and dying by every whistle, every weekend.', type: 'teams',
//     teams: [
//       { name: 'Toronto Blue Jays', league: 'MLB', note: 'From the SkyDome roar to every late-inning comeback.', color: '#134A8E', initial: 'J' },
//       { name: 'Toronto Maple Leafs', league: 'NHL', note: 'Generational heartbreak, eternal hope.', color: '#00205B', initial: '⧫' },
//       { name: 'Green Bay Packers', league: 'NFL', note: 'Small town, big title count. Lambeau forever.', color: '#203731', initial: 'G' },
//     ] },
//   { num: '05', name: 'Life', kicker: 'the in-between', tagline: 'Small airports, window seats, and unfamiliar streets.', type: 'collage',
//     images: [
//       { src: 'https://images.unsplash.com/photo-1488085061387-422e29b40080?w=800', cls: 'c-big' },
//       { src: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=600', cls: 'c-tall' },
//       { src: 'https://images.unsplash.com/photo-1500835556837-99ac94a94552?w=600', cls: 'c-sq-lg' },
//       { src: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=600', cls: 'c-wide' },
//       { src: 'https://images.unsplash.com/photo-1530521954074-e64f6810b32d?w=600', cls: 'c-sq-lg' },
//       { src: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=600', cls: 'c-sq-sm' },
//     ] },
//   { num: '06', name: 'Music', kicker: 'on repeat', tagline: "The current top 5: the songs I can't stop replaying.", type: 'spotify',
//     tracks: [
//       { title: 'Redbone', artist: 'Childish Gambino', duration: '5:27', color: '#c44a36' },
//       { title: 'Motion Sickness', artist: 'Phoebe Bridgers', duration: '4:03', color: '#6b9fc4' },
//       { title: 'Nights', artist: 'Frank Ocean', duration: '5:07', color: '#3a6b5a' },
//       { title: 'Dreams', artist: 'Fleetwood Mac', duration: '4:17', color: '#8a6b3a' },
//       { title: 'The Less I Know The Better', artist: 'Tame Impala', duration: '3:38', color: '#b03a5c' },
//     ] },
// ];

// ── Section Builders ──

function buildNav(): HTMLElement {
  const nav = document.createElement('nav');
  const container = el('div', { className: 'container' });
  const logo = el('a', { href: '#hero', className: 'logo' }, 'Anthony Stefanuto');
  container.appendChild(logo);
  const links = el('div', { className: 'nav-links' });
  const navItems: [string, string][] = [
    ['#about', 'about'],
    // ['#personal', 'interests'], // Temporarily hidden.
    ['#projects', 'projects'], ['#experience', 'experience'],
    ['#education', 'education'], ['#skills', 'skills'], ['#blog', 'my mind'],
  ];
  for (const [href, text] of navItems) links.appendChild(el('a', { href }, text));
  container.appendChild(links);
  container.appendChild(el('a', { href: location.pathname + location.search, className: 'view-switch', id: 'to-chat' }, 'Chat view'));
  const hamburger = el('button', { className: 'hamburger', 'aria-label': 'Toggle menu' });
  hamburger.innerHTML = '<span></span><span></span><span></span>';
  container.appendChild(hamburger);
  nav.appendChild(container);
  return nav;
}

function buildHero(): HTMLElement {
  const section = el('section', { id: 'hero' });
  const container = el('div', { className: 'container' });
  container.appendChild(el('h1', { className: 'hero-name' }, 'Anthony Stefanuto'));
  container.appendChild(socialLinks('hero-socials'));
  const stage = el('div', { className: 'hero-stage' }, container);
  section.appendChild(stage);
  createHeroGate(stage, container, section);
  return section;
}

function buildAbout(): HTMLElement {
  const section = el('section', { id: 'about', className: 'section', 'aria-labelledby': 'about-heading' });
  const container = el('div', { className: 'container' });
  const content = el('div', { className: 'about-content' });
  content.appendChild(el('h2', { id: 'about-heading', className: 'section-label' }, 'About'));
  const text = el('div', { className: 'about-text' });
  const points = el('ul', { className: 'about-points', role: 'list' });
  for (const point of about.points) points.appendChild(el('li', {}, point));
  text.appendChild(points);
  for (const paragraph of about.paragraphs) text.appendChild(el('p', {}, paragraph));
  const quote = el('div', { className: 'about-quote' });
  quote.appendChild(el('p', { className: 'section-label about-quote-intro' }, about.quoteIntro));
  quote.appendChild(el('blockquote', { className: 'about-quote-text' }, about.quote));
  text.appendChild(quote);
  content.appendChild(text);
  container.appendChild(content);
  container.appendChild(el('hr', { className: 'section-divider', style: 'margin-top: 64px;' }));
  section.appendChild(container);
  return section;
}

// // ── Interests grid + modal ──
//
// function buildInterestsModal(item: Interest): HTMLElement {
//   const overlay = el('div', { className: 'int-modal' });
//   const inner = el('div', { className: 'int-modal-inner' });
//
//   const back = el('button', { className: 'int-close' });
//   back.innerHTML = '<i class="fa-solid fa-arrow-left"></i> back';
//   back.addEventListener('click', () => close());
//   inner.appendChild(back);
//
//   inner.appendChild(el('div', { className: 'int-kicker' }, item.kicker));
//   inner.appendChild(el('h2', { className: 'int-title' }, item.name));
//   inner.appendChild(el('p', { className: 'int-tagline' }, item.tagline));
//
//   if (item.type === 'spotify') {
//     const wrap = el('div', { className: 'spotify-wrap' });
//     const head = el('div', { className: 'spotify-head' });
//     head.innerHTML = '<i class="fa-brands fa-spotify" style="font-size:1.4rem"></i><span>On Repeat</span>';
//     wrap.appendChild(head);
//     wrap.appendChild(el('div', { className: 'spotify-title' }, 'My Top 5'));
//     item.tracks.forEach((t, i) => {
//       const row = el('div', { className: 'track-row' });
//       row.appendChild(el('div', { className: 'track-num' }, String(i + 1)));
//       const cov = el('div', { className: 'track-cover', style: `background:${t.color}` });
//       cov.innerHTML = '<i class="fa-solid fa-music"></i>';
//       row.appendChild(cov);
//       const info = el('div');
//       info.appendChild(el('div', { className: 'track-title' }, t.title));
//       info.appendChild(el('div', { className: 'track-artist' }, t.artist));
//       row.appendChild(info);
//       row.appendChild(el('div', { className: 'track-duration' }, t.duration));
//       wrap.appendChild(row);
//     });
//     inner.appendChild(wrap);
//   } else if (item.type === 'books') {
//     const recSect = el('div', { style: 'margin-bottom:3rem' });
//     recSect.appendChild(el('div', { className: 'books-sect-label' }, "3 I'd recommend"));
//     const recGrid = el('div', { className: 'rec-grid' });
//     item.recommendations.forEach(r => {
//       const card = el('div', { className: 'rec-card' });
//       card.appendChild(el('div', { className: `rec-cover ${r.palette}` }, r.cover));
//       card.appendChild(el('div', { className: 'rec-title' }, r.title));
//       card.appendChild(el('div', { className: 'rec-author' }, r.author));
//       card.appendChild(el('div', { className: 'rec-why' }, r.why));
//       recGrid.appendChild(card);
//     });
//     recSect.appendChild(recGrid);
//     inner.appendChild(recSect);
//     const readSect = el('div');
//     readSect.appendChild(el('div', { className: 'books-sect-label' }, "What I've read recently"));
//     const list = el('div', { className: 'read-list' });
//     item.readList.forEach(b => {
//       const row = el('div', { className: 'read-item' });
//       row.appendChild(el('span', { className: 'read-item-title' }, b.title));
//       row.appendChild(el('span', { className: 'read-item-author' }, b.author));
//       list.appendChild(row);
//     });
//     readSect.appendChild(list);
//     inner.appendChild(readSect);
//   } else if (item.type === 'teams') {
//     const grid = el('div', { className: 'teams-grid' });
//     item.teams.forEach(t => {
//       const card = el('div', { className: 'team-card' });
//       card.appendChild(el('div', { className: 'team-crest', style: `background:${t.color}` }, t.initial));
//       card.appendChild(el('div', { className: 'team-name' }, t.name));
//       card.appendChild(el('div', { className: 'team-league' }, t.league));
//       card.appendChild(el('div', { className: 'team-note' }, t.note));
//       grid.appendChild(card);
//     });
//     inner.appendChild(grid);
//   } else {
//     const col = el('div', { className: 'collage' });
//     item.images.forEach(img => {
//       const cell = el('div', { className: `cell ${img.cls}` });
//       cell.appendChild(el('img', { src: img.src, alt: '' }));
//       col.appendChild(cell);
//     });
//     inner.appendChild(col);
//   }
//
//   overlay.appendChild(inner);
//
//   const close = () => {
//     overlay.remove();
//     document.body.style.overflow = '';
//     window.removeEventListener('keydown', onKey);
//   };
//   const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
//   overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
//   window.addEventListener('keydown', onKey);
//   document.body.style.overflow = 'hidden';
//
//   return overlay;
// }
//
// function buildPersonal(): HTMLElement {
//   const section = el('section', { id: 'personal', className: 'section' });
//   const container = el('div', { className: 'container' });
//   container.appendChild(el('p', { className: 'section-label' }, 'interests'));
//
//   const grid = el('div', { className: 'int-grid' });
//   interests.forEach(item => {
//     const box = el('div', { className: 'int-box' });
//     box.appendChild(el('div', { className: 'int-num' }, item.num));
//     box.appendChild(el('div', { className: 'int-name' }, item.name));
//     const cta = el('div', { className: 'int-cta' });
//     cta.appendChild(el('span', { className: 'int-cta-label' }, 'Explore'));
//     cta.appendChild(el('span', { className: 'int-arrow' }, '↗'));
//     box.appendChild(cta);
//     box.addEventListener('click', () => {
//       document.body.appendChild(buildInterestsModal(item));
//     });
//     grid.appendChild(box);
//   });
//   container.appendChild(grid);
//   container.appendChild(el('hr', { className: 'section-divider', style: 'margin-top: 64px;' }));
//   section.appendChild(container);
//   return section;
// }

function buildExperience(): HTMLElement {
  const section = el('section', { id: 'experience', className: 'section' });
  const container = el('div', { className: 'container' });
  container.appendChild(el('p', { className: 'section-label' }, 'experience'));
  const timeline = el('div', { className: 'experience-timeline' });

  for (const experience of experiences) {
    timeline.appendChild(experienceEntry(experience));
  }

  container.appendChild(timeline);
  container.appendChild(el('hr', { className: 'section-divider', style: 'margin-top: 64px;' }));
  section.appendChild(container);
  return section;
}

function buildEducation(): HTMLElement {
  const section = el('section', { id: 'education', className: 'section' });
  const container = el('div', { className: 'container' });
  container.appendChild(el('p', { className: 'section-label' }, 'education'));
  const entry = el('div', { className: 'education-entry' });
  entry.appendChild(el('img', { className: 'education-logo', src: education.logo, alt: `${education.school} logo` }));
  const details = el('div', { className: 'education-details' });
  details.appendChild(el('h3', {}, education.school));
  details.appendChild(el('p', { className: 'education-degree' }, education.degree));
  details.appendChild(el('p', { className: 'education-grad' }, education.graduation));
  details.appendChild(mobileDisclosure('Relevant courses', el('p', { className: 'education-courses' }, `Relevant Courses: ${education.courses.join(', ')}`)));
  entry.appendChild(details);
  container.appendChild(entry);
  container.appendChild(el('hr', { className: 'section-divider', style: 'margin-top: 64px;' }));
  section.appendChild(container);
  return section;
}

function buildSkills(): HTMLElement {
  const section = el('section', { id: 'skills', className: 'section', 'aria-labelledby': 'skills-heading' });
  const container = el('div', { className: 'container' });
  container.appendChild(el('h2', { id: 'skills-heading', className: 'section-label' }, 'technical skills'));
  const grid = el('div', { className: 'skills-grid' });
  for (const [category, skills] of skillGroups) {
    const group = el('div', { className: 'skill-group' });
    group.appendChild(el('h3', {}, category));
    const list = el('ul', { className: 'skill-list' });
    for (const skill of skills) {
      const item = el('li');
      item.appendChild(el('img', { src: skillLogos[skill], alt: '', width: '24', height: '24', loading: 'lazy', className: 'skill-logo' }));
      item.appendChild(el('span', {}, skill));
      list.appendChild(item);
    }
    group.appendChild(mobileDisclosure(`${category} (${skills.length})`, list));
    grid.appendChild(group);
  }
  container.appendChild(grid);
  container.appendChild(el('hr', { className: 'section-divider', style: 'margin-top: 64px;' }));
  section.appendChild(container);
  return section;
}

function buildProjects(): HTMLElement {
  const section = el('section', { id: 'projects', className: 'section' });
  const container = el('div', { className: 'container' });
  container.appendChild(el('p', { className: 'section-label' }, 'projects'));
  const grid = el('div', { className: 'project-grid', id: 'project-list' });
  for (const proj of projects) {
    grid.appendChild(projectCard(proj));
  }
  container.appendChild(grid);
  const toggle = el('button', { type: 'button', className: 'mobile-project-toggle',
    'aria-controls': 'project-list', 'aria-expanded': 'false',
  });
  let showAll = false;
  const syncProjects = () => {
    [...grid.children].forEach((card, index) => {
      (card as HTMLElement).hidden = mobileLayout.matches && !showAll && index >= 4;
    });
    toggle.textContent = showAll ? 'Show fewer projects' : `View all ${projects.length} projects`;
    toggle.setAttribute('aria-expanded', String(showAll));
  };
  toggle.addEventListener('click', () => { showAll = !showAll; syncProjects(); });
  mobileLayout.addEventListener('change', syncProjects);
  container.appendChild(toggle);
  syncProjects();
  section.appendChild(container);
  return section;
}

function buildFooter(): HTMLElement {
  const footer = document.createElement('footer');
  const container = el('div', { className: 'container' });
  container.appendChild(socialLinks('footer-socials'));
  container.appendChild(el('p', {}, '\u00A9 2026 Anthony Stefanuto'));
  footer.appendChild(container);
  return footer;
}

// ── Mount ──

function mount(): void {
  const app = document.getElementById('app')!;
  const noiseSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  noiseSvg.setAttribute('style', 'position:absolute;width:0;height:0');
  noiseSvg.innerHTML = `
    <filter id="noise">
      <feTurbulence type="fractalNoise" baseFrequency="0.25" numOctaves="3" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0"/>
    </filter>
  `;
  document.body.appendChild(noiseSvg);
  const noiseOverlay = document.createElement('div');
  noiseOverlay.className = 'noise-overlay';
  document.body.appendChild(noiseOverlay);

  const classic = el('div', { id: 'classic' });
  classic.hidden = true;
  classic.appendChild(buildNav());
  const main = document.createElement('main');
  main.id = 'main-content';
  main.tabIndex = -1;
  main.appendChild(buildHero());
  main.appendChild(buildAbout());
  // main.appendChild(buildPersonal()); // Interests temporarily hidden.
  main.appendChild(buildProjects());
  main.appendChild(buildExperience());
  main.appendChild(buildEducation());
  main.appendChild(buildSkills());
  const blog = createBlog(blogPosts);
  main.appendChild(blog.section);
  classic.appendChild(main);
  classic.appendChild(blog.page);
  classic.appendChild(buildFooter());
  app.appendChild(classic);
  glideWheel(classic, heldScroll(classic.querySelector<HTMLElement>('#hero')!));
  initInteractions();
  initViews(app, classic, blog);
}

// ── Views ──
// The URL decides what is on screen: no hash is the chat, #classic or a section id is the original view,
// and #blog-post (or #blog-post/ and an id) is a post's page. Both views stay in the document; the one not in use is `hidden`.

function initViews(app: HTMLElement, classic: HTMLElement, blog: Blog): void {
  const chat = createChat();
  chat.root.hidden = true;
  app.appendChild(chat.root);
  const main = classic.querySelector<HTMLElement>('#main-content')!;
  const sections = [...classic.querySelectorAll<HTMLElement>('section[id]')];

  let view: 'chat' | 'classic' | null = null;
  let post: BlogPost | undefined;
  let cancelAnimation: (() => void) | null = null;
  // Hiding a view loses its scroll position, so scrolling is restored here, per history entry.
  let entry = '';
  let lastClassicY = 0;
  const positions = new Map<string, number>();
  // Where the section stood when a post opened from it. The page may be laid out differently on the way back, after a phone is turned.
  let opened: { entry: string; top: number } | null = null;
  history.scrollRestoration = 'manual';
  const jump = (top: number) => window.scrollTo({ top, behavior: 'instant' });

  let settled = 0;
  window.addEventListener('scroll', () => {
    if (view !== 'classic' || history.state?.key !== entry) return;
    positions.set(entry, window.scrollY);
    if (!post) lastClassicY = window.scrollY;
    // Kept in the entry as well, so a reload or a return from another site finds it.
    clearTimeout(settled);
    settled = window.setTimeout(() => {
      if (history.state?.key === entry) history.replaceState({ ...history.state, y: positions.get(entry) }, '');
    }, 150);
  }, { passive: true });

  const route = () => {
    // Moving on during an animation goes straight to the new place.
    cancelAnimation?.();
    cancelAnimation = null;
    const { hash } = location;
    const first = view === null;
    const visited: boolean = !!history.state?.key;
    const wanted = blogPosts.find(item => postHash(item) === hash);
    // A post that does not exist, or no longer does, leads to the section. This comes back here as a hashchange.
    if (!wanted && hash.startsWith('#blog-post')) { location.replace('#blog'); return; }
    if (!visited) {
      history.replaceState({ ...history.state, key: `${Date.now()}-${Math.random()}`, ...(wanted ? { fromSite: !first, fromChat: view === 'chat' } : {}) }, '');
    }
    document.querySelector<HTMLDialogElement>('dialog[open]')?.close();

    const show = () => showPlace(hash, wanted, first, visited);
    // A post opens out of its page in the field, and only then takes the section's place.
    if (view === 'classic' && wanted && !post) cancelAnimation = blog.animateOpen(wanted, show);
    if (!cancelAnimation) show();
  };

  const showPlace = (hash: string, wanted: BlogPost | undefined, first: boolean, visited: boolean) => {
    const sectionInView = () => {
      const { top, bottom } = blog.section.getBoundingClientRect();
      return top < window.innerHeight && bottom > 0;
    };
    if (wanted && view === 'classic' && !post) opened = sectionInView() ? { entry, top: blog.section.getBoundingClientRect().top } : null;
    entry = history.state.key;
    const saved: number | undefined = visited ? positions.get(entry) ?? history.state.y : undefined;
    const section = sections.find(item => `#${item.id}` === hash);
    const next = section || wanted || hash === '#classic' ? 'classic' : 'chat';
    const switched = next !== view;
    if (next === 'chat') {
      if (!switched) return;
      view = 'chat';
      classic.hidden = true;
      chat.root.hidden = false;
      jump(0);
      chat.shown(!first);
      return;
    }

    if (view === 'chat') chat.leaving();
    view = 'classic';
    chat.root.hidden = true;
    classic.hidden = false;
    classic.querySelectorAll('.hamburger, .nav-links').forEach(item => item.classList.remove('active'));
    const previous = post;
    post = wanted;
    if (post && post !== previous) blog.show(post, history.state.fromChat ? 'Back to chat' : 'Back to my mind');
    blog.page.hidden = !post;
    classic.querySelectorAll<HTMLElement>(':scope > nav, #main-content').forEach(item => { item.hidden = !!post; });

    if (saved !== undefined) {
      jump(previous && !post && opened?.entry === entry ? window.scrollY + blog.section.getBoundingClientRect().top - opened.top : saved);
      // On a reload the browser scrolls to the section once more when loading ends.
      // Restore once more after that, unless the visitor has already started moving.
      if (first) {
        const moved = new AbortController();
        for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown', 'hashchange']) {
          window.addEventListener(type, () => moved.abort(), { passive: true, signal: moved.signal });
        }
        window.addEventListener('load', () => requestAnimationFrame(() => {
          if (!moved.signal.aborted) jump(saved);
          moved.abort();
        }), { once: true, signal: moved.signal });
      }
    }
    else if (post) jump(0);
    // Within the original view the browser has already followed the link to its section.
    else if (switched || previous) { if (section) section.scrollIntoView({ behavior: 'instant' }); else jump(lastClassicY); }
    positions.set(entry, window.scrollY);
    blog.refresh();

    if (first) return;
    const returned = !switched && previous && !post && sectionInView();
    if (returned) {
      blog.titleOf(previous).focus({ preventScroll: true });
      cancelAnimation = blog.animateClose(previous);
    }
    else if (post ? switched || post !== previous : switched || previous) {
      (post ? blog.page.querySelector<HTMLElement>('h1')! : section ?? main).focus({ preventScroll: true });
    }
  };

  sections.forEach(section => { section.tabIndex = -1; });
  // An ordinary click, not one that opens a new tab or window.
  const plain = ({ metaKey, ctrlKey, shiftKey, altKey }: MouseEvent) => !(metaKey || ctrlKey || shiftKey || altKey);
  classic.querySelector<HTMLElement>('#to-chat')!.addEventListener('click', event => {
    if (!plain(event)) return;
    event.preventDefault();
    history.pushState(null, '', location.pathname + location.search);
    route();
  });
  // Back links lead to #blog. When the visitor came from the site, go back to exactly where they were instead.
  blog.page.addEventListener('click', event => {
    if (!(event.target as Element).closest('.post-back') || !plain(event) || !history.state?.fromSite) return;
    event.preventDefault();
    history.back();
  });
  window.addEventListener('hashchange', route);
  route();
}

function initInteractions(): void {
  const hamburger = document.querySelector('.hamburger')!;
  const navLinks = document.querySelector('.nav-links')!;
  hamburger.addEventListener('click', () => {
    hamburger.classList.toggle('active');
    navLinks.classList.toggle('active');
  });
  navLinks.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      hamburger.classList.remove('active');
      navLinks.classList.remove('active');
    });
  });
  const nav = document.querySelector('nav')!;
  window.addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', window.scrollY > 50);
  });
  const sections = document.querySelectorAll<HTMLElement>('section[id]');
  const navAnchors = document.querySelectorAll<HTMLAnchorElement>('.nav-links a');
  const inBand = new Set<string>();
  const navObserver = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        inBand.delete(target.id);
        if (isIntersecting) inBand.add(target.id);
      }
      // The last one to arrive. When it leaves again, the one that was there before it takes over.
      const current = [...inBand].pop();
      if (current) navAnchors.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${current}`));
    }, { rootMargin: '-40% 0px -55% 0px' }
  );
  sections.forEach((s) => navObserver.observe(s));
}

mount();
