import '../../styles/newspaper.css';
import browser from 'webextension-polyfill';
import { loadConfig, validateConfig } from '../../lib/config';
import { yesterdayInTimezone } from '../../lib/dates';
import { getEdition } from '../../lib/cache';
import { buildEdition } from '../../lib/build';
import type { Edition } from '../../lib/edition';
import {
  renderEditionBody,
  renderEditionHeader,
  renderHeroStats,
  renderSearchResults,
} from '../../lib/render';
import { debounce, searchCachedEditions } from '../../lib/search';

const dateInput = document.getElementById('edition-date') as HTMLInputElement;
const buildBtn = document.getElementById('build-btn') as HTMLButtonElement;
const optionsBtn = document.getElementById('options-btn') as HTMLButtonElement;
const searchInput = document.getElementById('search-input') as HTMLInputElement;
const progressEl = document.getElementById('progress') as HTMLDivElement;
const errorEl = document.getElementById('error') as HTMLDivElement;
const searchPanel = document.getElementById('search-panel') as HTMLDivElement;
const editionPanel = document.getElementById('edition-panel') as HTMLDivElement;
const heroEl = document.getElementById('hero') as HTMLDivElement;
const editionHeaderEl = document.getElementById('edition-header') as HTMLDivElement;
const editionBodyEl = document.getElementById('edition-body') as HTMLDivElement;

let searchActive = false;

function showProgress(message: string): void {
  progressEl.textContent = message;
  progressEl.classList.remove('hidden');
}

function hideProgress(): void {
  progressEl.classList.add('hidden');
}

function showError(message: string): void {
  errorEl.innerHTML = `<h3>Something went wrong</h3><p>${escapeHtml(message)}</p><p><button type="button" class="btn btn-secondary" id="open-settings-err">Open settings</button></p>`;
  errorEl.classList.remove('hidden');
  document.getElementById('open-settings-err')?.addEventListener('click', openOptions);
}

function hideError(): void {
  errorEl.classList.add('hidden');
  errorEl.innerHTML = '';
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function openOptions(): void {
  browser.runtime.openOptionsPage();
}

function renderEdition(edition: Edition, highlight?: string): void {
  heroEl.innerHTML = renderHeroStats(edition);
  editionHeaderEl.innerHTML = renderEditionHeader(edition);
  editionBodyEl.innerHTML = renderEditionBody(edition, highlight);

  if (highlight) {
    requestAnimationFrame(() => {
      const el = document.querySelector(`[data-item-key="${CSS.escape(highlight)}"]`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }
}

function showEmptyState(message: string): void {
  heroEl.innerHTML = '';
  editionHeaderEl.innerHTML = '';
  editionBodyEl.innerHTML = `
    <div class="empty-state">
      <h3>No edition yet</h3>
      <p>${escapeHtml(message)}</p>
      <button type="button" class="btn btn-primary" id="build-empty">Build edition</button>
    </div>`;
  document.getElementById('build-empty')?.addEventListener('click', () => void runBuild());
}

function setSearchMode(active: boolean): void {
  searchActive = active;
  if (active) {
    searchPanel.classList.remove('hidden');
    editionPanel.classList.add('hidden');
  } else {
    searchPanel.classList.add('hidden');
    editionPanel.classList.remove('hidden');
    searchPanel.innerHTML = '';
  }
}

async function runSearch(query: string): Promise<void> {
  if (!query.trim()) {
    setSearchMode(false);
    return;
  }

  setSearchMode(true);
  searchPanel.innerHTML = '<p class="progress-strip">Searching cached editions…</p>';

  const { hits, editionCount } = await searchCachedEditions(query);
  searchPanel.innerHTML = renderSearchResults(hits, query, editionCount);

  searchPanel.querySelectorAll('.open-edition-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const date = (btn as HTMLElement).dataset.editionDate;
      const key = (btn as HTMLElement).dataset.itemKey;
      if (!date || !key) return;
      void openEditionFromSearch(date, key);
    });
  });
}

async function openEditionFromSearch(date: string, key: string): Promise<void> {
  searchInput.value = '';
  setSearchMode(false);

  dateInput.value = date;
  const edition = await getEdition(date);
  if (edition) {
    renderEdition(edition, key);
    return;
  }

  showEmptyState(`Edition for ${date} is not cached. Build it first.`);
}

async function loadEditionForDate(date: string): Promise<void> {
  hideError();
  const edition = await getEdition(date);
  if (edition) {
    renderEdition(edition);
    buildBtn.textContent = 'Rebuild edition';
    return;
  }

  buildBtn.textContent = 'Build edition';
  showEmptyState(
    `No cached edition for ${date}. Configure repos in settings, then build.`,
  );
}

async function runBuild(): Promise<void> {
  hideError();
  const config = await loadConfig();
  const err = validateConfig(config);
  if (err) {
    showError(`${err} Open settings to configure.`);
    return;
  }

  const date = dateInput.value;
  if (!date) {
    showError('Select an edition date.');
    return;
  }

  buildBtn.disabled = true;
  showProgress('Starting build…');

  try {
    const edition = await buildEdition(config, date, showProgress);
    hideProgress();
    renderEdition(edition);
    buildBtn.textContent = 'Rebuild edition';
  } catch (e) {
    hideProgress();
    showError(e instanceof Error ? e.message : String(e));
  } finally {
    buildBtn.disabled = false;
  }
}

async function init(): Promise<void> {
  const config = await loadConfig();
  const defaultDate = yesterdayInTimezone(config.timezone);
  dateInput.value = defaultDate;

  optionsBtn.addEventListener('click', openOptions);
  buildBtn.addEventListener('click', () => void runBuild());
  dateInput.addEventListener('change', () => {
    if (!searchActive) void loadEditionForDate(dateInput.value);
  });

  searchInput.addEventListener(
    'input',
    debounce(() => void runSearch(searchInput.value), 200),
  );

  await loadEditionForDate(defaultDate);
}

void init();
