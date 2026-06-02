import type { Item, SectionKey } from './edition';

const BOT_LOGINS = new Set([
  'dependabot[bot]',
  'dependabot',
  'renovate[bot]',
  'renovate',
  'github-actions[bot]',
]);

export interface RawGitHubItem {
  number: number;
  title: string;
  url: string;
  author: string;
  labels: string[];
  body: string;
}

interface SearchIssueItem {
  number: number;
  title: string;
  html_url: string;
  body: string | null;
  user: { login: string; type?: string } | null;
  labels: Array<{ name: string }>;
}

interface SearchResponse {
  total_count: number;
  items: SearchIssueItem[];
}

export type ProgressCallback = (message: string) => void;

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function truncateBody(body: string | null, max = 4000): string {
  if (!body) return '';
  return body.length > max ? `${body.slice(0, max)}…` : body;
}

function isBot(login: string, type?: string): boolean {
  if (type === 'Bot') return true;
  return BOT_LOGINS.has(login.toLowerCase()) || login.toLowerCase().endsWith('[bot]');
}

function toRawItem(item: SearchIssueItem, excludeBots: boolean): RawGitHubItem | null {
  const login = item.user?.login ?? 'unknown';
  if (excludeBots && isBot(login, item.user?.type)) {
    return null;
  }
  return {
    number: item.number,
    title: item.title,
    url: item.html_url,
    author: login,
    labels: item.labels.map((l) => l.name),
    body: truncateBody(item.body),
  };
}

async function searchPage(
  token: string,
  query: string,
  page: number,
): Promise<SearchResponse> {
  const url = new URL('https://api.github.com/search/issues');
  url.searchParams.set('q', query);
  url.searchParams.set('per_page', '100');
  url.searchParams.set('page', String(page));

  const res = await fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });

  if (!res.ok) {
    const text = await res.text();
    if (res.status === 403 || res.status === 429) {
      const remaining = res.headers.get('X-RateLimit-Remaining');
      throw new Error(
        `GitHub rate limit exceeded (remaining: ${remaining ?? 'unknown'}). Try again later.`,
      );
    }
    throw new Error(`GitHub API error ${res.status}: ${text}`);
  }

  return res.json() as Promise<SearchResponse>;
}

async function searchAll(
  token: string,
  query: string,
  excludeBots: boolean,
  onProgress?: ProgressCallback,
): Promise<RawGitHubItem[]> {
  const results: RawGitHubItem[] = [];
  let page = 1;

  while (true) {
    onProgress?.(`Searching: ${query} (page ${page})`);
    const data = await searchPage(token, query, page);

    for (const item of data.items) {
      const raw = toRawItem(item, excludeBots);
      if (raw) results.push(raw);
    }

    if (data.items.length < 100) break;
    page += 1;
    await delay(400);
  }

  await delay(350);
  return results;
}

const QUERIES: Record<SectionKey, (repo: string, date: string) => string> = {
  issuesOpened: (repo, date) => `repo:${repo} is:issue created:${date}`,
  issuesClosed: (repo, date) => `repo:${repo} is:issue closed:${date}`,
  prsOpened: (repo, date) => `repo:${repo} is:pr created:${date}`,
  prsMerged: (repo, date) => `repo:${repo} is:pr is:merged merged:${date}`,
};

export async function fetchRepoSection(
  token: string,
  repo: string,
  date: string,
  section: SectionKey,
  excludeBots: boolean,
  onProgress?: ProgressCallback,
): Promise<RawGitHubItem[]> {
  const query = QUERIES[section](repo, date);
  return searchAll(token, query, excludeBots, onProgress);
}

export function rawToItem(raw: RawGitHubItem, summary: string): Item {
  return {
    number: raw.number,
    title: raw.title,
    url: raw.url,
    author: raw.author,
    labels: raw.labels,
    summary,
  };
}

export interface FetchRepoResult {
  repo: string;
  sections: Record<SectionKey, RawGitHubItem[]>;
}

export async function fetchRepoActivity(
  token: string,
  repo: string,
  date: string,
  excludeBots: boolean,
  onProgress?: ProgressCallback,
): Promise<FetchRepoResult> {
  const sections = {} as Record<SectionKey, RawGitHubItem[]>;
  const keys: SectionKey[] = [
    'issuesOpened',
    'issuesClosed',
    'prsOpened',
    'prsMerged',
  ];

  for (const section of keys) {
    onProgress?.(`Fetching ${section} for ${repo}…`);
    sections[section] = await fetchRepoSection(
      token,
      repo,
      date,
      section,
      excludeBots,
      onProgress,
    );
  }

  return { repo, sections };
}
