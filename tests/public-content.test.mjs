import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8');
const privateRepository = 'https://github.com/wx865828625-stack/project-management-architecture-source';
const loginLinks = [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g)]
  .filter(([, href]) => href.startsWith('https://github.com/login?'));

test('one administrator entry uses GitHub login for the private repository', () => {
  assert.equal(loginLinks.length, 1);
  const [, href, label] = loginLinks[0];
  assert.equal(label, '管理员登录');
  assert.equal(new URL(href).searchParams.get('return_to'), privateRepository);
  assert.match(html, /<header\b[\s\S]*>管理员登录<\/a>[\s\S]*?<\/header>/);
});

test('visitors see a locked description with no architecture image or file links', () => {
  const architecture = html.match(/<section class="architecture-feature">([\s\S]*?)<\/section>/)?.[1];
  assert.ok(architecture);
  assert.match(architecture, /架构图仅管理员可见/);
  assert.doesNotMatch(architecture, /<img\b|<a\b|data:|base64,/i);
  assert.doesNotMatch(html, /(?:src|href)=["'][^"']*project-management-ai-architecture/i);
  assert.doesNotMatch(html, /登录查看源文件|源文件登录|查看架构图 ↗/);
});

test('private architecture assets are absent from the current public files', () => {
  for (const file of ['project-management-ai-architecture.png', 'project-management-ai-architecture.svg']) {
    assert.equal(existsSync(new URL(`assets/${file}`, root)), false, `${file} must stay in the private repository`);
  }
});

test('all three public tools and their previews remain available', () => {
  const repositories = ['project-gantt', 'ai-resource-dashboard-demo', 'cockpit-story-analysis-demo'];
  assert.equal((html.match(/<article class="card">/g) || []).length, 3);
  for (const repository of repositories) {
    assert.ok(html.includes(`href="https://wx865828625-stack.github.io/${repository}/"`));
  }
  const publicImages = [...html.matchAll(/url\(['"]?(\.\/assets\/[^)'"\s]+)/g)].map(([, path]) => path);
  assert.equal(publicImages.length, 3);
  for (const path of publicImages) assert.ok(existsSync(new URL(path, root)), `${path} must be present`);
});
