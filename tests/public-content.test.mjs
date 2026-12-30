import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8');
const privateRepository = 'https://github.com/wx865828625-stack/project-portal-admin';
const loginLinks = [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g)]
  .filter(([, href]) => href.startsWith('https://github.com/login?'));

test('the homepage introduction does not hard-code portfolio totals or promise universal guest access', () => {
  const hero = html.match(/<section class="hero">([\s\S]*?)<\/section>/)?.[1];
  assert.ok(hero, 'homepage introduction must be present');
  const text = hero.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.doesNotMatch(text, /[\d零一二两三四五六七八九十百]+\s*(?:个|项|套)?\s*(?:公开演示|项目(?:管理工具)?|实践|可在线体验|体系架构)/);
  assert.doesNotMatch(text, /(?:所有项目|全部项目|每个项目)[^。！？]{0,40}(?:无需登录|免登录|匿名(?:使用|体验|访问))/);
});

test('one administrator entry uses GitHub login for the private admin workspace', () => {
  assert.equal(loginLinks.length, 1);
  const [, href, label] = loginLinks[0];
  assert.equal(label, '管理员登录');
  assert.equal(new URL(href).searchParams.get('return_to'), privateRepository);
  assert.match(html, /<header\b[\s\S]*>管理员登录<\/a>[\s\S]*?<\/header>/);
});

