import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  manifest: {
    name: 'Metabase Times',
    description: 'Daily GitHub digest — issues and PRs from your repos, styled like a newspaper.',
    version: '1.0.0',
    permissions: ['storage'],
    host_permissions: [
      'https://api.github.com/*',
      'https://api.openai.com/*',
    ],
    action: {
      default_title: 'Open Metabase Times',
    },
    options_ui: {
      page: 'options.html',
      open_in_tab: true as const,
    },
    browser_specific_settings: {
      gecko: {
        id: 'metabase-times@metabase.internal',
        strict_min_version: '109.0',
      },
    },
  },
});
