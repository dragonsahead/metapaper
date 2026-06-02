import browser from 'webextension-polyfill';

export interface AppConfig {
  githubToken: string;
  openaiApiKey: string;
  openaiModel: string;
  timezone: string;
  repos: string[];
  excludeBots: boolean;
}

export const DEFAULT_CONFIG: AppConfig = {
  githubToken: '',
  openaiApiKey: '',
  openaiModel: 'gpt-4o-mini',
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  repos: [],
  excludeBots: true,
};

const STORAGE_KEY = 'metabaseTimesConfig';

export async function loadConfig(): Promise<AppConfig> {
  const stored = await browser.storage.local.get(STORAGE_KEY);
  const raw = stored[STORAGE_KEY] as Partial<AppConfig> | undefined;
  return { ...DEFAULT_CONFIG, ...raw };
}

export async function saveConfig(config: AppConfig): Promise<void> {
  await browser.storage.local.set({ [STORAGE_KEY]: config });
}

export function parseRepos(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && line.includes('/'));
}

export function validateConfig(config: AppConfig): string | null {
  if (!config.githubToken.trim()) {
    return 'GitHub token is required.';
  }
  if (!config.openaiApiKey.trim()) {
    return 'OpenAI API key is required.';
  }
  if (config.repos.length === 0) {
    return 'Add at least one repository (owner/repo).';
  }
  for (const repo of config.repos) {
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) {
      return `Invalid repository format: ${repo}`;
    }
  }
  return null;
}