test('development cards distinguish public experiences from private administrator material', () => {
  const section = html.match(/<section\b[^>]*id="development"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(section);
  assert.match(section, /<h2 id="development-title">开发中<\/h2>/);
  const list = section.match(/<ul class="development-list">([\s\S]*?)<\/ul>/)?.[1];
  assert.ok(list);
  const cards = [...list.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map(([, card]) => card);
  assert.deepEqual(cards.map(card => card.match(/<h3\b[^>]*>([^<]+)<\/h3>/)?.[1]), ['NEXUS · 项目监控中心', 'AI 项目管理体系设计', 'AI 项目管理流程学习', '周报助手 · 多车型专项周报']);
  for (const card of cards) assert.match(card, /<span class="badge badge-development">[^<]+<\/span>/);
  assert.match(cards[0], /<a\b[^>]*\bhref="https:\/\/wx865828625-stack\.github\.io\/project-portal\/nexus-demo\/"[^>]*>\s*体验看板(?:\s*↗)?\s*<\/a>/);
  assert.match(cards[1], /<a\b[^>]*\bhref="https:\/\/wx865828625-stack\.github\.io\/project-portal\/design-demo\/"[^>]*>\s*体验设计(?:\s*↗)?\s*<\/a>/);
  assert.match(cards[2], /<span class="badge badge-development">资料已整理<\/span>/);
  assert.match(cards[2], /<span class="badge badge-admin">仅管理员可见<\/span>/);
  assert.match(cards[3], /<a\b[^>]*\bhref="\.\/weekly-demo\/"[^>]*>\s*体验周报(?:\s*↗)?\s*<\/a>/);
  assert.equal((section.match(/<a\b/gi) || []).length, 3);
  assert.doesNotMatch(section, /<(?:button|input|img|script|form|iframe)\b|\b(?:src|on\w+)\s*=/i);
});

test('the weekly-report demo ships only its self-contained simulated experience', () => {
  const files = ['index.html', 'styles.css', 'app.mjs', 'engine.mjs', 'samples.mjs', 'report.mjs'];
  const workflow = readFileSync(new URL('.github/workflows/pages.yml', root), 'utf8');
  const copy = workflow.match(/^\s*cp (weekly-demo\/[^\n]+) _site\/weekly-demo\/\s*$/m)?.[1];
  assert.equal(copy, files.map(file => `weekly-demo/${file}`).join(' '));
  for (const file of files) {
    const contents = readFileSync(new URL(`weekly-demo/${file}`, root), 'utf8');
    assert.doesNotMatch(contents, /https?:\/\/[^\s'"<>]*(?:feishu\.cn|larksuite\.com|xiaomi\.com|mioffice\.cn|atlassian\.net)/i, file);
  }
});

test('development is the final content section after Feishu practices', () => {
  assert.match(html, /<section class="feishu-practices">[\s\S]*?<\/section>\s*<section class="development" id="development"[^>]*>(?:(?!<\/section>)[\s\S])*<\/section>\s*<\/main>/);
});

test('the public homepage contains no private project URLs or code', () => {
  assert.doesNotMatch(html, /role-monitoring-system|localhost:4173|codespaces\.new|app\.github\.dev|raw\.githubusercontent\.com|ai-pmos-design|ai-resource-dashboard(?!-demo)|project-management-architecture-source|github\.com\/wx865828625-stack[/%][^"\s]+/i);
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

test('all three public tools show production status and keep their original links and previews', () => {
  const cards = [...html.matchAll(/<article class="card">([\s\S]*?)<\/article>/g)].map(([, card]) => {
    const title = card.match(/<h3\b[^>]*>([^<]+)<\/h3>/)?.[1];
    assert.match(card, /<\/h3>\s*<span\b[^>]*>\s*已投产\s*<\/span>/, title);
    return [title, card.match(/href="([^"]+)"/)?.[1]];
  });
  assert.deepEqual(cards, [
    ['项目甘特图', 'https://wx865828625-stack.github.io/project-gantt/'],
    ['项目人力资源看板', 'https://wx865828625-stack.github.io/ai-resource-dashboard-demo/'],
    ['需求交付和管理分析', 'https://wx865828625-stack.github.io/cockpit-story-analysis-demo/'],
  ]);
  const publicImages = [...html.matchAll(/url\(['"]?(\.\/assets\/[^)'"\s]+)/g)].map(([, path]) => path);
  assert.equal(publicImages.length, 3);
  for (const path of publicImages) assert.ok(existsSync(new URL(path, root)), `${path} must be present`);
});

test('the Feishu lightweight-practice entry and downloadable card are public', () => {
  const practices = readFileSync(new URL('feishu-practices.html', root), 'utf8');
  const section = html.match(/<section class="feishu-practices">([\s\S]*?)<\/section>/)?.[1];
  assert.ok(section);
  assert.match(section, /<h2\b[^>]*>飞书轻实践<\/h2>\s*<span\b[^>]*>\s*已投产\s*<\/span>/);
  assert.match(practices, /<h1\b[^>]*>飞书轻实践<\/h1>\s*<span\b[^>]*>\s*已投产\s*<\/span>/);
  assert.match(section, /<a\b[^>]*href="\.\/feishu-practices\.html"[^>]*>进入轻实践汇总 ↗<\/a>/);
  assert.match(section, /功能维度、产品维度和综合视角/);
  assert.doesNotMatch(section, /车型维度/);
  assert.match(section, /<a class="practice-entry-preview" href="\.\/feishu-practices\.html"[^>]*>\s*<img src="\.\/assets\/feishu-department-daily-card-preview\.png"/);
  for (const title of ['xx专项 需求监控日报', '车型A 需求日报', 'xx部门全量需求每日监控']) assert.match(practices, new RegExp(title));
  for (const jsonName of ['feishu-feature-daily-card.json', 'feishu-vehicle-a-daily-card.json', 'feishu-department-daily-card.json']) assert.match(practices, new RegExp(`href="\\./assets/${jsonName}" download`));
  for (const path of ['assets/feishu-department-daily-card-preview.png', 'assets/feishu-department-daily-card.json', 'assets/feishu-feature-daily-card-preview.png', 'assets/feishu-feature-daily-card.json', 'assets/feishu-vehicle-a-daily-card-preview.png', 'assets/feishu-vehicle-a-daily-card.json']) {
    assert.ok(existsSync(new URL(path, root)), `${path} must be present`);
  }
});
