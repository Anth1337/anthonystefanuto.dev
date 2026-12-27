// The "ultra minimal" version of the portfolio at /minimal/: one HTML document with no scripts
// and no outside requests. Vite serves it in dev and writes it at build time (vite.config.ts).
// All the words come from content.ts.

type Content = typeof import('./content');

const escapes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (value: string) => value.replace(/[&<>"']/g, char => escapes[char]);

const link = (href: string, text: string) => `<a href="${esc(href)}">${esc(text)}</a>`;
const paragraphs = (items: string[]) => items.map(item => `<p>${esc(item)}</p>`).join('\n');
const list = (items: string[] = []) => items.length ? `<ul>\n${items.map(item => `<li>${esc(item)}</li>`).join('\n')}\n</ul>` : '';
// The name is right beside it, so the logo itself needs no words.
const withLogo = (src: string, lines: string) => `<div class="org">
<img src="${esc(src)}" alt="" width="48" height="48">
<div>
${lines}
</div>
</div>`;
const section = (title: string, body: string) => `<section>\n<h2>${title}</h2>\n${body}\n</section>`;

const styles = `
:root { color-scheme: light dark; --muted: color-mix(in srgb, CanvasText 68%, Canvas); --rule: color-mix(in srgb, CanvasText 18%, Canvas); }
body { max-width: 65ch; margin: 0 auto; padding: 3rem 1.25rem; background: Canvas; color: CanvasText; font: 1rem/1.65 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; overflow-wrap: break-word; }
h1, h2, h3, h4 { line-height: 1.3; text-wrap: balance; }
h1 { margin: 0 0 .25rem; font-size: 1.75rem; }
h2 { margin: 0 0 1rem; font-size: 1.25rem; }
h3 { margin: 2rem 0 .25rem; font-size: 1rem; }
h2 + h3, h2 + article > h3 { margin-top: 0; }
.org { display: flex; align-items: center; gap: .875rem; margin-top: 2rem; }
h2 + .org, h2 + article > .org { margin-top: 0; }
.org img { flex-shrink: 0; box-sizing: border-box; object-fit: cover; border: 1px solid var(--rule); }
.org :is(h3, p) { margin: 0; }
h4 { margin: 1.5rem 0 0; font-size: 1rem; }
section { margin-top: 2.5rem; padding-top: 2rem; border-top: 1px solid var(--rule); }
p, ul, dl { margin: .5rem 0; }
ul { padding-left: 1.25rem; }
dt { margin-top: .75rem; font-weight: 600; }
dd { margin: 0; }
blockquote { margin: .5rem 0 0; padding-left: 1rem; border-left: 2px solid var(--rule); }
a { color: inherit; text-underline-offset: .18em; }
header p, .links { display: flex; flex-wrap: wrap; gap: .25rem 1rem; }
.meta { margin: 0; color: var(--muted); }
summary { width: fit-content; cursor: pointer; text-decoration: underline; text-underline-offset: .18em; }
:focus-visible { outline: 2px solid CanvasText; outline-offset: 3px; }
@media print {
  :root { color-scheme: light; }
  body { max-width: none; padding: 0; font-size: 10.5pt; }
  h2, h3, h4, summary { break-after: avoid; }
  .org { break-inside: avoid; break-after: avoid; }
  details::details-content { display: block; content-visibility: visible; }
  summary { display: none; }
  header a[href^="/"] { display: none; }
  header a[href^="http"]::after, .links a[href^="http"]::after { content: " (" attr(href) ")"; }
}`;

export function minimalPage({ about, education, email, socials, projects, experiences, skillGroups, blogPosts }: Content): string {
  const mail = `mailto:${email}`;
  const contacts = socials.some(social => social.href === mail) ? socials : [...socials, { label: 'Email', href: mail }];
  const header = [
    // The address itself is the link text, so it can be read on paper.
    ...contacts.map(({ href, label }) => link(href, href === mail ? email : label)),
    link('/', 'Chat view'),
    link('/#classic', 'Original view'),
  ].join('\n');

  const aboutBody = [
    list(about.points),
    paragraphs(about.paragraphs),
    `<p>${esc(about.quoteIntro)}</p>\n<blockquote>${esc(about.quote)}</blockquote>`,
  ].join('\n');

  const experienceBody = experiences.map(job => `<article>
${withLogo(job.logo, `<h3>${esc(job.role)}, ${esc(job.company)}</h3>
<p class="meta">${esc(job.date)}</p>`)}
<p>${esc(job.description)}</p>
${list(job.highlights)}
</article>`).join('\n');

  const projectsBody = projects.map(project => `<article>
<h3>${esc(project.name)}</h3>
<p>${esc(project.summary)}</p>
<p class="meta">${esc(project.tags.join(', '))}</p>
${project.links.length ? `<p class="links">${project.links.map(({ url, label }) => link(url, label)).join('\n')}</p>` : ''}
<details>
<summary>More</summary>
<p>${esc(project.description)}</p>
${list(project.highlights)}
</details>
</article>`).join('\n');

  const educationBody = `${withLogo(education.logo, `<h3>${esc(education.school)}</h3>
<p>${esc(education.degree)}</p>
<p class="meta">${esc(education.graduation)}</p>`)}
<p>Courses: ${esc(education.courses.join(', '))}</p>`;

  const skillsBody = `<dl>
${skillGroups.map(([group, skills]) => `<dt>${esc(group)}</dt>\n<dd>${esc(skills.join(', '))}</dd>`).join('\n')}
</dl>`;

  const writingBody = blogPosts.map(post => `<article>
<h3>${esc(post.title)}</h3>
<p class="meta">${esc([post.date, post.readTime, post.tag].join(', '))}</p>
<p>${esc(post.excerpt)}</p>
<details>
<summary>Read the post</summary>
${paragraphs(post.intro)}
${post.sections.map(part => `<h4>${esc(part.heading)}</h4>\n${paragraphs(part.paragraphs)}`).join('\n')}
</details>
</article>`).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Anthony Stefanuto, ultra minimal</title>
<meta name="description" content="Anthony Stefanuto, Computer Science student at Western University. Software projects, experience, and technical skills.">
<link rel="canonical" href="https://www.anthonystefanuto.dev/">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<style>${styles}
</style>
</head>
<body>
<header>
<h1>Anthony Stefanuto</h1>
<p>
${header}
</p>
</header>
<main>
${[
    section('About', aboutBody),
    section('Experience', experienceBody),
    section('Projects', projectsBody),
    section('Education', educationBody),
    section('Skills', skillsBody),
    section('Writing', writingBody),
  ].join('\n')}
</main>
</body>
</html>
`;
}
