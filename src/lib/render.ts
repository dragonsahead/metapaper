import type { Edition, Item, SectionKey } from './edition';
import { SECTION_LABELS, editionStats, itemKey } from './edition';
import { formatEditionDate } from './dates';
import type { SearchHit } from './search';
import { highlightText } from './search';

const SECTIONS: SectionKey[] = [
  'issuesOpened',
  'issuesClosed',
  'prsOpened',
  'prsMerged',
];

export function renderHeroStats(edition: Edition): string {
  const s = editionStats(edition);
  return `
    <div class="hero-stats">
      <div class="stat-card"><div class="stat-value">${s.issuesOpened}</div><div class="stat-label">Issues opened</div></div>
      <div class="stat-card"><div class="stat-value">${s.issuesClosed}</div><div class="stat-label">Issues closed</div></div>
      <div class="stat-card"><div class="stat-value">${s.prsOpened}</div><div class="stat-label">PRs opened</div></div>
      <div class="stat-card"><div class="stat-value">${s.prsMerged}</div><div class="stat-label">PRs merged</div></div>
    </div>`;
}

export function renderEditionHeader(edition: Edition): string {
  const formatted = formatEditionDate(edition.date, edition.timezone);
  const built = new Date(edition.builtAt).toLocaleString();
  return `
    <header class="edition-header">
      <h2>${escapeHtml(formatted)}</h2>
      <p class="edition-meta">Edition for ${escapeHtml(edition.date)} · Built ${escapeHtml(built)}</p>
    </header>`;
}

function renderArticleCard(
  item: Item,
  repo: string,
  section: SectionKey,
  highlightKey?: string,
): string {
  const key = itemKey(repo, section, item.number);
  const highlightClass =
    highlightKey === key ? ' article-card highlight' : ' article-card';
  const mergedClass = section === 'prsMerged' ? ' merged' : '';
  const labels = item.labels
    .map(
      (l) =>
        `<span class="label-chip${mergedClass}">${escapeHtml(l)}</span>`,
    )
    .join('');

  return `
    <article class="${highlightClass.trim()}" data-item-key="${escapeHtml(key)}">
      <h5><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener">#${item.number} ${escapeHtml(item.title)}</a></h5>
      <p class="summary">${escapeHtml(item.summary)}</p>
      <p class="byline">By ${escapeHtml(item.author)}</p>
      ${labels ? `<div class="labels">${labels}</div>` : ''}
    </article>`;
}

export function renderEditionBody(
  edition: Edition,
  highlightKey?: string,
): string {
  const repos = Object.keys(edition.repos).sort();
  if (repos.length === 0) {
    return `<div class="empty-state"><h3>No activity</h3><p>No issues or PRs matched for this date.</p></div>`;
  }

  let html = '';
  for (const repo of repos) {
    const data = edition.repos[repo];
    let repoHasContent = false;
    let sectionsHtml = '';

    for (const section of SECTIONS) {
      const items = data[section];
      if (items.length === 0) continue;
      repoHasContent = true;
      const cards = items
        .map((item) => renderArticleCard(item, repo, section, highlightKey))
        .join('');
      sectionsHtml += `
        <div class="section-block">
          <h4>${escapeHtml(SECTION_LABELS[section])}</h4>
          <div class="articles-grid">${cards}</div>
        </div>`;
    }

    if (repoHasContent) {
      html += `<section class="repo-block"><h3>${escapeHtml(repo)}</h3>${sectionsHtml}</section>`;
    }
  }

  if (!html) {
    return `<div class="empty-state"><h3>No activity</h3><p>No issues or PRs matched for this date.</p></div>`;
  }

  return html;
}

export function renderSearchResults(
  hits: SearchHit[],
  query: string,
  editionCount: number,
): string {
  if (hits.length === 0) {
    return `
      <div class="search-results">
        <h3>No results</h3>
        <div class="empty-state">
          <p>No matches for "${escapeHtml(query)}" in ${editionCount} cached edition${editionCount === 1 ? '' : 's'}.</p>
          <p>Build more daily editions to expand search coverage.</p>
        </div>
      </div>`;
  }

  const rows = hits
    .map((hit) => {
      const key = itemKey(hit.repo, hit.section, hit.item.number);
      const sectionLabel = SECTION_LABELS[hit.section];
      return `
        <div class="search-hit" data-item-key="${escapeHtml(key)}" data-edition-date="${escapeHtml(hit.editionDate)}">
          <div class="search-hit-main">
            <div class="search-hit-meta">
              <span class="chip">${escapeHtml(hit.editionDate)}</span>
              <span class="chip">${escapeHtml(hit.repo)}</span>
              <span class="chip">${escapeHtml(sectionLabel)}</span>
            </div>
            <h5><a href="${escapeHtml(hit.item.url)}" target="_blank" rel="noopener">#${hit.item.number} ${highlightText(hit.item.title, query)}</a></h5>
            <p class="summary">${highlightText(hit.item.summary, query)}</p>
          </div>
          <button type="button" class="btn btn-secondary open-edition-btn" data-edition-date="${escapeHtml(hit.editionDate)}" data-item-key="${escapeHtml(key)}">Open edition</button>
        </div>`;
    })
    .join('');

  return `
    <div class="search-results">
      <h3>${hits.length} result${hits.length === 1 ? '' : 's'} across ${editionCount} cached edition${editionCount === 1 ? '' : 's'}</h3>
      ${rows}
    </div>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
