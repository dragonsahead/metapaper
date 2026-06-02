import '../../styles/newspaper.css';
import {
  loadConfig,
  parseRepos,
  saveConfig,
  validateConfig,
  type AppConfig,
} from '../../lib/config';

const form = document.getElementById('options-form') as HTMLFormElement;
const statusEl = document.getElementById('status') as HTMLDivElement;
const githubToken = document.getElementById('github-token') as HTMLInputElement;
const openaiKey = document.getElementById('openai-key') as HTMLInputElement;
const openaiModel = document.getElementById('openai-model') as HTMLInputElement;
const timezone = document.getElementById('timezone') as HTMLInputElement;
const repos = document.getElementById('repos') as HTMLTextAreaElement;
const excludeBots = document.getElementById('exclude-bots') as HTMLInputElement;

function showStatus(message: string, type: 'success' | 'error'): void {
  statusEl.textContent = message;
  statusEl.className = `status-msg ${type}`;
  statusEl.classList.remove('hidden');
}

async function populateForm(): Promise<void> {
  const config = await loadConfig();
  githubToken.value = config.githubToken;
  openaiKey.value = config.openaiApiKey;
  openaiModel.value = config.openaiModel;
  timezone.value = config.timezone;
  repos.value = config.repos.join('\n');
  excludeBots.checked = config.excludeBots;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const config: AppConfig = {
    githubToken: githubToken.value.trim(),
    openaiApiKey: openaiKey.value.trim(),
    openaiModel: openaiModel.value.trim() || 'gpt-4o-mini',
    timezone: timezone.value.trim() || Intl.DateTimeFormat().resolvedOptions().timeZone,
    repos: parseRepos(repos.value),
    excludeBots: excludeBots.checked,
  };

  const err = validateConfig(config);
  if (err) {
    showStatus(err, 'error');
    return;
  }

  await saveConfig(config);
  showStatus('Settings saved.', 'success');
});

void populateForm();
