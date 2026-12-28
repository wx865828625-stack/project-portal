import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const demo = new URL('nexus-demo/', root);
const read = file => readFileSync(new URL(file, demo), 'utf8');
const files = ['app.mjs', 'engine.mjs', 'index.html', 'role-config.mjs', 'seed-data.mjs', 'styles.css'];
const load = file => import(new URL(file, demo));

test('the public demo is explicitly packaged without server files or private assets', () => {
  const entries = readdirSync(demo, {withFileTypes: true});
  assert.deepEqual(entries.map(entry => entry.name).sort(), files);
  assert.ok(entries.every(entry => entry.isFile()), 'no directories or symlinks');
  const workflow = readFileSync(new URL('.github/workflows/pages.yml', root), 'utf8');
  const copy = workflow.match(/^\s*cp\s+(.+)\s+_site\/nexus-demo\/?\s*$/m)?.[1];
  assert.ok(copy, 'explicit Pages allowlist for the public demo');
  assert.deepEqual(copy.split(/\s+/).sort(), files.map(file => 'nexus-demo/' + file));
});

test('the original client uses only public modules, the shared architecture image and its own browser storage', () => {
  const page = read('index.html');
  const app = read('app.mjs');
  assert.match(page, /<title>NEXUS · 项目监控中心[^<]*<\/title>/);
  assert.match(page, /Content-Security-Policy/i);
  assert.match(page, /connect-src\s+'none'\s*(?:;|")/i);
  assert.match(page, /script-src\s+'self'\s*(?:;|")/i);
  assert.match(page + app, /模拟数据/);
  assert.match(page + app, /href="\.\.\/#development"/);
  const assets = [...page.matchAll(/<(?:script|link)\b[^>]*?\s(?:src|href)="([^"]+)"/gi)].map(([, path]) => path);
  assert.deepEqual(assets.sort(), ['./app.mjs', './styles.css']);
  assert.deepEqual([...app.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)].map(match => match[1]).sort(),
    ['./engine.mjs', './role-config.mjs', './seed-data.mjs']);
  assert.match(app, /src="\.\.\/assets\/project-management-ai-architecture\.png"/);
  assert.match(app, /href="\.\.\/assets\/project-management-ai-architecture\.png"/);
  assert.match(app, /const STORE\s*=\s*['"][^'"]*public[^'"]*['"]/i);
  assert.match(app, /new BroadcastChannel\(['"][^'"]*public[^'"]*['"]\)/i);
  assert.doesNotMatch(app, /nexus-role-monitoring-v1|nexus-shared-facts['"]/);
  for (const match of app.matchAll(/localStorage\.(getItem|setItem|removeItem|clear)\(([^,)]*)/g))
    assert.equal(match[2].trim(), 'STORE', 'only the namespaced simulation key may be used');
  for (const file of files) {
    const source = read(file);
    assert.doesNotMatch(source, /https?:\/\/|\/private\/|\/Users\/|localhost|127\.0\.0\.1|project-portal-admin|ai-pmos-design|project-management-architecture-source|\.devcontainer|portal-preview|\/api\/|系统说明\.md|CONTRACT\.md|admin\.mjs|server\.mjs/i, file);
    assert.doesNotMatch(source, /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|sessionStorage|indexedDB)\b|document\.cookie/, file);
  }
});

test('all seven original role workspaces share the public model and original navigation tools', async () => {
  const {ROLES, METRIC_DEFINITIONS} = await load('role-config.mjs');
  assert.deepEqual(ROLES.map(({id, title}) => [id, title]), [
    ['executive', '经营驾驶舱'], ['director', '组合治理台'], ['pmo', '交付监控台'],
    ['manager', '项目作战室'], ['resource', '资源指挥台'], ['contributor', '我的工作台'], ['partner', '协同交付台'],
  ]);
  for (const metric of ['progress', 'actualCost', 'acceptanceRate', 'realizedBenefit', 'resourceUtilization'])
    assert.ok(METRIC_DEFINITIONS.some(item => item.id === metric && item.source && item.formula), metric);
  const app = read('app.mjs');
  for (const id of ['project-filter', 'team-filter', 'person-filter', 'vendor-filter', 'task-update-form'])
    assert.ok(app.includes(id), id);
  for (const fragment of ['simulateNext(', 'applyEvent(', 'traceTask(', 'submit-deliverable', 'resolve-risk',
    'exportReport(', 'confirm-reset', 'data-role=', 'data-page=', 'data-entity='])
    assert.ok(app.includes(fragment), fragment);
});

test('the linked synthetic portfolio supplies drill-downs and correctly scoped partner views', async () => {
  const {createSeedState} = await load('seed-data.mjs');
  const {derive, traceTask} = await load('engine.mjs');
  const state = createSeedState();
  const ids = Object.fromEntries(['goals', 'projects', 'tasks', 'deliverables', 'risks', 'people', 'teams', 'vendors', 'events'].map(key => {
    const set = new Set(state[key].map(row => row.id));
    assert.ok(set.size > 0 && !set.has(undefined) && !set.has(''), key);
    assert.equal(set.size, state[key].length, key);
    return [key, set];
  }));
  assert.deepEqual(state.projects.map(row => row.name), ['纸舟展台', '星图导览', '回声工坊', '风铃剧场', '墨泉字集', '拾光夜集'],
    'only the reviewed fictional public projects should be bundled');
  assert.ok(state.teams.length >= 2);
  for (const project of state.projects) {
    assert.ok(ids.goals.has(project.goalId) && ids.teams.has(project.teamId));
    assert.ok(state.goals.find(row => row.id === project.goalId).projectIds.includes(project.id));
    assert.ok(project.vendorIds.every(id => ids.vendors.has(id)));
  }
  for (const task of state.tasks) {
    assert.ok(ids.projects.has(task.projectId) && ids.teams.has(task.teamId));
    assert.equal(state.people.find(row => row.id === task.assigneeId)?.teamId, task.teamId);
    assert.ok(task.dependencies.every(id => ids.tasks.has(id)));
    if (task.external || task.vendorId) assert.ok(ids.vendors.has(task.vendorId));
  }
  for (const d of state.deliverables) {
    assert.ok(ids.projects.has(d.projectId) && ids.people.has(d.ownerId) && d.taskIds.length);
    for (const id of d.taskIds) {
      const t = state.tasks.find(row => row.id === id);
      assert.equal(t?.projectId, d.projectId);
      if (['accepted', 'submitted'].includes(d.status)) assert.ok(t.progress === 100 && !t.blocked);
    }
  }
  for (const risk of state.risks) {
    assert.ok(ids.projects.has(risk.projectId) && ids.people.has(risk.ownerId));
    if (risk.taskId) assert.equal(state.tasks.find(t => t.id === risk.taskId)?.projectId, risk.projectId);
  }
  for (const event of state.events) {
    if (event.taskId) assert.ok(ids.tasks.has(event.taskId));
    if (event.projectId) assert.ok(ids.projects.has(event.projectId));
    if (event.deliverableId) assert.ok(ids.deliverables.has(event.deliverableId));
  }
  const task = state.tasks[0], trace = traceTask(state, task.id);
  assert.deepEqual([trace.project.id, trace.goal.id, trace.team.id, trace.person.id],
    [task.projectId, trace.project.goalId, task.teamId, task.assigneeId]);
  assert.equal(derive(state).metrics.totalTasks, state.tasks.length);
  for (const {id: vendorId} of state.vendors) {
    const scope = derive(state, {vendorId});
    assert.ok(scope.tasks.length && scope.tasks.every(t => t.external && t.vendorId === vendorId));
    assert.ok(scope.deliverables.every(d => d.external && d.vendorId === vendorId));
    assert.equal(scope.risks.length, 0);
    assert.equal(scope.metrics.actualCost, undefined);
  }
});

test('simulation updates shared facts but cannot approve a delivery or recognize its benefit', async () => {
  const {createSeedState} = await load('seed-data.mjs');
  const {applyEvent, simulateNext, derive} = await load('engine.mjs');
  const start = createSeedState(), baseline = derive(start).metrics;
  let state = start;
  assert.ok(state.deliverables.some(d => d.status === 'draft'));
  assert.throws(() => applyEvent(state, {type:'deliverable.accept',
    deliverableId:state.deliverables.find(d => d.status === 'draft').id}));
  for (let i = 0; i < 12; i++) {
    const update = simulateNext(state);
    assert.ok(['task.block', 'task.progress', 'deliverable.submit', 'sync.heartbeat'].includes(update.event.type));
    assert.deepEqual(update.state.events[0], update.event);
    assert.equal(update.state.version, state.version + 1);
    state = update.state;
  }
  const m = derive(state).metrics;
  assert.notDeepEqual(state.tasks, start.tasks, 'simulation must change real task facts');
  assert.equal(m.acceptedDeliverables, baseline.acceptedDeliverables);
  assert.equal(m.realizedBenefit, baseline.realizedBenefit);
  const submitted = state.deliverables.find(row => row.status === 'submitted');
  assert.ok(submitted, 'a visitor can try an explicit manual acceptance');
  const accepted = applyEvent(state, {type:'deliverable.accept', deliverableId:submitted.id});
  assert.equal(derive(accepted).metrics.acceptedDeliverables, m.acceptedDeliverables + 1);
  assert.equal(derive(accepted).metrics.realizedBenefit, m.realizedBenefit);
  assert.deepEqual(createSeedState(), start, 'new visitors start with a clean snapshot');
});
