import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const demo = new URL('nexus-demo/', root);
const read = file => readFileSync(new URL(file, demo), 'utf8');
const files = ['demo.css', 'demo.js', 'index.html'];

test('the public demo is explicitly packaged without server files or private assets', () => {
  const entries = readdirSync(demo, {withFileTypes: true});
  assert.deepEqual(entries.map(entry => entry.name).sort(), files);
  assert.ok(entries.every(entry => entry.isFile()), 'no directories or symlinks');
  const workflow = readFileSync(new URL('.github/workflows/pages.yml', root), 'utf8');
  const copy = workflow.match(/^\s*cp\s+(.+)\s+_site\/nexus-demo\/?\s*$/m)?.[1];
  assert.ok(copy, 'explicit Pages allowlist for the public demo');
  assert.deepEqual(copy.split(/\s+/).sort(), files.map(file => 'nexus-demo/' + file));
});

test('guests see a simulation with local resources and no service or storage integrations', () => {
  const page = read('index.html');
  assert.match(page, /<h1\b[^>]*>NEXUS · 项目监控中心<\/h1>/);
  assert.match(page, /模拟数据/);
  assert.match(page, /href="\.\.\/#development"/);
  const assets = [...page.matchAll(/<(?:script|link)\b[^>]*?\s(?:src|href)="([^"]+)"/gi)].map(([, path]) => path);
  assert.deepEqual(assets.sort(), ['./demo.css', './demo.js']);
  for (const id of ['role-select', 'project-select', 'advance', 'reset', 'event', 'kpis', 'table-body']) {
    assert.equal(page.split('id="' + id + '"').length, 2, id);
  }
  const script = read('demo.js');
  assert.doesNotMatch(script, /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|localStorage|sessionStorage|indexedDB)\b|document\.cookie/);
  for (const file of files) {
    assert.doesNotMatch(read(file), /https?:\/\/|\/private\/|localhost|127\.0\.0\.1|project-portal-admin|ai-pmos-design|role-monitoring-system|project-management-architecture-source/i, file);
  }
});
