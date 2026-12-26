// Suggestions shown while typing. Like the answers, they are built from content.ts.
import type { PortfolioContent } from './chat-engine';

export interface Suggestion {
  label: string;
  /** What gets asked when it is chosen. */
  question: string;
  hint?: string;
}

const LIMIT = 5;
const words = (text: string) => text.toLowerCase().split(/[^a-z0-9+#.]+/).filter(Boolean);

export function createSuggester(content: PortfolioContent, starters: string[]) {
  const commands: Suggestion[] = [
    { label: '/projects', question: 'Show me all projects', hint: 'All projects' },
    { label: '/experience', question: 'Where has Anthony worked?', hint: 'Every role' },
    { label: '/skills', question: "What are Anthony's skills?", hint: 'Languages and tools' },
    { label: '/education', question: 'Where does Anthony study?', hint: 'School and courses' },
    { label: '/about', question: 'Who is Anthony?', hint: 'A short introduction' },
    { label: '/contact', question: 'How can I contact Anthony?', hint: 'Email and profiles' },
    ...(content.resume ? [{ label: '/resume', question: "Can I see Anthony's resume?", hint: 'PDF' }] : []),
  ];

  const usedTags = new Set(content.projects.flatMap(project => project.tags));
  // Matched against their names only, so ordinary words do not bring up half the site.
  const entries: (Suggestion & { names: string[] })[] = [
    ...content.projects.map(({ name }) => ({ label: name, question: `Tell me about ${name.split(':')[0]}`, hint: 'Project', names: words(name) })),
    ...[...new Set(content.experiences.map(role => role.company))].map(company => (
      { label: company, question: `What does Anthony's portfolio say about ${company}?`, hint: 'Experience', names: words(company) })),
    ...content.skillGroups.flatMap(([, skills]) => skills).filter(skill => usedTags.has(skill)).map(skill => (
      { label: `Projects using ${skill}`, question: `Show me projects built with ${skill}`, hint: 'Skill', names: words(skill) })),
  ];

  return (typed: string): Suggestion[] => {
    const text = typed.trimStart().toLowerCase();
    if (text.startsWith('/')) return commands.filter(({ label }) => label.startsWith(text.trimEnd()));
    if (text.trim().length < 2) return [];
    const typedWords = words(text);
    const named = entries
      .filter(({ names }) => typedWords.length && typedWords.every(word => names.some(name => name.startsWith(word))))
      // Names that begin with what was typed come first.
      .sort((a, b) => Number(b.names[0].startsWith(typedWords[0])) - Number(a.names[0].startsWith(typedWords[0])));
    const asked = starters.filter(prompt => prompt.toLowerCase().startsWith(text) && prompt.toLowerCase() !== text.trim())
      .map(prompt => ({ label: prompt, question: prompt }));
    return [...asked, ...named].slice(0, LIMIT);
  };
}
