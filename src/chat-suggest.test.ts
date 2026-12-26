import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as content from './content.ts';
import { createEngine } from './chat-engine.ts';
import { createSuggester } from './chat-suggest.ts';

const engine = createEngine(content);
const suggest = createSuggester(content, engine.starters);
const ids = (question: string) => engine.answer(question).parts.flatMap(part => part.blocks)
  .flatMap(block => block.type === 'projects' ? block.projects.map(p => p.id) : block.type === 'experience' ? block.entries.map(e => e.company) : []);

test('every project, company and skill suggestion leads to what it names', () => {
  for (const project of content.projects) {
    const found = suggest(project.name.split(':')[0]).find(s => s.label === project.name);
    assert.ok(found, project.name);
    assert.deepEqual(ids(found.question), [project.id], found.question);
  }
  for (const { company } of content.experiences) {
    const found = suggest(company).find(s => s.label === company);
    assert.ok(found, company);
    assert.deepEqual([...new Set(ids(found.question))], [company], found.question);
  }
  for (const tag of new Set(content.projects.flatMap(p => p.tags))) {
    const found = suggest(tag).find(s => s.label === `Projects using ${tag}`);
    if (!found) continue; // Tags that are not in the skills list have no suggestion.
    assert.deepEqual(ids(found.question).sort(), content.projects.filter(p => p.tags.includes(tag)).map(p => p.id).sort(), found.question);
  }
});

test('shortcuts are filtered as they are typed and all get a real answer', () => {
  const all = suggest('/');
  assert.ok(all.length >= 6);
  assert.deepEqual(suggest('/pro').map(s => s.label), ['/projects']);
  assert.deepEqual(suggest('/nope'), []);
  for (const { question } of all) assert.ok(engine.answer(question).parts.some(part => part.blocks.length), question);
});

test('ordinary typing stays quiet', () => {
  for (const text of ['', 'a', 'is he a good fit for this role', 'weather', '???']) assert.deepEqual(suggest(text), [], text);
  assert.equal(suggest('mac')[0].label.startsWith('Macrova'), true);
  assert.ok(suggest('p').length === 0 && suggest('py').length <= 5);
});
