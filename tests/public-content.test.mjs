import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8');
const privateRepository = 'https://github.com/wx865828625-stack/project-portal-admin';
const loginLinks = [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g)]
  .filter(([, href]) => href.startsWith('https://github.com/login?'));

test('one administrator entry uses GitHub login for the private admin workspace', () => {
  assert.equal(loginLinks.length, 1);
  const [, href, label] = loginLinks[0];
  assert.equal(label, '管理员登录');
  assert.equal(new URL(href).searchParams.get('return_to'), privateRepository);
  assert.match(html, /<header\b[\s\S]*>管理员登录<\/a>[\s\S]*?<\/header>/);
});

test('private dashboards are not included on the public homepage', () => {
  assert.doesNotMatch(html, /NEXUS|项目监控中心|role-monitoring-system|localhost:4173/i);
  assert.equal((html.match(/project-portal-admin/g) || []).length, 1);
});

test('visitors see the architecture preview without a source-file login entry', () => {
  const architecture = html.match(/<section class="architecture-feature">([\s\S]*?)<\/section>/)?.[1];
  assert.ok(architecture);
  assert.match(architecture, /<img\b[^>]*src="\.\/assets\/project-management-ai-architecture\.png"/);
  assert.match(architecture, /<a\b[^>]*href="\.\/assets\/project-management-ai-architecture\.png"[^>]*target="_blank"[^>]*>查看架构图 ↗<\/a>/);
  assert.equal((architecture.match(/<a\b/g) || []).length, 1);
  assert.match(architecture, /可编辑源文件请通过右上角“管理员登录”访问/);
  assert.doesNotMatch(architecture, /architecture-locked|仅管理员可见|data:|base64,/i);
  assert.doesNotMatch(html, /(?:src|href)=["'][^"']*(?:project-management-ai-architecture\.svg|build_generic_pm_ai_architecture\.py)/i);
  assert.doesNotMatch(html, /登录查看源文件|源文件登录/);
});

test('the architecture preview is public while editable source files remain private', () => {
  const preview = new URL('assets/project-management-ai-architecture.png', root);
  assert.ok(existsSync(preview), 'the public architecture preview must be present');
  assert.deepEqual([...readFileSync(preview).subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  for (const file of ['project-management-ai-architecture.svg', 'build_generic_pm_ai_architecture.py']) {
    for (const directory of ['', 'assets/']) {
      assert.equal(existsSync(new URL(`${directory}${file}`, root)), false, `${file} must stay in the private repository`);
    }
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

test('the Feishu lightweight-practice entry and downloadable card are public', () => {
  const practices = readFileSync(new URL('feishu-practices.html', root), 'utf8');
  assert.match(html, /href="\.\/feishu-practices\.html"/);
  for (const title of ['xx专项 需求监控日报', '车型A 需求日报', 'xx部门全量需求每日监控']) assert.match(practices, new RegExp(title));
  for (const jsonName of ['feishu-feature-daily-card.json', 'feishu-vehicle-a-daily-card.json', 'feishu-department-daily-card.json']) assert.match(practices, new RegExp(`href="\\./assets/${jsonName}" download`));
  for (const path of ['assets/feishu-department-daily-card-preview.png', 'assets/feishu-department-daily-card.json', 'assets/feishu-feature-daily-card-preview.png', 'assets/feishu-feature-daily-card.json', 'assets/feishu-vehicle-a-daily-card-preview.png', 'assets/feishu-vehicle-a-daily-card.json']) {
    assert.ok(existsSync(new URL(path, root)), `${path} must be present`);
  }
});
