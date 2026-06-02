import type { AppConfig } from './config';
import type { Edition, RepoEdition, SectionKey } from './edition';
import { emptyRepoEdition } from './edition';
import { fetchRepoActivity, rawToItem } from './github';
import { summarizeItems } from './summarize';
import { saveEdition } from './cache';

export type BuildProgressCallback = (message: string) => void;

export async function buildEdition(
  config: AppConfig,
  date: string,
  onProgress?: BuildProgressCallback,
): Promise<Edition> {
  const edition: Edition = {
    date,
    timezone: config.timezone,
    builtAt: new Date().toISOString(),
    repos: {},
  };

  for (const repo of config.repos) {
    onProgress?.(`Collecting activity for ${repo}…`);
    const { sections } = await fetchRepoActivity(
      config.githubToken,
      repo,
      date,
      config.excludeBots,
      onProgress,
    );

    const repoEdition: RepoEdition = emptyRepoEdition();
    const sectionKeys: SectionKey[] = [
      'issuesOpened',
      'issuesClosed',
      'prsOpened',
      'prsMerged',
    ];

    for (const section of sectionKeys) {
      const raws = sections[section];
      if (raws.length === 0) continue;

      onProgress?.(`Summarizing ${raws.length} items in ${repo} (${section})…`);
      const summaries = await summarizeItems(
        config.openaiApiKey,
        config.openaiModel,
        section,
        raws,
        onProgress,
      );

      repoEdition[section] = raws.map((raw, i) =>
        rawToItem(raw, summaries[i] ?? raw.title),
      );
    }

    edition.repos[repo] = repoEdition;
  }

  onProgress?.('Saving edition to cache…');
  await saveEdition(edition);
  return edition;
}
