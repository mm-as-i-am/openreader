#!/usr/bin/env node
'use strict';

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const notesPath = path.join(root, 'src/generated/releaseNotes.json');
const bodyPath = path.join(root, 'release-notes.md');

// Commits touching only these paths are left out of the notes.
// Keep in sync with paths-ignore in .github/workflows/android-release.yml
const NON_RELEASE_PATHS = [
  'docs/**',
  '**/*.md',
  'LICENSE',
  'Makefile',
  'eas.json',
  '.gitignore',
  '.github/**',
  '**/__tests__/**',
  'jest.config.js',
  'jest.setup.js',
  'eslint.config.js',
  'scripts/write-release-notes.js',
];

function git(args) {
  return execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
  }).trim();
}

function commitExists(sha) {
  if (!sha) return false;
  try {
    git(['cat-file', '-e', `${sha}^{commit}`]);
    return true;
  } catch {
    return false;
  }
}

function commitFromReleaseBody(body) {
  const match = String(body || '').match(/^\s*-\s*Commit:\s*([0-9a-f]{7,64})\s*$/im);
  return match ? match[1] : null;
}

function tagCommit(tag) {
  if (!tag) return null;
  try {
    return execFileSync('git', ['rev-list', '-n', '1', tag], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

async function latestRelease() {
  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo) return null;
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  const response = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'openreader-release-notes',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`GitHub releases/latest failed: ${response.status} ${response.statusText}`);
  }
  return response.json();
}

function previousCommit(release) {
  if (!release) return null;
  const fromBody = commitFromReleaseBody(release.body);
  if (commitExists(fromBody)) return fromBody;
  const fromTag = tagCommit(release.tag_name);
  if (commitExists(fromTag)) return fromTag;
  return null;
}

function commitSubjects(prev) {
  const range = prev ? `${prev}..HEAD` : 'HEAD';
  const pathspecs = ['.', ...NON_RELEASE_PATHS.map((p) => `:(exclude,glob)${p}`)];
  const raw = git(['log', '--no-merges', '--pretty=format:%s', range, '--', ...pathspecs]);
  const notes = raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  if (notes.length > 0) return notes;
  const head = git(['log', '-1', '--pretty=format:%s']);
  return head ? [head] : [];
}

function releaseVersion(tag, appVersion) {
  const trimmed = String(tag || '').replace(/^v/, '');
  return trimmed || appVersion || '';
}

function markdownBody(notes, sha, appVersion) {
  const bullets = notes.map((note) => `- ${note}`).join('\n');
  return `${bullets}

Sideload Android APK (arm64-v8a).

- Commit: ${sha}
- App version: ${appVersion}
`;
}

async function main() {
  const tag = process.env.TAG || '';
  const appVersion = process.env.VERSION || '';
  const sha = process.env.GITHUB_SHA || git(['rev-parse', 'HEAD']);
  const release = await latestRelease();
  const prev = previousCommit(release);
  const notes = commitSubjects(prev);
  const version = releaseVersion(tag, appVersion);
  const payload = { tag, version, notes };

  fs.mkdirSync(path.dirname(notesPath), { recursive: true });
  fs.writeFileSync(notesPath, `${JSON.stringify(payload, null, 2)}\n`);
  fs.writeFileSync(bodyPath, markdownBody(notes, sha, appVersion));

  console.log(`Previous release: ${release ? release.tag_name : '(none)'}`);
  console.log(`Previous commit: ${prev || '(full history)'}`);
  console.log(`Notes: ${notes.length}`);
  for (const note of notes) console.log(`- ${note}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
