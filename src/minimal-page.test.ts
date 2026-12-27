// Run with: node --test src/minimal-page.test.ts
// Expectations are worked out from content.ts, so editing the content should not break them.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import * as content from './content.ts';
import { minimalPage } from './minimal-page.ts';

const page = minimalPage(content);
const escaped = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const has = (value: string) => assert.ok(page.includes(escaped(value)), `missing: ${value}`);

test('has no scripts and loads nothing from outside', () => {
  assert.doesNotMatch(page, /<script/i);
  assert.doesNotMatch(page, /<(iframe|video|audio|source|object|embed)\b/i);
  // The only pictures are the site's own logos.
  for (const [, src] of page.matchAll(/\ssrc\s*=\s*"([^"]*)"/gi)) assert.match(src, /^\/logos\/[\w.-]+$/);
  assert.doesNotMatch(page, /@import|url\(/i);
  const linkTags = page.match(/<link\b[^>]*>/g) ?? [];
  assert.deepEqual(linkTags.map(tag => tag.match(/rel="([^"]+)"/)?.[1]), ['canonical', 'icon']);
  assert.ok(linkTags[1].includes('href="/favicon.svg"'));
});

test('shows a logo for each role and the school', () => {
  const shown = [...page.matchAll(/<img src="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(shown, [...content.experiences.map(job => job.logo), content.education.logo]);
  shown.forEach(src => assert.ok(existsSync(`public${src}`), `missing file: ${src}`));
});

test('lists every project, company and post', () => {
  content.projects.forEach(project => has(project.name));
  content.experiences.forEach(job => has(job.company));
  content.blogPosts.forEach(post => has(post.title));
});

test('links to each social, the email once and both other views', () => {
  content.socials.forEach(social => has(social.href));
  assert.equal(page.split(`href="mailto:${content.email}"`).length - 1, 1);
  assert.ok(page.includes('<a href="/">Chat view</a>'));
  assert.ok(page.includes('<a href="/#classic">Original view</a>'));
});

test('adds the email link when socials have none', () => {
  const without = minimalPage({ ...content, socials: [] });
  assert.ok(without.includes(`<a href="mailto:${content.email}">${content.email}</a>`));
});

test('escapes what it puts in the page', () => {
  const nasty = `<script>alert("x")</script> & 'y'`;
  const out = minimalPage({
    ...content,
    about: { ...content.about, quote: nasty },
    socials: [{ icon: '', label: nasty, href: '"><script>' }],
  });
  assert.doesNotMatch(out, /<script/i);
  assert.ok(out.includes('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;'));
  assert.ok(out.includes('href="&quot;&gt;&lt;script&gt;"'));
});
