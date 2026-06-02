import type { RawGitHubItem } from './github';
import type { SectionKey } from './edition';
import { SECTION_LABELS } from './edition';

const BATCH_SIZE = 15;

export type ProgressCallback = (message: string) => void;

interface SummarizeInput {
  section: SectionKey;
  title: string;
  body: string;
}

const SYSTEM_PROMPT = `You summarize GitHub issues and pull requests for an internal daily newspaper.
For each item, write exactly one neutral sentence (no markdown, no bullet points).
- issuesOpened: what problem or request is reported
- issuesClosed: what was resolved or closed out
- prsOpened: what the change does or fixes
- prsMerged: what shipped or was merged

Respond with ONLY a JSON array of strings, one summary per item, in the same order as the input.`;

export async function summarizeItems(
  apiKey: string,
  model: string,
  section: SectionKey,
  items: RawGitHubItem[],
  onProgress?: ProgressCallback,
): Promise<string[]> {
  if (items.length === 0) return [];

  const summaries: string[] = [];

  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    const batch = items.slice(i, i + BATCH_SIZE);
    onProgress?.(
      `Summarizing ${batch.length} ${SECTION_LABELS[section].toLowerCase()} (${i + 1}–${i + batch.length} of ${items.length})…`,
    );

    const batchSummaries = await summarizeBatch(apiKey, model, section, batch);
    summaries.push(...batchSummaries);
  }

  return summaries;
}

async function summarizeBatch(
  apiKey: string,
  model: string,
  section: SectionKey,
  items: RawGitHubItem[],
): Promise<string[]> {
  const payload: SummarizeInput[] = items.map((item) => ({
    section,
    title: item.title,
    body: item.body.slice(0, 2000),
  }));

  const userContent = JSON.stringify(payload, null, 0);

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: `Section: ${section}\n\nItems:\n${userContent}`,
          },
        ],
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      console.warn('OpenAI error, using title fallback:', err);
      return items.map((item) => item.title);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content?.trim();
    if (!content) return items.map((item) => item.title);

    const parsed = parseSummaryJson(content, items.length);
    if (parsed) return parsed;

    return items.map((item) => item.title);
  } catch (e) {
    console.warn('Summarize failed:', e);
    return items.map((item) => item.title);
  }
}

function parseSummaryJson(content: string, expectedLen: number): string[] | null {
  let text = content;
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) text = fence[1].trim();

  try {
    const arr = JSON.parse(text) as unknown;
    if (!Array.isArray(arr)) return null;
    const strings = arr.map((v) => String(v).trim());
    if (strings.length !== expectedLen) {
      while (strings.length < expectedLen) {
        strings.push('(no summary)');
      }
      return strings.slice(0, expectedLen);
    }
    return strings;
  } catch {
    return null;
  }
}
