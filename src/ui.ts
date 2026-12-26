import { email, socials, type ContentImage, type Experience, type Project } from './content';

export function el(tag: string, attrs?: Record<string, string>, ...children: (string | Node)[]): HTMLElement {
  const element = document.createElement(tag);
  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      if (key === 'className') element.className = value;
      else if (key === 'innerHTML') element.innerHTML = value;
      else element.setAttribute(key, value);
    }
  }
  for (const child of children) {
    if (typeof child === 'string') element.appendChild(document.createTextNode(child));
    else element.appendChild(child);
  }
  return element;
}

export const mobileLayout = window.matchMedia('(max-width: 768px)');
let disclosureId = 0;

// Keep desktop content open; mobile readers choose which details to expand.
export function mobileDisclosure(label: string, content: HTMLElement): HTMLElement {
  const wrapper = el('div', { className: 'mobile-disclosure' });
  content.id = `mobile-detail-${++disclosureId}`;
  const button = el('button', { type: 'button', className: 'mobile-disclosure-toggle',
    'aria-controls': content.id, 'aria-expanded': 'false',
  }, label);
  let expanded = false;
  const sync = () => {
    content.hidden = mobileLayout.matches && !expanded;
    button.setAttribute('aria-expanded', String(!content.hidden));
  };
  button.addEventListener('click', () => { expanded = !expanded; sync(); });
  mobileLayout.addEventListener('change', sync);
  wrapper.append(button, content);
  sync();
  return wrapper;
}

export function socialLinks(containerClass: string): HTMLElement {
  const div = el('div', { className: containerClass });
  for (const s of socials) {
    const external = s.href.startsWith('https://');
    const a = el('a', { href: s.href, 'aria-label': external ? `${s.label} (opens in a new tab)` : `Email ${email}`,
      title: s.label,
      ...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {}),
    });
    a.appendChild(el('i', { className: s.icon, 'aria-hidden': 'true' }));
    div.appendChild(a);
  }
  return div;
}

// Landscape images fill the card (cropped around `focus`); very wide or portrait ones sit whole on a matte.
const fillsCard = ({ width, height }: { width: number; height: number }) => {
  const ratio = width / height;
  return ratio >= 1.2 && ratio <= 2.3;
};

export function framedImage(image: ContentImage, whole = false): HTMLElement {
  const frame = el('div', { className: `shot ${!whole && fillsCard(image) ? 'shot-fill' : 'shot-matte'}` });
  const picture = el('div', { className: 'shot-picture' });
  const img = el('img', { src: image.src, alt: image.alt, width: String(image.width), height: String(image.height), loading: 'lazy', decoding: 'async' });
  img.addEventListener('error', () => picture.replaceChildren(el('span', { className: 'project-preview-note' }, 'Image unavailable')), { once: true });
  if (image.focus) img.style.objectPosition = image.focus;
  picture.appendChild(img);
  frame.appendChild(picture);
  const label = [image.view, image.caption].filter(Boolean).join(' · ');
  if (label) frame.appendChild(el('span', { className: 'shot-label' }, label));
  return frame;
}

