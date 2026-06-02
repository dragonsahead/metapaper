import type { Edition, Item, SectionKey } from './edition';
import { getAllEditions } from './cache';

export interface SearchHit {
  editionDate: string;
  repo: string;
  section: SectionKey;
  item: Item;
  score: number;
}

const SECTIONS: SectionKey[] = [
  'issuesOpened',
  'issuesClosed',
  'prsOpened',
  'prsMerged',
];

function haystack(hit: Omit<SearchHit, 'score'>): string {
  const { item, repo } = hit;
  return [
    item.title,
    item.summary,
    item.author,
    item.labels.join(' '),
    repo,
  ]
    .join(' ')
    .toLowerCase();
}

function scoreHit(hit: Omit<SearchHit, 'score'>, terms: string[]): number {
  const h = haystack(hit);
  const title = hit.item.title.toLowerCase();
  const summary = hit.item.summary.toLowerCase();
  let score = 0;

  for (const term of terms) {
    if (title.includes(term)) score += 10;
    else if (summary.includes(term)) score += 5;
    else if (h.includes(term)) score += 1;
    else return -1;
  }

  return score;
}

function flattenEdition(edition: Edition): Omit<SearchHit, 'score'>[] {
  const hits: Omit<SearchHit, 'score'>[] = [];

  for (const [repo, data] of Object.entries(edition.repos)) {
    for (const section of SECTIONS) {
      for (const item of data[section]) {
        hits.push({ editionDate: edition.date, repo, section, item });
      }
    }
  }

  return hits;
}

export async function searchCachedEditions(query: string): Promise<{
  hits: SearchHit[];
  editionCount: number;
}> {
  const trimmed = query.trim();
  if (!trimmed) {
    return { hits: [], editionCount: 0 };
  }

  const editions = await getAllEditions();
  const terms = trimmed.toLowerCase().split(/\s+/).filter(Boolean);
  const scored: SearchHit[] = [];

  for (const edition of editions) {
    for (const base of flattenEdition(edition)) {
      const score = scoreHit(base, terms);
      if (score >= 0) {
        scored.push({ ...base, score });
      }
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.editionDate !== a.editionDate) {
      return b.editionDate.localeCompare(a.editionDate);
    }
    if (a.repo !== b.repo) return a.repo.localeCompare(b.repo);
    return a.section.localeCompare(b.section);
  });

  return { hits: scored, editionCount: editions.length };
}

export function highlightText(text: string, query: string): string {
  const terms = query
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  if (terms.length === 0) return escapeHtml(text);

  let result = escapeHtml(text);
  for (const term of terms) {
    const re = new RegExp(`(${escapeRegExp(term)})`, 'gi');
    result = result.replace(re, '<mark>$1</mark>');
  }
  return result;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function debounce<T extends (...args: never[]) => void>(
  fn: T,
  ms: number,
): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (...args: Parameters<T>) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}
