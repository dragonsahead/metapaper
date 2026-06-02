# Metabase Times

A browser extension that generates a daily **newspaper-style digest** of GitHub activity across your repositories: issues opened and closed, PRs opened and merged — with AI summaries and Metabase-inspired styling.

Works in **Chrome**, **Edge**, and **Firefox**. All data fetching and summarization runs in your browser; editions are cached locally in IndexedDB.

## Features

- Build a daily edition for any date (defaults to yesterday in your timezone)
- OpenAI summaries for each issue and PR
- **Search across all cached editions** (title, summary, author, labels, repo)
- Metabase.com-inspired colors and typography (Lato, brand blue `#509EE3`)
- No backend — GitHub and OpenAI tokens stored in extension local storage only

## Install (development)

```bash
npm install
node scripts/generate-icons.mjs
npm run dev
```

### Chrome / Edge

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select the `.output/chrome-mv3` folder (created by `npm run dev`)

### Firefox

1. Open `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on**
3. Select any file inside `.output/firefox-mv3` (e.g. `manifest.json`)

## Usage

1. Open **Settings** (extension options) and configure:
   - GitHub personal access token (read access to target repos)
   - OpenAI API key and model (default `gpt-4o-mini`)
   - Timezone (IANA name)
   - Repositories, one per line: `owner/repo`
2. Click the extension toolbar icon to open **Metabase Times**
3. Pick a date and click **Build edition** (first run calls GitHub + OpenAI; later visits load from cache)
4. Use the masthead **search** to find items across all cached editions

## Token scopes

### GitHub

Use a fine-grained PAT or classic token with **read-only** access to the repositories you list. Required scopes:

- **Contents**: Read (for private repos)
- **Issues**: Read
- **Pull requests**: Read

Or classic `repo` (private) / `public_repo` (public only).

### OpenAI

An API key with access to the chat completions endpoint for your chosen model.

## Security

- Tokens are stored in `browser.storage.local` on your machine only
- They are sent only to `api.github.com` and `api.openai.com`
- OpenAI keys in browser extensions can be extracted by anyone with access to your profile — use a key with usage limits; prefer internal use only
- Do not commit tokens to git

## Build for release

```bash
npm run build
npm run zip
```

Artifacts appear under `.output/`.

## Project structure

```
src/
  entrypoints/
    background.ts      # Opens newspaper tab on icon click
    newspaper/         # Main digest UI
    options/           # Settings page
  lib/
    github.ts          # GitHub Search API
    summarize.ts       # OpenAI batch summaries
    build.ts           # Edition builder
    cache.ts           # IndexedDB editions
    search.ts          # Cross-edition search
    config.ts          # Settings persistence
```

## Disclaimer

Metabase Times uses Metabase **color and typography cues** for an internal digest. It is not an official Metabase product or editorial site.