export function projectPreview(project: Project, expanded = false): HTMLElement {
  const preview = el('div', { className: `project-preview${expanded ? ' project-preview-expanded' : ''}` });
  if (project.video) {
    const video = document.createElement('video');
    video.src = project.video.src;
    video.width = project.video.width;
    video.height = project.video.height;
    video.setAttribute('aria-label', project.video.label);
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.controls = expanded;
    video.preload = 'metadata';
    video.autoplay = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (expanded) {
      preview.style.aspectRatio = `${project.video.width} / ${project.video.height}`;
      video.addEventListener('click', event => event.stopPropagation());
    }
    video.appendChild(el('a', { href: project.video.src }, 'Watch the demo'));
    preview.appendChild(expanded ? video : el('div', { className: 'shot shot-matte' }, el('div', { className: 'shot-picture' }, video)));
    return preview;
  }
  const images = project.images ?? [];
  if (!images.length) {
    preview.append(el('span', { className: 'project-preview-name' }, project.name));
    return preview;
  }
  if (!expanded || images.length === 1) {
    preview.appendChild(framedImage(images[0]));
    if (expanded) {
      preview.style.aspectRatio = 'auto';
      preview.firstElementChild!.className = 'shot shot-whole';
    }
    return preview;
  }

  preview.classList.add('project-gallery');
  preview.setAttribute('role', 'group');
  preview.setAttribute('aria-label', `${project.name} images`);
  const stage = el('div', { className: 'project-slide' }, framedImage(images[0], true));
  preview.appendChild(stage);
  let index = 0;
  const slideLabel = () => `${index + 1} / ${images.length}`;
  const status = el('span', { className: 'project-slide-count', 'aria-live': 'polite', 'aria-atomic': 'true' }, slideLabel());
  const change = (step: number) => {
    index = (index + step + images.length) % images.length;
    stage.replaceChildren(framedImage(images[index], true));
    status.textContent = slideLabel();
  };
  const controls = el('div', { className: 'project-gallery-controls' });
  for (const [label, symbol, step] of [['Previous image', '←', -1], ['Next image', '→', 1]] as const) {
    const button = el('button', { type: 'button', 'aria-label': label }, symbol);
    button.addEventListener('click', () => change(step));
    controls.appendChild(button);
  }
  controls.insertBefore(status, controls.lastChild);
  controls.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      change(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  preview.appendChild(controls);
  return preview;
}

export function projectLinks(project: Project): HTMLElement {
  const links = el('div', { className: 'project-links' });
  for (const link of project.links) {
    const isReport = /^\/reports\/[a-z0-9-]+\.pdf$/i.test(link.url);
    if (!link.label.trim() || (!/^https?:\/\//i.test(link.url) && !isReport)) continue;
    const anchor = el('a', { href: link.url, target: '_blank', rel: 'noopener noreferrer',
      'aria-label': `${project.name}: ${link.label} (opens in a new tab)`,
      title: `${link.label} (opens in a new tab)`,
    });
    if (isReport) {
      anchor.classList.add('project-icon-link', 'project-report-link');
      anchor.setAttribute('type', 'application/pdf');
      anchor.appendChild(el('i', { className: 'fa-regular fa-file-pdf', 'aria-hidden': 'true' }));
    } else if (link.label === 'GitHub') {
      anchor.classList.add('project-icon-link');
      anchor.appendChild(el('i', { className: 'fa-brands fa-github', 'aria-hidden': 'true' }));
    } else if (link.label === 'Devpost') {
      anchor.classList.add('project-icon-link');
      anchor.appendChild(el('span', { className: 'devpost-icon', 'aria-hidden': 'true' }));
    } else {
      anchor.append(link.label, el('span', { 'aria-hidden': 'true' }, ' ↗'));
    }
    links.appendChild(anchor);
  }
  return links;
}

export function openProject(project: Project, trigger: HTMLElement): void {
  const dialog = document.createElement('dialog');
  dialog.className = 'project-dialog';
  dialog.setAttribute('aria-labelledby', `${project.id}-detail-title`);
  const close = el('button', { type: 'button', className: 'project-close', autofocus: '' }, 'Close ×');
  // The dialog grows out of its card and shrinks back into it.
  const card = trigger.closest<HTMLElement>('.project-card');
  const animated = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fromCard = (): Keyframe => {
    const from = card?.getBoundingClientRect();
    const to = dialog.getBoundingClientRect();
    if (!from?.width || from.bottom < 0 || from.top > window.innerHeight) return { opacity: 0 };
    const scale = from.width / to.width;
    return {
      opacity: 0, transformOrigin: '0 0', transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${scale})`,
      clipPath: `inset(0 0 ${Math.max(0, to.height - from.height / scale)}px 0)`,
    };
  };
  const open: Keyframe = { opacity: 1, transformOrigin: '0 0', transform: 'none', clipPath: 'inset(0 0 0 0)' };
  const play = (frames: Keyframe[], fade: Keyframe[], duration: number) => {
    const options = { duration, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' as const };
    dialog.animate(fade, { ...options, pseudoElement: '::backdrop' });
    return dialog.animate(frames, options);
  };
  let closing = false;
  const dismiss = () => {
    if (closing) return;
    closing = true;
    if (!animated) { dialog.close(); return; }
    dialog.getAnimations().forEach(animation => animation.cancel());
    play([open, fromCard()], [{ opacity: 1 }, { opacity: 0 }], 220).finished.then(() => dialog.close(), () => dialog.close());
  };
  close.addEventListener('click', dismiss);
  dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
  dialog.appendChild(close);
  dialog.appendChild(el('p', { className: 'project-detail-label' }, 'Project overview'));
  dialog.appendChild(el('h2', { id: `${project.id}-detail-title` }, project.name));
  dialog.appendChild(projectPreview(project, true));
  dialog.appendChild(el('p', { className: 'project-detail-description' }, project.description));

  // Project-specific details checked against repository source and supplied reports.
  const details = project.highlights;
  if (details) {
    dialog.appendChild(el('h3', {}, 'Highlights'));
    const list = el('ul', { className: 'project-highlights' });
    details.forEach(detail => list.appendChild(el('li', {}, detail)));
    dialog.appendChild(list);
  }
  dialog.appendChild(el('h3', {}, 'Technologies & focus'));
  const tags = el('div', { className: 'tech-tags' });
  project.tags.forEach(tag => tags.appendChild(el('span', {}, tag)));
  dialog.appendChild(tags);
  const links = projectLinks(project);
  if (links.childElementCount) dialog.appendChild(links);
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const focusable = [...dialog.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]')];
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  const previousOverflow = document.body.style.overflow;
  dialog.addEventListener('close', () => {
    document.body.style.overflow = previousOverflow;
    dialog.remove();
    trigger.focus({ preventScroll: true });
  }, { once: true });
  dialog.addEventListener('click', event => {
    const bounds = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) dismiss();
  });
  document.body.appendChild(dialog);
  document.body.style.overflow = 'hidden';
  dialog.showModal();
  if (animated) play([fromCard(), { opacity: 1, offset: .35 }, open], [{ opacity: 0 }, { opacity: 1 }], 380).finished.then(animation => animation.cancel(), () => {});
}

export function projectCard(proj: Project, idPrefix = ''): HTMLElement {
  const titleId = `${idPrefix}${proj.id}-title`;
  const card = el('article', { className: 'project-card', 'aria-labelledby': titleId });
  card.appendChild(projectPreview(proj));
  const body = el('div', { className: 'project-card-body' });
  const title = el('button', { type: 'button', className: 'project-title-button',
    'aria-label': `View ${proj.name} details`, 'aria-haspopup': 'dialog',
  }, proj.name);
  title.addEventListener('click', () => openProject(proj, title));
  body.appendChild(el('h3', { id: titleId }, title));
  // A native title button provides keyboard access without nesting external links in a button.
  card.addEventListener('click', event => {
    if ((event.target as Element).closest('a, button')) return;
    if (window.getSelection()?.toString()) return;
    openProject(proj, title);
  });
  body.appendChild(el('p', { className: 'project-desc' }, proj.summary));
  const tags = el('div', { className: 'tech-tags' });
  for (const tag of proj.tags.slice(0, 3)) tags.appendChild(el('span', {}, tag));
  if (proj.tags.length > 3) tags.appendChild(el('span', { 'aria-label': `${proj.tags.length - 3} more technologies; view details for the full list` }, `+${proj.tags.length - 3}`));
  body.appendChild(tags);
  const links = projectLinks(proj);
  if (links.childElementCount) body.appendChild(links);
  card.appendChild(body);
  return card;
}

export function experienceEntry(experience: Experience): HTMLElement {
  const entry = el('article', { className: 'timeline-entry' });
  entry.appendChild(el('img', { className: 'timeline-logo', src: experience.logo, alt: `${experience.company} logo`, width: '72', height: '72' }));
  const header = el('div', { className: 'exp-header' });
  header.appendChild(el('h3', { className: 'exp-company' }, experience.company));
  header.appendChild(el('span', { className: 'exp-date' }, experience.date));
  entry.appendChild(header);
  entry.appendChild(el('p', { className: 'exp-role' }, experience.role));
  const details = el('div', { className: 'exp-details' });
  details.appendChild(el('p', { className: 'exp-desc' }, experience.description));
  if (experience.highlights?.length) {
    const list = el('ul', { className: 'project-highlights exp-highlights' });
    experience.highlights.forEach(item => list.appendChild(el('li', {}, item)));
    details.appendChild(list);
  }
  if (experience.tags?.length) {
    const tags = el('div', { className: 'tech-tags' });
    experience.tags.forEach(tag => tags.appendChild(el('span', {}, tag)));
    details.appendChild(tags);
  }
  entry.appendChild(mobileDisclosure('About this role', details));
  return entry;
}
