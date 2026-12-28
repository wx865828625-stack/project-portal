import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const demo = new URL('design-demo/', root);
const read = name => readFileSync(new URL(name, demo), 'utf8');
const files = ['design.css', 'design.js', 'index.html'];

test('Pages packages only the standalone public design example', () => {
  const entries = readdirSync(demo, {withFileTypes: true});
  assert.deepEqual(entries.map(entry => entry.name).sort(), files);
  assert.ok(entries.every(entry => entry.isFile()), 'no directories or symlinks');
  const workflow = readFileSync(new URL('.github/workflows/pages.yml', root), 'utf8');
  const copies = [...workflow.matchAll(/^\s*cp\s+(.+)\s+_site\/design-demo\/?\s*$/gm)];
  assert.equal(copies.length, 1, 'one explicit Pages copy allowlist');
  assert.deepEqual(copies[0][1].split(/\s+/).sort(), files.map(file => 'design-demo/' + file));
});

test('the visitor design example is identified as public and uses only local assets', () => {
  const page = read('index.html');
  assert.match(page, /<h1\b[^>]*>\s*AI 项目管理体系设计\s*<\/h1>/);
  assert.match(page, /公开示例/);
  assert.match(page, /href="\.\.\/#development"/);
  const assets = [...page.matchAll(/<(?:script|link)\b[^>]*?\s(?:src|href)="([^"]+)"/gi)].map(([, url]) => url);
  assert.deepEqual(assets.sort(), ['./design.css', './design.js']);
  assert.match(page, /connect-src 'none'/);
  for (const id of ['industry', 'stages', 'phase-title', 'owner', 'deliverable', 'ai-prompt', 'checklist', 'progress']) {
    assert.equal(page.split('id="' + id + '"').length, 2, id);
  }
  assert.doesNotMatch(read('design.js'), /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|localStorage|sessionStorage|indexedDB)\b|document\.cookie/);
  for (const file of files) {
    assert.doesNotMatch(read(file), /https?:\/\/|\/private\/|localhost|127\.0\.0\.1|project-portal-admin|ai-pmos-design|app\.github\.dev/i, file);
  }
});
