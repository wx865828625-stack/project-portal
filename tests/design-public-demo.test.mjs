import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const demo = new URL('design-demo/', root);
const read = name => readFileSync(new URL(name, demo), 'utf8');
const files = ['architecture.png', 'design.css', 'design.js', 'index.html'];
const industries = ['软件与互联网', '智能硬件与制造', '金融科技', '建筑工程与基础设施', '医药与医疗器械',
  '市场品牌与内容', '咨询与专业服务', '教育培训', '人工智能', 'IT与数字化'];

function values(source, attribute) {
  const attributes = new RegExp('\\s' + attribute + '\\s*=\\s*(["\\x27])([^"\\x27]*)\\1', 'gi');
  return Array.from(source.matchAll(attributes), match => match[2]);
}

test('Pages publishes an explicit allowlist of four visitor files, never the private design tree', () => {
  const entries = readdirSync(demo, {withFileTypes:true});
  assert.deepEqual(entries.map(entry => entry.name).sort(), files);
  assert.ok(entries.every(entry => entry.isFile()), 'no symlinks or directories');
  const workflow = readFileSync(new URL('.github/workflows/pages.yml', root), 'utf8');
  const copies = [...workflow.matchAll(/^[ \t]*cp[ \t]+(.+?)[ \t]+_site\/design-demo\/?[ \t]*$/gm)];
  assert.deepEqual(copies.flatMap(match => match[1].split(/\s+/)).sort(), files.map(file => 'design-demo/' + file));
  assert.deepEqual(readFileSync(new URL('architecture.png', demo)).subarray(0, 8),
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
});

test('the original AI-PMOS home, architecture, and matching ten industry filters are present', () => {
  const page = read('index.html');
  assert.match(page, /AI-PMOS 设计中心/);
  assert.match(page, /<h1\b[^>]*>\s*AI 原生 · 多行业项目管理操作系统\s*<br\s*\/?>\s*全套设计方案\s*<\/h1>/);
  for (const section of ['guide', 'arch', 'industries']) {
    assert.match(page, new RegExp('<section\\b[^>]*\\bid="' + section + '"'));
    assert.ok(values(page, 'href').includes('#' + section));
  }
  assert.match(page, /总体分层架构图/);
  const tags = page.match(/<[a-z][^>]*>/gi) || [];
  const withClass = name => tags.filter(tag => values(tag, 'class')[0]?.split(/\s+/).includes(name));
  assert.deepEqual(withClass('fbtn').flatMap(tag => values(tag, 'data-k')), ['all', ...industries]);
  assert.deepEqual(withClass('ind-card').flatMap(tag => values(tag, 'data-name')), industries);
  assert.doesNotMatch(page, /晴窗预约|纸上风景|松果小铺|id="(?:ai-prompt|checklist|phase-title)"/);
});

test('guests can navigate the public home and architecture without any private links or integrations', () => {
  const page = read('index.html');
  const tags = page.match(/<[a-z][^>]*>/gi) || [];
  const ids = new Set(values(page, 'id'));
  const resources = [];
  assert.ok(values(page, 'href').includes('../#development'));
  for (const tag of tags) {
    for (const href of values(tag, 'href').concat(values(tag, 'src'))) {
      if (href.startsWith('#')) assert.ok(ids.has(href.slice(1)), 'missing anchor: ' + href);
      else if (href !== '../#development') resources.push(href.replace(/^\.\//, ''));
    }
  }
  assert.deepEqual([...new Set(resources)].sort(), ['architecture.png', 'design.css', 'design.js']);
  const images = tags.filter(tag => /^<img\b/i.test(tag));
  assert.ok(images.length && images.every(tag => /^(\.\/)?architecture\.png$/.test(values(tag, 'src')[0])));
  assert.match(page, /connect-src 'none'/);
  assert.doesNotMatch(page, /<(?:iframe|form|object|embed|base)\b|\s(?:srcset|action|on\w+)=[^\s>]|data:[^\s>]*base64,|http-equiv=["']refresh/i);
  const script = read('design.js');
  assert.doesNotMatch(script, /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|localStorage|sessionStorage|indexedDB)\b|document\.cookie/);
  assert.doesNotMatch(read('design.css'), /@import\b|url\s*\(/i);
  for (const text of [page, script, read('design.css')]) {
    assert.doesNotMatch(text, /https?:\/\/|localhost|127\.0\.0\.1|\/Users\/|ai-pmos-design|project-portal-admin|codespaces\.new|04-行业方案\/|05-模板总包\/|99-工具\//i);
  }
});
