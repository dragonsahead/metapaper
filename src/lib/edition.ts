export type SectionKey =
  | 'issuesOpened'
  | 'issuesClosed'
  | 'prsOpened'
  | 'prsMerged';

export interface Item {
  number: number;
  title: string;
  url: string;
  author: string;
  labels: string[];
  summary: string;
}

export interface RepoEdition {
  issuesOpened: Item[];
  issuesClosed: Item[];
  prsOpened: Item[];
  prsMerged: Item[];
}

export interface Edition {
  date: string;
  timezone: string;
  builtAt: string;
  repos: Record<string, RepoEdition>;
}

export const SECTION_LABELS: Record<SectionKey, string> = {
  issuesOpened: 'Issues opened',
  issuesClosed: 'Issues closed',
  prsOpened: 'PRs opened',
  prsMerged: 'PRs merged',
};

export function itemKey(
  repo: string,
  section: SectionKey,
  number: number,
): string {
  return `${repo}:${section}:${number}`;
}

export function emptyRepoEdition(): RepoEdition {
  return {
    issuesOpened: [],
    issuesClosed: [],
    prsOpened: [],
    prsMerged: [],
  };
}

export function editionStats(edition: Edition): {
  issuesOpened: number;
  issuesClosed: number;
  prsOpened: number;
  prsMerged: number;
  total: number;
} {
  let issuesOpened = 0;
  let issuesClosed = 0;
  let prsOpened = 0;
  let prsMerged = 0;

  for (const repo of Object.values(edition.repos)) {
    issuesOpened += repo.issuesOpened.length;
    issuesClosed += repo.issuesClosed.length;
    prsOpened += repo.prsOpened.length;
    prsMerged += repo.prsMerged.length;
  }

  return {
    issuesOpened,
    issuesClosed,
    prsOpened,
    prsMerged,
    total: issuesOpened + issuesClosed + prsOpened + prsMerged,
  };
}
