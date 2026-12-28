import {createSeedState} from './seed-data.mjs';
import {derive, applyEvent, simulateNext, traceTask} from './engine.mjs';
import {ROLES, METRIC_DEFINITIONS} from './role-config.mjs';

const $ = selector => document.querySelector(selector);
const root = $('#app');
const overlay = $('#overlay-root');
const STORE = 'nexus-public-role-monitoring-v1';
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = (value, decimals = 0) => Number(value || 0).toLocaleString('zh-CN', {maximumFractionDigits:decimals});
const percent = value => `${num(value, 1)}%`;
const clamp = value => Math.max(0, Math.min(100, Number(value || 0)));
const parseDate = value => new Date(value && !String(value).includes('T') ? `${value}T00:00:00+08:00` : value);
const date = value => value ? parseDate(value).toLocaleDateString('zh-CN', {timeZone:'Asia/Shanghai', month:'2-digit', day:'2-digit'}).replace('/', '.') : '未排期';
const fullDate = value => value ? parseDate(value).toLocaleDateString('zh-CN', {timeZone:'Asia/Shanghai', year:'numeric', month:'2-digit', day:'2-digit'}).replaceAll('/', '.') : '未排期';
const clock = value => parseDate(value).toLocaleTimeString('zh-CN', {timeZone:'Asia/Shanghai', hour12:false});
const moneyParts = value => Number(value || 0) >= 1e8 ? [num(value / 1e8, 2), '亿元'] : [num(value / 1e4, 1), '万元'];
const money = value => moneyParts(value).join(' ');
const healthLabel = {healthy:'正常推进', warning:'需要关注', critical:'优先干预'};
const statusLabel = {draft:'待提交', submitted:'待验收', accepted:'已验收', rejected:'待修改'};
const severityLabel = {high:'高风险', medium:'中风险', low:'低风险'};
const colors = ['#24795f','#548e9d','#cf9a43','#8a78a6','#9b6c58','#638266'];
let state;
try {
  const saved = JSON.parse(localStorage.getItem(STORE) || 'null');
  state = saved?.schema === 1 && Array.isArray(saved.data?.tasks) ? saved.data : createSeedState();
} catch { state = createSeedState(); }
const ui = {role:'executive', page:'dashboard', projectId:'all', teamId:'all', personId:'', vendorId:state.vendors[0]?.id || '', streaming:false, drawer:null, search:'', lastUpdate:Date.now(), flash:false};
ui.personId = [...state.people].sort((a,b) => state.tasks.filter(t => t.assigneeId === b.id).length - state.tasks.filter(t => t.assigneeId === a.id).length)[0]?.id || '';
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('nexus-public-shared-facts') : null;

const paths = {
  compass:'<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5Z"/>',
  layers:'<path d="m12 3 10 5-10 5L2 8Z"/><path d="m2 12 10 5 10-5M2 16l10 5 10-5"/>',
  activity:'<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  briefcase:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 12a21 21 0 0 0 18 0M12 12v4"/>',
  users:'<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M17 5a3 3 0 0 1 0 6M18 15a5 5 0 0 1 3 4v2"/>',
  'check-square':'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m7 12 3 3 7-7"/>',
  handshake:'<path d="m2 9 4-5 5 2 3-1 8 5-4 9-4 2-8-5Z"/><path d="m11 6-4 6 3 2 5-5 5 4M10 17l3 3M13 14l4 4"/>',
  arrow:'<path d="M5 12h14m-5-5 5 5-5 5"/>',
  down:'<path d="m7 10 5 5 5-5"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  bell:'<path d="M18 8a6 6 0 0 0-12 0c0 8-3 8-3 9h18c0-1-3-1-3-9M10 21h4"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  pulse:'<path d="M3 12h3l3-7 6 14 3-7h3"/>',
  book:'<path d="M12 5c-4-3-7-2-10-1v16c4-2 7-2 10 0 3-2 6-2 10 0V4c-3-1-6-2-10 1Zm0 0v15"/>',
  link:'<path d="m9 15 6-6M7 17l-1 1a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m4 8a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-1 1" transform="translate(1 0) scale(.9)"/>',
  target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  wallet:'<path d="M20 7H4V4h15v3M4 7a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h17V7Zm17 4h-6v6h6M16 14h1"/>',
  flag:'<path d="M5 22V3m0 1c5-4 9 4 14 0v10c-5 4-9-4-14 0"/>',
  check:'<path d="m5 12 4 4L20 5"/>',
  alert:'<path d="m12 3 10 18H2Z"/><path d="M12 9v5m0 3v1"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  reset:'<path d="M3 11a9 9 0 1 1 1 6M3 4v7h7"/>',
  play:'<path d="m8 4 12 8-12 8Z"/>',
  pause:'<path d="M8 4v16M16 4v16"/>',
  more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  tree:'<rect x="8" y="2" width="8" height="5" rx="1"/><rect x="1" y="17" width="8" height="5" rx="1"/><rect x="15" y="17" width="8" height="5" rx="1"/><path d="M12 7v5H5v5m7-5h7v5"/>',
  shield:'<path d="m12 2 9 4v6c0 6-9 10-9 10S3 18 3 12V6Z"/><path d="m8 12 3 3 5-6"/>',
  globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M5 6h14M5 18h14"/>',
};
function icon(name, cls = '') { return `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.layers}</svg>`; }
function empty(text = '当前筛选范围内暂无记录') { return `<div class="empty">${icon('check-square')}<span>${esc(text)}</span></div>`; }
function badge(text, variant = 'neutral') { return `<span class="badge ${variant}"><i></i>${esc(text)}</span>`; }
function health(p) { return badge(healthLabel[p.health] || p.health, p.health); }
function role() { return ROLES.find(r => r.id === ui.role) || ROLES[0]; }
function projectById(id) { return state.projects.find(p => p.id === id); }
function personName(id) { return state.people.find(p => p.id === id)?.name || '未分配'; }
function scoped() {
  const f = {};
  if (ui.projectId !== 'all') f.projectId = ui.projectId;
  if (ui.role === 'resource' && ui.teamId !== 'all') f.teamId = ui.teamId;
  if (ui.role === 'contributor') f.personId = ui.personId;
  if (ui.role === 'partner') f.vendorId = ui.vendorId;
  const v = derive(state, f);
  if (ui.role === 'partner') {
    v.tasks = v.tasks.filter(t => t.external && t.vendorId === ui.vendorId);
    v.deliverables = v.deliverables.filter(d => d.external && d.vendorId === ui.vendorId);
    const ids = new Set([...v.tasks, ...v.deliverables].map(x => x.projectId));
    v.projects = v.projects.filter(p => ids.has(p.id));
    v.risks = [];
    v.events = v.events.filter(e => (e.taskId && v.tasks.some(t => t.id === e.taskId)) || (e.deliverableId && v.deliverables.some(d => d.id === e.deliverableId)));
  }
  return v;
}
function isOverdue(t) { return t.progress < 100 && parseDate(String(t.due).includes('T') ? t.due : `${t.due}T23:59:59+08:00`) < parseDate(state.now); }
function rateValue(value) { return value == null ? '—' : num(value,1); }
function canWrite(type,id) {
  if (type.startsWith('task.')) {
    const t=state.tasks.find(x=>x.id===id);
    if(!t||parseDate(t.start)>parseDate(state.now))return false;
    if(ui.role==='partner')return t.external&&t.vendorId===ui.vendorId;
    if(ui.role==='contributor')return t.assigneeId===ui.personId;
    return ['manager','pmo'].includes(ui.role);
  }
  if(type==='deliverable.submit') {
    const d=state.deliverables.find(x=>x.id===id);
    if(!d)return false;
    if(ui.role==='partner')return d.external&&d.vendorId===ui.vendorId;
    if(ui.role==='contributor')return d.ownerId===ui.personId;
    return ['manager','pmo'].includes(ui.role);
  }
  if(type==='deliverable.accept'||type==='risk.resolve')return ['manager','pmo','director','executive'].includes(ui.role);
  if(type==='benefit.realize')return ['executive','director'].includes(ui.role);
  return false;
}
function progressBar(value, planned, cls = '') {
  return `<span class="progress ${cls}" aria-label="完成 ${percent(value)}${planned == null ? '' : `，计划 ${percent(planned)}`}"><span style="width:${clamp(value)}%"></span>${planned == null ? '' : `<i style="left:${clamp(planned)}%" title="计划 ${percent(planned)}"></i>`}</span>`;
}
function kpi(label, value, unit, foot, name, tone = 'green', metric = '') {
  return `<button class="kpi-card ${tone}" data-metric="${esc(metric || label)}"><div class="kpi-top"><span>${esc(label)}</span><span class="kpi-icon">${icon(name)}</span></div><div class="kpi-value">${esc(value)}<small>${esc(unit || '')}</small></div><div class="kpi-foot">${esc(foot)}</div></button>`;
}
function moneyKpi(label, value, foot, name, tone, metric) { const [v,u] = moneyParts(value); return kpi(label,v,u,foot,name,tone,metric); }
function panel(title, subtitle, content, {className = '', action = ''} = {}) {
  return `<section class="panel ${className}"><div class="panel-head"><div><h2>${esc(title)}</h2>${subtitle ? `<p>${esc(subtitle)}</p>` : ''}</div>${action}</div>${content}</section>`;
}
function smallLink(text, action, attrs = '') { return `<button class="text-link" data-action="${action}" ${attrs}>${esc(text)}${icon('arrow')}</button>`; }
function sectionLead(label, text) { return `<div class="section-lead"><span>${esc(label)}</span><p>${esc(text)}</p></div>`; }

function render() {
  const v = scoped(), r = role();
  const pageTitles = {lineage:'数据联动地图', dictionary:'统一指标口径', guide:'系统使用说明', architecture:'总体架构'};
  const title = pageTitles[ui.page] || r.title;
  const allowedProjects = ui.role === 'partner' ? state.projects.filter(p => state.tasks.some(t => t.projectId === p.id && t.external && t.vendorId === ui.vendorId) || state.deliverables.some(d => d.projectId === p.id && d.external && d.vendorId === ui.vendorId)) : state.projects;
  root.innerHTML = `
    <aside class="sidebar">
      <a class="brand" href="#" data-action="home"><span class="brand-symbol">${icon('layers')}</span><span>NEXUS<small>项目监控中心</small></span></a>
      <div class="workspace-switch"><span class="workspace-avatar">P</span><span>项目管理工作空间<small>统一事实 · 七类角色</small></span>${icon('down')}</div>
      <div class="nav-caption">角色工作台 <span>07</span></div>
      <nav class="role-nav" aria-label="角色视角">${ROLES.map((item,i) => `<button class="nav-item ${ui.role === item.id && ui.page === 'dashboard' ? 'active' : ''}" data-role="${item.id}" aria-label="${esc(item.name)}" title="${esc(item.name)}">${icon(item.icon)}<span>${esc(item.shortName)}</span><small>${String(i+1).padStart(2,'0')}</small></button>`).join('')}</nav>
      <div class="nav-caption lower">体系与规则</div>
      <nav class="secondary-nav" aria-label="系统说明"><button data-page="lineage" class="nav-item ${ui.page === 'lineage' ? 'active' : ''}">${icon('tree')}<span>数据联动地图</span></button><button data-page="dictionary" class="nav-item ${ui.page === 'dictionary' ? 'active' : ''}">${icon('book')}<span>统一指标口径</span></button><button data-page="guide" class="nav-item ${ui.page === 'guide' ? 'active' : ''}">${icon('compass')}<span>使用说明</span></button></nav>
      <div class="sidebar-bottom"><div class="sync-card"><span class="live-dot"></span><span>共享数据已同步<small>事实版本 v${esc(state.version)} · 本地演示</small></span>${icon('link')}</div><div class="sidebar-user"><span class="avatar">${esc(r.name?.slice(0,1) || '管')}</span><span>${esc(r.shortName)}<small>模拟角色视角</small></span><button class="icon-button" data-action="reset" title="重置模拟数据" aria-label="重置模拟数据">${icon('reset')}</button></div></div>
    </aside>
    <div class="main-wrap">
      <header class="topbar"><div class="breadcrumb"><a class="portal-back" href="../#development">项目展示页</a> <span>/</span> 监控中心 <span>/</span> <b>${esc(title)}</b></div><div class="topbar-right"><span class="demo-tag">${icon('shield')}模拟数据</span><button class="icon-button notification" data-action="events" title="查看事件中心" aria-label="查看事件中心">${icon('bell')}<i></i></button><span class="top-avatar">${esc(r.shortName?.slice(0,1))}</span></div></header>
      <main>
        <div class="page-heading"><div><div class="eyebrow">${esc(r.english || 'CONNECTED PROJECT INTELLIGENCE')}<span> / </span> ${ui.page === 'dashboard' ? 'ROLE WORKSPACE' : 'SHARED FOUNDATION'}</div><h1>${esc(title)}<span class="heading-mark">${ui.page === 'dashboard' ? '角色视角' : '统一事实'}</span></h1><p>${esc(ui.page === 'dashboard' ? r.subtitle : '指标有口径，事实有来源，管理动作有回路。')}</p></div><div class="heading-actions"><button class="button secondary" data-action="export">${icon('download')}导出简报</button><button class="button primary" data-action="simulate">${icon('pulse')}演示一次联动</button></div></div>
        <div class="scope-bar"><div class="filters"><label><span>项目范围</span><select id="project-filter" aria-label="项目范围"><option value="all">全部${ui.role === 'partner' ? '共享' : ''}项目</option>${allowedProjects.map(p => `<option value="${esc(p.id)}" ${ui.projectId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>${ui.role === 'resource' ? `<label><span>职能团队</span><select id="team-filter" aria-label="职能团队"><option value="all">全部团队</option>${state.teams.map(t => `<option value="${esc(t.id)}" ${t.id === ui.teamId ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>` : ''}${ui.role === 'contributor' ? `<label><span>模拟成员</span><select id="person-filter" aria-label="模拟成员">${state.people.map(p => `<option value="${esc(p.id)}" ${p.id === ui.personId ? 'selected' : ''}>${esc(p.name)} · ${esc(p.title)}</option>`).join('')}</select></label>` : ''}${ui.role === 'partner' ? `<label><span>协同组织</span><select id="vendor-filter" aria-label="协同组织">${state.vendors.map(p => `<option value="${esc(p.id)}" ${p.id === ui.vendorId ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>` : ''}<button class="search-trigger" data-action="search">${icon('search')}搜索项目、任务、交付物<span>⌕</span></button></div><button class="live-control ${ui.streaming ? 'running' : ''}" data-action="stream" title="每20秒生成一个模拟事件"><i class="live-dot"></i><span>${ui.streaming ? '实时演示中' : '实时演示已暂停'}</span>${icon(ui.streaming ? 'pause' : 'play')}</button></div>
        <div class="context-strip"><div>${icon('link')}<span>${ui.role === 'partner' ? '当前为外部协同模拟视角，仅展示选定组织的共享任务与交付物。' : '七类角色 · 同一套项目事实 · 同一次更新同步生效'}</span></div><span class="snapshot">快照 ${fullDate(state.now)} ${clock(state.now)} <i></i> v${esc(state.version)}</span></div>
        ${ui.page === 'dashboard' ? dashboard(v) : ui.page === 'lineage' ? lineagePage(v) : ui.page === 'dictionary' ? dictionaryPage() : ui.page === 'architecture' ? architecturePage() : guidePage()}
        <footer><span><b>NEXUS</b> 统一目标 · 统一事实 · 统一指标</span><span><a class="portal-back" href="../#development">返回项目展示页</a> · 公开模拟数据 ${smallLink('查看说明','guide')}</span></footer>
      </main>
    </div>`;
  if (ui.drawer) renderDrawer();
}

function dashboard(v) {
  return ({executive:executiveView, director:directorView, pmo:pmoView, manager:managerView, resource:resourceView, contributor:contributorView, partner:partnerView}[ui.role] || executiveView)(v);
}

function projectTable(projects, mode = 'overview') {
  if (!projects.length) return empty();
  const sorted=[...projects].sort((a,b)=>({critical:0,warning:1,healthy:2}[a.health]??3)-({critical:0,warning:1,healthy:2}[b.health]??3));
  return `<div class="table-scroll"><table class="project-table"><thead><tr><th>项目 / 负责人</th><th>健康度</th><th class="progress-col">${mode==='governance'?'实际 / 计划进度':'交付进度'}</th><th>${mode==='governance'?'开放风险':'已发生费用'}</th><th>计划完成</th><th></th></tr></thead><tbody>${sorted.map((p,i)=>projectRow(p,i,mode)).join('')}</tbody></table></div>`;
}
function projectRow(p,i,mode) {
  return `<tr data-entity="project" data-id="${esc(p.id)}" tabindex="0" role="button" aria-label="查看${esc(p.name)}">
    <td><div class="project-name"><span class="project-symbol" style="--project-color:${colors[i%colors.length]}">${esc(p.shortName?.slice(0,1)||p.name.slice(0,1))}</span><div><strong>${esc(p.name)}</strong><small>${esc(p.code)} · ${esc(p.manager)}</small></div></div></td>
    <td>${health(p)}</td>
    <td><div class="progress-label"><b>${percent(p.progress)}</b><small>计划 ${percent(p.plannedProgress)}</small></div>${progressBar(p.progress,p.plannedProgress)}</td>
    <td>${mode==='governance'?`<strong class="${p.highRisks?'danger-text':''}">${num(p.openRisks)}</strong><small class="cell-note">${num(p.highRisks)} 项高风险</small>`:`<strong>${money(p.actualCost)}</strong><small class="cell-note">预算 ${money(p.budget)}</small>`}</td>
    <td>${fullDate(p.due)}<small class="cell-note">${esc(p.stage)}</small></td><td>${icon('arrow')}</td>
  </tr>`;
}

function executiveView(v) {
  const m = v.metrics;
  const goalCards = v.goals.map((g,i) => {
    const ps = state.projects.filter(p => p.goalId === g.id);
    const actual = ps.reduce((s,p) => s + p.realizedBenefit,0);
    const target = Number(g.target || 0);
    return `<button class="goal-card" data-entity="goal" data-id="${esc(g.id)}"><div class="goal-top"><span class="goal-num">0${i+1}</span><span>${num(ps.length)} 个关联项目</span>${icon('arrow')}</div><h3>${esc(g.name)}</h3><div class="goal-value">${money(actual)}<small>/ ${money(target)}</small></div>${progressBar(target ? actual/target*100 : 0)}<div class="goal-bottom"><span>已确认收益 / 战略收益目标</span><b>${percent(target ? actual/target*100 : 0)}</b></div></button>`;
  }).join('');
  return `<div class="kpi-grid">${kpi('已到期任务按期完成率',rateValue(m.onTimeRate),m.onTimeRate==null?'':'%',m.onTimeRate==null?'当前范围无已到期任务':`${num(m.projectCount)} 个项目 · ${num(m.criticalProjects)} 个优先干预`,'target','green','onTimeRate')}${moneyKpi('已发生项目费用',m.actualCost,`总预算 ${money(m.totalBudget)} · 使用 ${percent(m.budgetUsage)}`,'wallet','blue','actualCost')}${moneyKpi('已确认业务收益',m.realizedBenefit,`预期总收益 ${money(m.plannedBenefit)}`,'activity','green','realizedBenefit')}${kpi('待干预高风险',num(m.highRisks),'项',`开放风险 ${num(m.openRisks)} 项 · 阻塞任务 ${num(m.blockedTasks)} 项`,'flag','amber','highRisks')}</div>
    <div class="dashboard-grid main-grid">${panel('项目组合全景','先识别偏差，再追到具体交付事项',projectTable(v.projects),{className:'span-8',action:smallLink('治理视角','role','data-target="pmo"')})}${panel('战略目标兑现','目标全量口径 · 项目收益逐级汇总',goalCards || empty(),{className:'span-4'})}</div>
    <div class="dashboard-grid secondary-grid">${panel('关键例外与决策','需要经营层关注的风险与跨团队阻塞',riskList(v.risks.filter(r => r.status === 'open').slice(0,4)),{className:'span-5',action:badge('规则识别','neutral')})}${panel('交付节奏','按计划到期周分组，展示交付物与验收状态',deliveryChart(v.deliverables),{className:'span-4'})}${panel('组合健康度','基于进度偏差、费用、风险与阻塞',healthRing(v),{className:'span-3'})}</div>
    ${sharedFlow(v)}`;
}

function directorView(v) {
  const m = v.metrics, overloaded = v.teams.filter(t => t.utilization > 100);
  return `<div class="kpi-grid">${moneyKpi('组合预算总额',m.totalBudget,`${num(m.projectCount)} 个项目共同支撑战略目标`,'layers','green','totalBudget')}${kpi('已到期任务按期完成率',rateValue(m.onTimeRate),m.onTimeRate==null?'':'%',m.onTimeRate==null?'当前范围无已到期任务':`${num(m.overdueTasks)} 个任务已逾期`,'target','blue','onTimeRate')}${kpi('团队负荷率',num(m.resourceUtilization,1),'%',`${overloaded.length} 个团队超出本周容量`,'users','amber','resourceUtilization')}${kpi('跨项目开放风险',num(m.openRisks),'项',`${num(m.highRisks)} 项高风险需要升级治理`,'shield','green','openRisks')}</div>
    <div class="dashboard-grid main-grid">${panel('项目阶段与治理位置','阶段位置来自项目台账，进度不替代阶段门批准',stageMatrix(v.projects),{className:'span-8'})}${panel('组合投入与价值','预期收益 / 预算，用于组合比较，不代表已实现回报',investmentList(v.projects),{className:'span-4'})}</div>
    <div class="dashboard-grid">${panel('共享资源争用','同一任务需求同时影响资源视角与项目视角',teamLoadList(v.teams),{className:'span-6',action:smallLink('资源视角','role','data-target="resource"')})}${panel('交付依赖与管理动作','从受影响任务追溯上游依赖',dependencyList(v.tasks),{className:'span-6'})}</div>${sharedFlow(v)}`;
}

function pmoView(v) {
  const m=v.metrics, variance=Number(m.progress||0)-Number(m.plannedProgress||0);
  return `<div class="kpi-grid">${kpi('优先干预项目',num(m.criticalProjects),'个',`${num(m.warningProjects)} 个项目需要关注`,'activity','amber','projectHealth')}${kpi('组合进度偏差',`${variance>0?'+':''}${num(variance,1)}`,'pp','实际进度减计划进度，工时加权汇总','target',variance < -10 ? 'amber':'green','variance')}${kpi('逾期未完成任务',num(m.overdueTasks),'项',`共 ${num(m.totalTasks)} 项任务`,'clock','blue','overdueTasks')}${kpi('开放风险',num(m.openRisks),'项',`${num(m.highRisks)} 项高风险待关闭`,'flag','green','openRisks')}</div>
    <div class="dashboard-grid main-grid">${panel('项目健康度监控','同一项目与经营驾驶舱使用完全相同的指标口径',projectTable(v.projects,'governance'),{className:'span-8'})}${panel('数据质量检查','看板可信度先于看板丰富度',qualityChecks(v),{className:'span-4'})}</div>
    <div class="dashboard-grid">${panel('风险与问题台账','更新处置状态后，上层风险指标同步重算',riskList(v.risks.filter(r=>r.status==='open')),{className:'span-6'})}${panel('事实更新记录','每一项管理动作都留下可追踪的事件',eventFeed(v.events.slice(0,5)),{className:'span-6',action:smallLink('全部事件','events')})}</div>${sharedFlow(v)}`;
}

function managerView(v) {
  const m=v.metrics;
  return `<div class="kpi-grid">${kpi('范围内实际进度',num(m.progress,1),'%',`计划 ${percent(m.plannedProgress)} · 按计划工时加权`,'target','green','progress')}${kpi('已验收交付物',num(m.acceptedDeliverables),`/ ${num(m.totalDeliverables)}`,`验收率 ${percent(m.acceptanceRate)}`,'check-square','blue','acceptanceRate')}${kpi('阻塞任务',num(m.blockedTasks),'项',`${num(m.overdueTasks)} 项逾期 · 逐项追溯前置依赖`,'alert','amber','blockedTasks')}${moneyKpi('已发生费用',m.actualCost,`预算使用率 ${percent(m.budgetUsage)}`,'wallet','green','actualCost')}</div>
    <div class="dashboard-grid main-grid">${panel('任务交付计划','选择任务可查看进度、前置依赖、交付物与风险',timeline(v.tasks),{className:'span-8',action:badge(`${num(v.tasks.length)} 项任务`)})}${panel('交付物与验收','完成任务 → 提交交付物 → 明确验收',deliverableList(v.deliverables),{className:'span-4'})}</div>
    <div class="dashboard-grid">${panel('项目风险与阻塞','事实级问题，影响同一项目的健康度',riskList(v.risks.filter(r=>r.status==='open')),{className:'span-6'})}${panel('依赖检查','受阻任务沿同一主键关联到前置任务',dependencyList(v.tasks),{className:'span-6'})}</div>${sharedFlow(v)}`;
}

function resourceView(v) {
  const demand=v.teams.reduce((s,t)=>s+Number(t.demandHours||0),0), capacity=v.teams.reduce((s,t)=>s+Number(t.capacityHours||0),0);
  const laborCost=v.tasks.reduce((s,t)=>s+t.actualHours*(state.teams.find(team=>team.id===t.teamId)?.hourlyRate||0),0);
  return `<div class="kpi-grid">${kpi('本周需求工时',num(demand,1),'人时','从已排期任务的剩余工作量分摊','briefcase','green','resourceUtilization')}${kpi('本周可用容量',num(capacity,1),'人时','团队每周可用容量统一维护','users','blue','resourceCapacity')}${kpi('本周负荷率',num(capacity ? demand/capacity*100 : 0,1),'%',`${v.teams.filter(t=>t.utilization>100).length} 个团队负荷超过 100%`,'activity','amber','resourceUtilization')}${moneyKpi('所选任务人工费用',laborCost,'实际工时 × 团队费率，不含非人工成本','wallet','green','laborCost')}</div>
    <div class="dashboard-grid main-grid">${panel('未来六周 · 团队容量与需求','每格 = 当周需求工时 / 当周容量，支持项目与职能筛选',resourceHeatmap(v.teams),{className:'span-8',action:`<div class="heat-legend"><i></i>≤80%<i></i>80–100%<i></i>>100%</div>`})}${panel('本周资源负荷','超负荷优先由职能负责人协调',teamLoadList(v.teams),{className:'span-4'})}</div>
    <div class="dashboard-grid">${panel('成员工作分布','显示当前范围剩余工作量，不将其冒充当周需求',peopleWork(v),{className:'span-8'})}${panel('阻塞中的交付任务','解除阻塞后，所有角色同步更新',taskMiniList(v.tasks.filter(t=>t.blocked).slice(0,4)),{className:'span-4'})}</div>${sharedFlow(v)}`;
}

function contributorView(v) {
  const ts=v.tasks, pending=ts.filter(t=>t.progress<100), done=ts.filter(t=>t.progress>=100).length;
  const columns=[['待开始',pending.filter(t=>!t.blocked&&t.progress===0),'neutral'],['进行中',pending.filter(t=>!t.blocked&&t.progress>0),'healthy'],['等待解除阻塞',pending.filter(t=>t.blocked),'critical']];
  return `<div class="kpi-grid">${kpi('我的未完成任务',num(pending.length),'项',`${personName(ui.personId)} · 当前项目筛选范围`,'check-square','green','totalTasks')}${kpi('逾期待办',num(pending.filter(isOverdue).length),'项','优先检查计划到期日与前置依赖','clock','amber','overdueTasks')}${kpi('我的阻塞',num(pending.filter(t=>t.blocked).length),'项','可提交状态更新，让项目经理及时看到','flag','blue','blockedTasks')}${kpi('已完成任务',num(done),`/ ${num(ts.length)}`,'任务完成不等同于交付物验收','target','green','completedTasks')}</div>
    ${sectionLead('我的执行看板','更新一项任务，项目进度、资源需求和上层健康度会一起重新计算。')}
    <div class="kanban">${columns.map(([label,items,tone])=>`<section class="kanban-column"><div class="kanban-head">${badge(label,tone)}<span>${items.length}</span></div>${items.map(t=>taskCard(t)).join('') || empty('当前列没有任务')}</section>`).join('')}</div>
    <div class="dashboard-grid">${panel('我的交付物','源自同一任务与交付物关系',deliverableList(v.deliverables),{className:'span-6'})}${panel('我的已完成任务','完成记录仍可追溯到所属项目',taskMiniList(ts.filter(t=>t.progress>=100)),{className:'span-6'})}</div>${sharedFlow(v)}`;
}

function partnerView(v) {
  const ds=v.deliverables, accepted=ds.filter(d=>d.status==='accepted').length, submitted=ds.filter(d=>d.status==='submitted').length;
  return `<div class="external-notice">${icon('shield')}<div><strong>外部协同 · 约定共享范围</strong><span>此页面演示共享任务、提交与验收。真实系统应由服务端验证组织身份和数据权限。</span></div></div><div class="kpi-grid">${kpi('共享交付任务',num(v.tasks.length),'项',`${v.projects.length} 个关联项目`,'briefcase','green','totalTasks')}${kpi('待提交交付物',num(ds.filter(d=>d.status==='draft'||d.status==='rejected').length),'项','前置任务完成且未阻塞后才能提交','download','blue','totalDeliverables')}${kpi('等待客户验收',num(submitted),'项','交付方提交，内部验收方确认','clock','amber','acceptanceRate')}${kpi('已验收比例',num(ds.length?accepted/ds.length*100:0,1),'%',`${accepted} / ${ds.length} 个共享交付物`,'check-square','green','acceptanceRate')}</div>
    <div class="dashboard-grid main-grid">${panel('共享交付清单','明确责任、到期日与验收状态',deliverableList(ds),{className:'span-7'})}${panel('对外任务进展','仅展示选定协同组织的约定任务',taskMiniList(v.tasks),{className:'span-5'})}</div>
    ${panel('协同闭环','双方围绕同一个交付物编号协作，不重复维护两套状态',`<div class="collaboration-flow">${[['01','共同约定','项目 / 交付物 / 截止日'],['02','协作执行','共享任务进度与阻塞'],['03','提交交付','校验相关任务完成情况'],['04','内部验收','项目经理确认验收结果']].map(([n,t,s])=>`<div><span>${n}</span><h3>${t}</h3><p>${s}</p></div>`).join('')}</div>`)}${sharedFlow(v)}`;
}

function riskList(risks) {
  return risks.length ? `<div class="list">${[...risks].sort((a,b)=>({high:0,medium:1,low:2}[a.severity]??3)-({high:0,medium:1,low:2}[b.severity]??3)).slice(0,6).map(r=>`<button class="list-row" data-entity="risk" data-id="${esc(r.id)}"><span class="risk-icon ${r.severity}">${icon('flag')}</span><div class="list-main"><strong>${esc(r.title)}</strong><small>${esc(projectById(r.projectId)?.name)} · ${esc(personName(r.ownerId))}</small></div><div class="list-end">${badge(severityLabel[r.severity],r.severity==='high'?'critical':'warning')}<small>影响 ${num(r.impactDays)} 天</small></div></button>`).join('')}</div>` : empty('没有待处理的风险');
}
function goalProjects(v) { return v.projects.filter(p=>state.goals.some(g=>g.id===p.goalId)); }
function healthRing(v) {
  const m=v.metrics,total=Math.max(1,m.projectCount),normal=m.healthyProjects/total*100,warn=m.warningProjects/total*100;
  return `<div class="ring-wrap"><div class="ring" style="background:conic-gradient(#2c8969 0 ${normal}%,#d8a34c ${normal}% ${normal+warn}%,#cf7061 ${normal+warn}% 100%)"><div><strong>${num(m.projectCount)}</strong><span>项目总数</span></div></div></div><div class="ring-legend">${[['healthy','正常推进',m.healthyProjects],['warning','需要关注',m.warningProjects],['critical','优先干预',m.criticalProjects]].map(([c,l,n])=>`<div><span class="legend-dot ${c}"></span><span>${l}</span><b>${num(n)}</b></div>`).join('')}</div>`;
}
function deliveryChart(deliverables) {
  const chinaDay=new Date(parseDate(state.now).getTime()+8*3600000).toISOString().slice(0,10);
  const start=parseDate(chinaDay).getTime()-14*86400000;
  const buckets=Array.from({length:6},(_,i)=>{const a=new Date(start+i*7*86400000),b=new Date(start+(i+1)*7*86400000);const ds=deliverables.filter(d=>parseDate(d.due)>=a&&parseDate(d.due)<b);return{label:date(a.toISOString()),total:ds.length,accepted:ds.filter(d=>d.status==='accepted').length};});
  const max=Math.max(1,...buckets.map(b=>b.total));
  return `<div class="chart-summary"><strong>${num(deliverables.filter(d=>d.status==='accepted').length)}<span>/ ${num(deliverables.length)}</span></strong><span>交付物已验收</span></div><div class="delivery-chart">${buckets.map(b=>`<div class="chart-column" title="${b.label}当周：${b.total}项到期，${b.accepted}项已验收"><div class="bar-space"><span class="chart-bar planned" style="height:${b.total?Math.max(6,b.total/max*100):2}%"><i>${b.total}</i></span><span class="chart-bar accepted" style="height:${b.accepted?Math.max(6,b.accepted/max*100):2}%"></span></div><small>${b.label}</small></div>`).join('')}</div><div class="chart-legend"><span><i></i>计划到期</span><span><i></i>其中已验收</span></div>`;
}
function stageIndex(p) {
  const text=p.stage||'';
  if (/收益|复盘/.test(text)) return 5;
  if (/验收|发布|量产/.test(text)) return 4;
  if (/验证|测试/.test(text)) return 3;
  if (/执行|开发|实施|设计/.test(text)) return 2;
  if (/规划|计划|架构/.test(text)) return 1;
  return 0;
}
function stageMatrix(projects) {
  return projects.length ? `<div class="table-scroll"><table class="stage-table"><thead><tr><th>项目</th>${['立项','规划','执行','验证','验收','收益'].map(s=>`<th>${s}</th>`).join('')}</tr></thead><tbody>${projects.map(p=>`<tr><td><button class="link-name" data-entity="project" data-id="${esc(p.id)}">${esc(p.name)}</button><small class="cell-note">${esc(p.stage)}</small></td>${Array.from({length:6},(_,i)=>`<td><span class="stage-dot ${i<stageIndex(p)?'past':i===stageIndex(p)?'current':''}" title="${i===stageIndex(p)?'当前阶段':i<stageIndex(p)?'已历经阶段（非评审结论）':'尚未进入'}">${i===stageIndex(p)?'<i></i>':i<stageIndex(p)?'·':''}</span></td>`).join('')}</tr>`).join('')}</tbody></table></div>` : empty();
}
function investmentList(projects) {
  const sorted=[...projects].sort((a,b)=>(b.plannedBenefit/Math.max(1,b.budget))-(a.plannedBenefit/Math.max(1,a.budget)));
  return `<div class="investment-list">${sorted.map((p,i)=>`<button data-entity="project" data-id="${esc(p.id)}"><span class="ranking">${String(i+1).padStart(2,'0')}</span><div><strong>${esc(p.name)}</strong>${progressBar(p.budget ? p.plannedBenefit/p.budget/5*100 : 0)}<small>预算 ${money(p.budget)}</small></div><b>${num(p.budget?p.plannedBenefit/p.budget:0,1)}<small>倍</small></b></button>`).join('')}</div>`;
}
function teamLoadList(teams) {
  return teams.length ? `<div class="team-loads">${[...teams].sort((a,b)=>b.utilization-a.utilization).map(t=>`<button class="team-load" data-entity="team" data-id="${esc(t.id)}"><div><strong>${esc(t.name)}</strong><b class="${t.utilization>100?'danger-text':''}">${percent(t.utilization)}</b></div>${progressBar(t.utilization,null,t.utilization>100?'over':'')}<small>需求 ${num(t.demandHours,1)}h / 容量 ${num(t.capacityHours,1)}h</small></button>`).join('')}</div>` : empty();
}
function qualityChecks(v) {
  const taskIds=new Set(state.tasks.map(t=>t.id)),personIds=new Set(state.people.map(p=>p.id));
  const checks=[['任务日期完整',v.tasks.filter(t=>!t.start||!t.due||parseDate(t.start)>parseDate(t.due)).length],['责任人关联有效',v.tasks.filter(t=>!personIds.has(t.assigneeId)).length],['前置依赖引用有效',v.tasks.filter(t=>(t.dependencies||[]).some(id=>!taskIds.has(id))).length],['验收完成条件有效',v.deliverables.filter(d=>d.status==='accepted'&&d.taskIds.some(id=>state.tasks.find(t=>t.id===id)?.progress<100)).length]];
  return `<div class="quality-summary"><span class="quality-seal">${icon(checks.every(c=>!c[1])?'shield':'alert')}</span><div><strong>${checks.every(c=>!c[1])?'数据引用一致':'发现待修复记录'}</strong><span>当前快照 · ${num(v.tasks.length)} 项任务</span></div></div><div class="quality-checks">${checks.map(([l,n])=>`<div><span>${l}</span><b class="${n?'danger-text':'success-text'}">${icon(n?'alert':'check')}${n?`${n} 项异常`:'通过'}</b></div>`).join('')}</div><p class="panel-note">真实接入时还需校验来源时间戳、数据延迟与同步失败。</p>`;
}
function eventFeed(events) { return events.length ? `<div class="event-feed">${events.map(e=>`<div class="event"><span class="event-dot"></span><div><strong>${esc(e.title)}</strong><p>${esc(e.detail)}</p><small>${date(e.at)} ${clock(e.at)} · ${esc(e.actor || '共享事实引擎')}</small></div></div>`).join('')}</div>` : empty('暂无当前范围的事件'); }
function taskMiniList(tasks) {
  return tasks.length ? `<div class="list task-mini-list">${tasks.map(t=>`<button class="list-row" data-entity="task" data-id="${esc(t.id)}"><span class="task-check ${t.progress>=100?'done':t.blocked?'blocked':''}">${t.progress>=100?icon('check'):t.blocked?icon('alert'):''}</span><div class="list-main"><strong>${esc(t.name)}</strong><small>${esc(projectById(t.projectId)?.name)} · ${date(t.due)}到期</small></div><b class="${t.blocked?'danger-text':''}">${percent(t.progress)}</b>${icon('arrow')}</button>`).join('')}</div>` : empty('当前没有任务');
}
function taskCard(t) {
  return `<button class="task-card" data-entity="task" data-id="${esc(t.id)}"><div class="task-card-top"><span>${esc(projectById(t.projectId)?.shortName || projectById(t.projectId)?.name)}</span><small>${esc(t.wbs)}</small></div><h3>${esc(t.name)}</h3>${progressBar(t.progress)}<div class="task-card-meta"><span class="${isOverdue(t)?'danger-text':''}">${icon('clock')}${date(t.due)}</span><b>${percent(t.progress)}</b></div>${t.blocked?`<p class="blocker-note">${icon('alert')}${esc(t.blocker || '存在待解除阻塞')}</p>`:''}<div class="task-card-action">查看并更新${icon('arrow')}</div></button>`;
}
function deliverableList(ds) {
  return ds.length ? `<div class="deliverable-list">${ds.slice(0,9).map(d=>`<button class="deliverable-row" data-entity="deliverable" data-id="${esc(d.id)}"><span class="deliverable-symbol ${d.status}">${icon(d.status==='accepted'?'check-square':'briefcase')}</span><div><strong>${esc(d.name)}</strong><small>${esc(d.id)} · ${date(d.due)}到期</small></div><span class="status-pill ${d.status}">${statusLabel[d.status]||esc(d.status)}</span></button>`).join('')}</div>` : empty('当前范围没有交付物');
}
function dependencyList(tasks) {
  const ts=tasks.filter(t=>(t.dependencies||[]).length).sort((a,b)=>Number(b.blocked)-Number(a.blocked)).slice(0,5);
  return ts.length ? `<div class="dependency-list">${ts.map(t=>`<button data-entity="task" data-id="${esc(t.id)}"><div class="dep-top">${badge(t.blocked?'存在阻塞':isOverdue(t)?'已经逾期':'跟踪中',t.blocked?'critical':'neutral')}<b>${esc(t.name)}</b>${icon('arrow')}</div><div class="dep-chain">${t.dependencies.map(id=>{const dep=state.tasks.find(x=>x.id===id);return `<span class="${dep?.progress>=100?'dep-complete':''}">${dep?.progress>=100?icon('check'):icon('clock')}${esc(dep?.name||id)}</span>`;}).join('')}<span>→ 当前任务 ${percent(t.progress)}</span></div></button>`).join('')}</div>` : empty('当前范围没有前置依赖');
}
function timeline(tasks) {
  if (!tasks.length) return empty();
  const visible=[...tasks].sort((a,b)=>parseDate(a.start)-parseDate(b.start)).slice(0,11);
  const min=Math.min(...visible.map(t=>parseDate(t.start).getTime())),max=Math.max(min+86400000,...visible.map(t=>parseDate(t.due).getTime()));
  const span=max-min,now=(parseDate(state.now).getTime()-min)/span*100;
  return `<div class="timeline-scroll"><div class="timeline"><div class="timeline-header"><span>任务 / 责任人</span><div>${Array.from({length:5},(_,i)=>`<span>${date(new Date(min+span*i/4).toISOString())}</span>`).join('')}</div></div>${visible.map(t=>{const left=(parseDate(t.start)-min)/span*100,width=Math.max(2,(parseDate(t.due)-parseDate(t.start))/span*100);return `<button class="timeline-row" data-entity="task" data-id="${esc(t.id)}"><span class="timeline-task"><strong>${esc(t.name)}</strong><small>${esc(personName(t.assigneeId))} · ${esc(t.wbs)}</small></span><span class="timeline-track">${now>=0&&now<=100?`<i class="today-line" style="left:${now}%"></i>`:''}<span class="gantt-bar ${t.blocked?'blocked':t.progress>=100?'complete':''}" style="left:${left}%;width:${width}%"><i style="width:${clamp(t.progress)}%"></i><b>${percent(t.progress)}</b></span></span></button>`;}).join('')}</div></div><div class="timeline-legend"><span><i></i>计划任务区间</span><span><i></i>任务完成部分</span><span><i></i>阻塞任务</span>${tasks.length>11?`<small>展示最早开始的 11 项 / 共 ${tasks.length} 项，搜索可查看全部</small>`:''}</div>`;
}
function resourceHeatmap(teams) {
  if (!teams.length) return empty();
  const labels=teams[0]?.weeklyLoads||[];
  return `<div class="table-scroll"><table class="heatmap"><thead><tr><th>职能团队</th>${labels.map(l=>`<th>${esc(l.label)}</th>`).join('')}</tr></thead><tbody>${teams.map(t=>`<tr><td><button class="link-name" data-entity="team" data-id="${esc(t.id)}">${esc(t.name)}</button><small class="cell-note">${esc(t.lead)}</small></td>${(t.weeklyLoads||[]).map((w,i)=>`<td><button class="heat-cell ${w.utilization>100?'hot':w.utilization>80?'warm':w.utilization>0?'cool':'idle'}" data-entity="team" data-id="${esc(t.id)}" title="${esc(w.label)}：${num(w.demand,1)}h / ${num(w.capacity,1)}h">${percent(w.utilization)}<small>${num(w.demand)} / ${num(w.capacity)}h</small></button></td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function peopleWork(v) {
  const ids=new Set(v.tasks.map(t=>t.assigneeId)),people=state.people.filter(p=>ids.has(p.id));
  return people.length ? `<div class="people-grid">${people.map((p,i)=>{const ts=v.tasks.filter(t=>t.assigneeId===p.id),remaining=ts.reduce((s,t)=>s+Number(t.plannedHours)*(1-clamp(t.progress)/100),0);return `<button class="person-card" data-action="person" data-target="${esc(p.id)}"><span class="person-avatar" style="--project-color:${colors[i%colors.length]}">${esc(p.name.slice(-2))}</span><div><h3>${esc(p.name)}</h3><small>${esc(p.title)}</small><p>${ts.filter(t=>t.progress<100).length} 项待办 · <b>${num(remaining,1)}h</b> 剩余</p></div>${icon('arrow')}</button>`;}).join('')}</div>` : empty();
}
function sharedFlow(v) {
  const external=ui.role==='partner';
  const nodes=external ? [['共享项目',v.projects.length],['共享任务',v.tasks.length],['交付物',v.deliverables.length],['已验收',v.deliverables.filter(d=>d.status==='accepted').length]] : [['战略目标',v.goals.length],['关联项目',v.projects.length],['执行任务',v.tasks.length],['交付物',v.deliverables.length],['已验收',v.deliverables.filter(d=>d.status==='accepted').length]];
  return `<button class="shared-flow" data-page="lineage"><div>${icon('link')}<span>同一份事实，贯穿每个视角<small>点击查看关联与指标口径</small></span></div><div class="shared-flow-nodes">${nodes.map(([l,n],i)=>`<span><b>${num(n)}</b>${l}</span>${i<nodes.length-1?icon('arrow'):''}`).join('')}</div><span class="flow-go">${icon('arrow')}</span></button>`;
}

function lineagePage(v) {
  const external=ui.role==='partner';
  const nodes=external ? [['项目','project_id','约定共享项目'],['任务','task_id','进度与阻塞'],['交付物','deliverable_id','提交记录'],['验收','acceptance','内部确认']] : [['战略目标','goal_id','价值目标与方向'],['项目组合','project_id','预算、阶段与责任'],['执行任务','task_id','工时、进度与依赖'],['交付物','deliverable_id','提交与质量证据'],['验收与收益','acceptance / benefit','独立验收与财务确认']];
  const example=v.tasks.find(t=>t.blocked) || v.tasks.find(t=>t.progress<100) || v.tasks[0];
  return `<section class="lineage-intro"><span class="section-label">ONE SOURCE OF TRUTH</span><h2>各有视角，事实相连。</h2><p>每个看板都读取同一份事实记录。角色决定看什么、做什么；同一个项目编号始终指向同一个项目。</p><div class="lineage-nodes">${nodes.map(([n,id,t],i)=>`<div><span class="lineage-icon">${icon(['target','layers','check-square','briefcase','wallet'][i])}</span><h3>${n}</h3><code>${id}</code><p>${t}</p></div>${i<nodes.length-1?`<span class="lineage-arrow">${icon('arrow')}</span>`:''}`).join('')}</div></section>
    <div class="dashboard-grid">${panel('一次任务更新，如何传播','从底层事实开始计算，结果自然一致',`<div class="propagation">${[['01','一线执行更新任务','任务进度、实际工时或阻塞状态被记录。'],['02','项目层重新汇总','工时加权进度、逾期任务、健康度与交付条件重算。'],['03','资源与组合同步','剩余工时改变资源需求，项目汇总进入组合视图。'],['04','经营视角追溯','经营层可从风险、费用和目标回到原始记录。']].map(([n,t,s])=>`<div><span>${n}</span><section><strong>${t}</strong><p>${s}</p></section></div>`).join('')}</div>`,{className:'span-7',action:smallLink('演示一次','simulate')})}${panel('从一条事实开始追溯',example ? `${example.id} · 当前范围示例` : '',example ? `<div class="trace-example"><span class="large-icon">${icon('link')}</span><h3>${esc(example.name)}</h3><p>${esc(projectById(example.projectId)?.name)}</p>${progressBar(example.progress)}<div class="trace-actions"><button class="button primary" data-entity="task" data-id="${esc(example.id)}">查看完整关联${icon('arrow')}</button></div></div>`:empty(),{className:'span-5'})}</div>
    ${panel('实时机制与边界','演示引擎与未来生产接入的区别',`<div class="principle-grid"><div>${icon('pulse')}<h3>事件驱动更新</h3><p>手动更新或每 20 秒一次的模拟事件会触发重算。每次更新记录版本与审计事件，同一浏览器的其他标签页也会同步。</p></div><div>${icon('shield')}<h3>权限由后端保障</h3><p>当前角色切换用于演示。真实上线需服务端身份验证、组织隔离与字段权限；前端筛选本身不是安全边界。</p></div><div>${icon('wallet')}<h3>收益单独确认</h3><p>任务完成、交付物验收、收益实现是三个独立事实。财务确认后，收益才进入经营指标。</p></div></div>`)}${sharedFlow(v)}`;
}

function dictionaryPage() {
  const external=ui.role==='partner';
  const definitions=external?METRIC_DEFINITIONS.filter(x=>/任务|交付|验收|阻塞|进度/.test(x.name)):METRIC_DEFINITIONS;
  return `<div class="rules-banner">${icon('book')}<div><strong>同一个指标，在所有角色下使用同一公式</strong><span>全局项目范围一致；个人、团队和外部页面会明确标识当前责任范围。计划、实际与预测分别呈现。</span></div><span class="definition-count">${definitions.length} 项口径</span></div><div class="definition-grid">${definitions.map(d=>`<article class="definition-card" id="metric-${esc(d.id)}"><div class="definition-top"><span>${esc(d.id)}</span>${icon('link')}</div><h2>${esc(d.name)}</h2><p>${esc(d.description)}</p><div class="formula">${esc(d.formula)}</div><dl><div><dt>事实来源</dt><dd>${esc(d.source)}</dd></div><div><dt>维护责任</dt><dd>${esc(d.owner)}</dd></div><div><dt>刷新方式</dt><dd>${esc(d.refresh)}</dd></div></dl></article>`).join('')}</div>`;
}
function guidePage() {
  return `<div class="guide-hero"><div><span class="section-label">DESIGNED FOR CONNECTED DECISIONS</span><h2>七个角色，协作成一个闭环。</h2><p>从管理者的决策到执行者的行动，NEXUS 用共享主键、统一计算和可追溯事件连接每一个视角。</p><div class="guide-links"><button class="button primary" data-page="lineage">${icon('tree')}查看数据联动地图</button><button class="button secondary" data-page="architecture">${icon('layers')}查看依据架构图</button></div></div><div class="guide-mark">${icon('layers')}</div></div><div class="role-guide-grid">${ROLES.map((r,i)=>`<button class="role-guide" data-role="${r.id}"><span class="role-guide-icon">${icon(r.icon)}</span><small>ROLE 0${i+1}</small><h2>${esc(r.name)}</h2><p>${esc(r.subtitle)}</p><div>${r.focus.map(f=>`<span>${esc(f)}</span>`).join('')}</div><b>进入角色工作台${icon('arrow')}</b></button>`).join('')}</div>${panel('建议体验顺序','用同一条任务验证不同看板之间的联系',`<div class="steps-grid"><div><b>01</b><h3>打开项目经理视角</h3><p>选中一个项目，记录进度、阻塞和验收情况，点击任务查看完整关联。</p></div><div><b>02</b><h3>更新底层事实</h3><p>在一线执行视角更新任务，或使用“演示一次联动”。系统记录事件并自动重算。</p></div><div><b>03</b><h3>检查管理指标</h3><p>切换项目、资源、PMO 与经营视角，查看同一个项目的指标变化及原因。</p></div><div><b>04</b><h3>验收与收益确认</h3><p>相关任务完成后提交交付物，由内部角色验收；收益仍需独立确认。</p></div></div>`)}<div class="demo-boundary"><strong>${icon('shield')}当前交付范围</strong><p>这里的项目、人员、费用与事件均为虚构。你的操作只保存在当前浏览器，同一浏览器的其他标签页会同步，不会影响其他访客。这里不连接业务系统；切换角色用于体验不同工作台，不代表真实身份认证。</p><button class="text-link" data-action="reset">${icon('reset')}重置演示数据</button></div>`;
}
function architecturePage() {
  return panel('AI 驱动的项目管理体系 · 总体架构','本系统对应角色视角层，并通过统一数据与指标层连接各角色',`<div class="architecture-preview"><img src="../assets/project-management-ai-architecture.png" alt="AI 驱动的项目管理体系总体架构，包含七类角色、管理闭环、应用层、AI实践层和数据治理底座"><a class="button secondary" href="../assets/project-management-ai-architecture.png" target="_blank" rel="noreferrer">查看完整图片${icon('arrow')}</a></div>`);
}

function openDrawer(kind,id='') { ui.drawer={kind,id}; renderDrawer(); document.body.classList.add('drawer-open'); overlay.querySelector('.drawer-close')?.focus(); }
function closeDrawer() { ui.drawer=null; overlay.innerHTML=''; document.body.classList.remove('drawer-open'); }
function drawerShell(label,title,body,wide=false) {
  return `<div class="overlay-backdrop" data-action="close"></div><aside class="drawer ${wide?'wide':''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="drawer-header"><div><span>${esc(label)}</span><h2>${esc(title)}</h2></div><button class="icon-button drawer-close" data-action="close" aria-label="关闭详情">${icon('close')}</button></div><div class="drawer-body">${body}</div></aside>`;
}
function detailGroup(title,body) { return `<section class="detail-group"><h3>${esc(title)}</h3>${body}</section>`; }
function field(label,value) { return `<div class="detail-field"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`; }
function sourceTag(table,id) { return `<div class="source-tag">${icon('link')}<span>事实来源 <code>${esc(table)}.${esc(id)}</code></span><small>版本 ${esc(state.version)}</small></div>`; }
function forbidden() { return `<div class="permission-note">${icon('shield')}该记录不属于当前组织的约定共享范围。</div>`; }
function renderDrawer() {
  if (!ui.drawer) return;
  const {kind,id}=ui.drawer;
  const v=scoped(),external=ui.role==='partner';
  let title='',label='事实详情',body='';
  if (kind==='task') {
    const t=state.tasks.find(t=>t.id===id);
    if (!t) return closeDrawer();
    title=t.name;label=`执行任务 / ${t.id}`;
    if (external && (!t.external || t.vendorId!==ui.vendorId)) {title='非共享记录';label='访问范围';body=forbidden();}
    else {
      const tr=traceTask(state,id);
      const ready=(t.dependencies||[]).every(dep=>state.tasks.find(a=>a.id===dep)?.progress>=100);
      body=`${sourceTag('tasks',t.id)}<div class="detail-grid">${field('所属项目',tr.project?.name)}${field('责任人',external ? (state.vendors.find(x=>x.id===ui.vendorId)?.contact||'协同方') : personName(t.assigneeId))}${field('计划开始',fullDate(t.start))}${field('计划完成',fullDate(t.due))}</div><div class="detail-progress"><span>实际完成进度<b>${percent(t.progress)}</b></span>${progressBar(t.progress)}${badge(t.blocked?'存在阻塞':isOverdue(t)?'已逾期':t.progress>=100?'已完成':'正常执行',t.blocked?'critical':isOverdue(t)?'warning':'healthy')}</div>
      ${detailGroup('前置依赖',t.dependencies.length ? `<div class="detail-links">${t.dependencies.map(dep=>{const x=state.tasks.find(a=>a.id===dep);return external&&(!x?.external||x?.vendorId!==ui.vendorId)?`<div class="restricted-dep">${icon(x?.progress>=100?'check':'clock')}上游内部任务 · ${x?.progress>=100?'已完成':'待完成'}</div>`:`<button data-entity="task" data-id="${esc(dep)}">${icon(x?.progress>=100?'check':'clock')}<span>${esc(x?.name||dep)}</span><b>${percent(x?.progress)}</b>${icon('arrow')}</button>`;}).join('')}</div>`:empty('无前置依赖'))}
      ${detailGroup('关联交付物',deliverableList((tr.deliverables||[]).filter(d=>!external||(d.external&&d.vendorId===ui.vendorId))))}
      ${!external ? detailGroup('影响链路',`<div class="trace-chain"><button data-entity="project" data-id="${esc(t.projectId)}">${icon('briefcase')}${esc(tr.project?.name)}</button>${tr.goal?`<span>↑</span><button data-entity="goal" data-id="${esc(tr.goal.id)}">${icon('target')}${esc(tr.goal.name)}</button>`:''}${tr.team?`<span>↔</span><button data-entity="team" data-id="${esc(tr.team.id)}">${icon('users')}${esc(tr.team.name)}</button>`:''}</div>`):''}
      ${!external && tr.risks?.length ? detailGroup('关联风险',riskList(tr.risks)):''}
      ${canWrite('task.progress',t.id)?detailGroup(external?'协作进度更新':'更新任务事实',`<form id="task-update-form" data-id="${esc(t.id)}"><label class="form-label">实际完成进度 <output id="progress-output">${num(t.progress)}%</output><input name="progress" id="task-progress" type="range" min="0" max="100" step="1" value="${clamp(t.progress)}" aria-label="实际完成进度"></label><p class="form-help">${ready?'前置任务已完成，可继续执行。':'前置任务尚未完成；提交进度前会再次检查依赖。'}</p><button class="button primary" type="submit">${icon('check')}保存进度并同步看板</button></form>${t.progress<100?`<div class="detail-action-row"><button class="button secondary" data-action="block" data-id="${esc(t.id)}">${icon(t.blocked?'check':'flag')}${t.blocked?'解除阻塞':'标记阻塞'}</button></div>`:''}`):detailGroup('执行责任',`<p class="form-help">${parseDate(t.start)>parseDate(state.now)?'任务尚未开始，当前只读。':'此视角只读，进度由任务执行人员或项目经理更新。'}</p>`)}<p class="detail-boundary">进度来自任务事实；任务完成不会自动验收或确认收入。</p>`;
    }
  } else if (kind==='project') {
    const p=derive(state,{projectId:id}).projects.find(x=>x.id===id);
    if (!p) return closeDrawer();
    title=p.name;label=`项目 / ${p.code}`;
    if (external && !v.projects.some(x=>x.id===id)) {title='非共享记录';label='访问范围';body=forbidden();}
    else {
      const ts=external?v.tasks.filter(x=>x.projectId===id):state.tasks.filter(x=>x.projectId===id);
      const ds=external?v.deliverables.filter(x=>x.projectId===id):state.deliverables.filter(x=>x.projectId===id);
      body=`${sourceTag('projects',id)}<div class="detail-grid">${field('项目编号',p.code)}${field('项目阶段',p.stage)}${field('计划完成',fullDate(p.due))}${field('项目经理',p.manager)}</div>${!external?`<div class="project-detail-status">${health(p)}<span>实际进度 <b>${percent(p.progress)}</b></span></div>${progressBar(p.progress,p.plannedProgress)}<div class="detail-grid financial-grid">${field('已发生费用',money(p.actualCost))}${field('总预算',money(p.budget))}${field('已确认收益',money(p.realizedBenefit))}${field('预期总收益',money(p.plannedBenefit))}</div><p class="form-help">预测完成：${fullDate(p.forecastDue)}。预测是基于当前偏差的规则估计，不等同于已批准计划。</p>`:''}${detailGroup('执行任务',taskMiniList(ts))}${detailGroup('交付物与验收',deliverableList(ds))}${!external?detailGroup('开放风险',riskList(state.risks.filter(r=>r.projectId===id&&r.status==='open'))):''}${!external&&['executive','director'].includes(ui.role)?detailGroup('业务收益确认',`<p class="form-help">仅录入已确认的业务收益。此演示操作会增加项目实际收益，并同步战略目标。</p><form id="benefit-form" data-id="${esc(p.id)}"><label class="form-label">新增确认收益（元）<input type="number" name="amount" min="1" step="1" placeholder="例如 100000" required></label><button class="button primary" type="submit">${icon('wallet')}确认并记录</button></form>`):''}`;
    }
  } else if (kind==='deliverable') {
    const d=state.deliverables.find(x=>x.id===id);
    if (!d) return closeDrawer();
    title=d.name;label=`交付物 / ${d.id}`;
    if (external&&(!d.external||d.vendorId!==ui.vendorId)) {title='非共享记录';label='访问范围';body=forbidden();}
    else {
      const ts=d.taskIds.map(tid=>state.tasks.find(t=>t.id===tid)).filter(Boolean);
      const ready=ts.length>0&&ts.every(t=>t.progress>=100&&!t.blocked);
      body=`${sourceTag('deliverables',id)}<div class="detail-grid">${field('所属项目',projectById(d.projectId)?.name)}${field('计划交付',fullDate(d.due))}${field('当前状态',statusLabel[d.status])}${field('验收责任',projectById(d.projectId)?.manager)}</div>${detailGroup('关联任务与提交条件',`<p class="form-help">所有关联任务完成且无阻塞后可提交。提交与内部验收分开执行。</p>${taskMiniList(ts.filter(t=>!external||(t.external&&t.vendorId===ui.vendorId)))}${external&&ts.some(t=>!t.external||t.vendorId!==ui.vendorId)?'<p class="form-help">部分内部前置任务仅同步完成状态，不对外展示内容。</p>':''}`)}${detailGroup('交付管理动作',d.status==='accepted'?`<div class="success-callout">${icon('check-square')}交付物已验收。验收事实已同步，业务收益仍需独立确认。</div>`:d.status==='submitted'?`<p class="form-help">交付方已提交，等待内部项目经理 / PMO 验收。</p>${!external&&['manager','pmo','director','executive'].includes(ui.role)?`<button class="button primary" data-action="accept" data-id="${esc(d.id)}">${icon('check')}确认验收</button>`:badge('等待内部验收','warning')}`:`<p class="form-help">${ready?'前置任务已满足，可提交验收。':'前置条件未满足：请先完成关联任务并解除阻塞。'}</p><button class="button primary" data-action="submit-deliverable" data-id="${esc(d.id)}" ${!ready?'disabled':''}>${icon('download')}提交交付物</button>`)}<p class="detail-boundary">验收后的交付物会进入项目验收率；不会自动产生收入。</p>`;
    }
  } else if (kind==='risk') {
    const r=state.risks.find(x=>x.id===id);
    if (!r) return closeDrawer();
    title=external?'内部记录':r.title;label='风险与问题';
    body=external?forbidden():`${sourceTag('risks',id)}<div class="detail-grid">${field('所属项目',projectById(r.projectId)?.name)}${field('责任人',personName(r.ownerId))}${field('风险等级',severityLabel[r.severity])}${field('预计影响',`${r.impactDays} 天`)}</div>${r.taskId?detailGroup('关联执行任务',taskMiniList(state.tasks.filter(t=>t.id===r.taskId))):''}${detailGroup('处置与升级',`<p class="form-help">关闭风险会同步项目风险数量与健康度，任务阻塞仍需执行责任人单独解除。</p>${r.status==='resolved'?badge('风险已关闭','healthy'):`<button class="button primary" data-action="resolve-risk" data-id="${esc(r.id)}">${icon('check')}记录处置完成，关闭风险</button>`}`)}`;
  } else if (kind==='team') {
    const t=derive(state,{projectId:ui.projectId==='all'?undefined:ui.projectId}).teams.find(x=>x.id===id);
    title=external?'非共享记录':t?.name||'职能团队';label='资源事实';
    body=external?forbidden():t?`${sourceTag('teams',id)}<div class="detail-grid">${field('负责人',t.lead)}${field('本周负荷率',percent(t.utilization))}${field('需求工时',`${num(t.demandHours,1)} 人时`)}${field('可用容量',`${num(t.capacityHours,1)} 人时`)}</div>${detailGroup('关联项目任务',taskMiniList(state.tasks.filter(x=>x.teamId===id&&(ui.projectId==='all'||x.projectId===ui.projectId))))}<p class="form-help">资源需求由任务剩余工时和排期分摊计算。更新任务后自动重算。</p>`:empty();
  } else if (kind==='goal') {
    const g=state.goals.find(x=>x.id===id),ps=derive(state).projects.filter(p=>p.goalId===id);
    title=external?'非共享记录':g?.name||'战略目标';label='战略与价值';
    body=external?forbidden():g?`${sourceTag('goals',id)}<div class="detail-grid">${field('目标负责人',g.owner)}${field('收益目标',money(g.target))}${field('已确认收益',money(ps.reduce((s,p)=>s+p.realizedBenefit,0)))}${field('支撑项目',`${ps.length} 个`)}</div>${detailGroup('支撑项目',`<div class="detail-links">${ps.map(p=>`<button data-entity="project" data-id="${esc(p.id)}">${icon('briefcase')}<span>${esc(p.name)}</span>${health(p)}${icon('arrow')}</button>`).join('')}</div>`)}<p class="form-help">目标收益来自关联项目的已确认收益求和，不由任务完成率或验收率推算。</p>`:empty();
  } else if (kind==='events') {title='共享事实事件中心';label='实时联动与审计';body=`<div class="event-summary">${badge(`事实版本 v${state.version}`,'healthy')}<span>模拟事件与手动管理动作共用同一条更新链路。</span></div>${eventFeed(v.events.slice(0,30))}`;
  } else if (kind==='search') {title='搜索项目事实';label='跨角色追溯';body=`<form id="search-form" class="search-form"><label class="form-label">搜索当前范围内的项目、任务、交付物<input id="search-input" name="query" value="${esc(ui.search)}" placeholder="输入名称或编号…" autocomplete="off"></label><button class="button primary" type="submit">${icon('search')}搜索</button></form><div id="search-results">${searchResults(v,ui.search)}</div>`;
  } else if (kind==='metric') {
    const d=METRIC_DEFINITIONS.find(d=>d.id===id||d.name===id||d.name.includes(id));
    title=d?.name||id;label='统一指标口径';
    body=d?`<p class="metric-description">${esc(d.description)}</p><div class="formula">${esc(d.formula)}</div><div class="detail-fields">${field('事实来源',d.source)}${field('维护责任',d.owner)}${field('刷新方式',d.refresh)}</div><button class="button secondary" data-action="dictionary">查看全部指标口径${icon('arrow')}</button>`:`<p class="form-help">此指标基于当前项目范围，由统一数据引擎计算。团队、个人和外部页面会显示其责任范围。</p><button class="button secondary" data-action="dictionary">查看统一指标口径${icon('arrow')}</button>`;
  } else if (kind==='reset') {title='重置演示数据';label='本地演示';body=`<div class="reset-explain">${icon('reset')}<h3>恢复系统初始演示快照</h3><p>这会清除本系统中已保存的模拟进度、验收、风险处置和收益确认记录。其他项目不受影响。</p><button class="button primary" data-action="confirm-reset">重置本系统演示数据</button><button class="button secondary" data-action="close">继续保留当前数据</button></div>`;
  }
  overlay.innerHTML=drawerShell(label,title,body,kind==='events');
  const writeActions={'submit-deliverable':'deliverable.submit',accept:'deliverable.accept','resolve-risk':'risk.resolve'};
  for(const button of overlay.querySelectorAll('button[data-action]')) {
    const type=writeActions[button.dataset.action];
    if(type&&!canWrite(type,button.dataset.id)) {
      const notice=document.createElement('p');notice.className='form-help';notice.textContent='此视角只读，该操作由相应交付或风险责任人完成。';button.replaceWith(notice);
    }
  }
}

function searchResults(v,query) {
  if (!query.trim()) return `<p class="form-help">所有搜索结果遵循当前项目和角色范围。</p>`;
  const q=query.toLowerCase(),items=[...v.projects.map(x=>({kind:'project',id:x.id,name:x.name,note:'项目'})),...v.tasks.map(x=>({kind:'task',id:x.id,name:x.name,note:'执行任务'})),...v.deliverables.map(x=>({kind:'deliverable',id:x.id,name:x.name,note:'交付物'}))].filter(x=>`${x.name} ${x.id}`.toLowerCase().includes(q));
  return `<p class="result-count">找到 ${items.length} 条相关事实</p><div class="detail-links">${items.map(x=>`<button data-entity="${x.kind}" data-id="${esc(x.id)}"><span><small>${x.note} · ${esc(x.id)}</small><strong>${esc(x.name)}</strong></span>${icon('arrow')}</button>`).join('')||empty('没有匹配的记录')}</div>`;
}
let toastTimer;
function toast(text,error=false) {const t=$('#toast');t.innerHTML=`${icon(error?'alert':'check')}<span>${esc(text)}</span>`;t.className=`toast visible ${error?'error':''}`;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('visible'),4500);}
function persist() { try {localStorage.setItem(STORE,JSON.stringify({schema:1,data:state}));} catch {toast('浏览器存储空间不足，本次更新仅在当前页面保留。',true);} channel?.postMessage({version:state.version}); }
function commit(event,message) {
  if(!canWrite(event.type,event.taskId||event.deliverableId||event.riskId||event.projectId)){toast('当前角色不负责维护这条记录，请切换到相应责任视角。',true);return;}
  const actor=ui.role==='contributor'?personName(ui.personId):ui.role==='partner'?state.vendors.find(v=>v.id===ui.vendorId)?.name:role().name;
  try {state=applyEvent(state,{...event,actor});ui.lastUpdate=Date.now();persist();render();toast(message||'事实已更新，所有角色看板已同步。');}catch(error){toast(error.message||'操作未完成，请检查前置条件。',true);}
}
function simulate(quiet=false) {
  try {const result=simulateNext(state);state=result.state;ui.lastUpdate=Date.now();persist();render();if(!quiet)toast(`联动已完成：${result.event?.title||state.events[0]?.title||'更新共享事实'}。`);}catch(error){if(!quiet)toast(error.message,true);}
}
function switchRole(id) {
  if (!ROLES.some(r=>r.id===id)) return;
  closeDrawer();ui.role=id;ui.page='dashboard';
  if (id==='manager'&&ui.projectId==='all') ui.projectId=state.projects.find(p=>parseDate(p.start)<=parseDate(state.now)&&parseDate(p.due)>=parseDate(state.now))?.id||state.projects[0]?.id||'all';
  if(id==='partner') ui.projectId='all';
  render();window.scrollTo({top:0,behavior:'smooth'});
}
function setPage(page) { closeDrawer();ui.page=page;render();window.scrollTo({top:0,behavior:'smooth'}); }
function exportReport() {
  const v=scoped(),external=ui.role==='partner',m=v.metrics;
  const lines=[`# ${role().title} · 监控简报`,'',`数据快照：${fullDate(state.now)} ${clock(state.now)}（北京时间）`,`事实版本：v${state.version}`,'数据性质：本地模拟数据',`项目范围：${ui.projectId==='all'?'全部允许项目':projectById(ui.projectId)?.name}`,''];
  if(external) lines.push(`协同组织：${state.vendors.find(x=>x.id===ui.vendorId)?.name}`,`共享任务：${v.tasks.length} 项`,`共享交付物：${v.deliverables.length} 项`,`已验收：${v.deliverables.filter(d=>d.status==='accepted').length} 项`);
  else lines.push(`项目数：${m.projectCount}`,`实际进度：${percent(m.progress)}`,`已发生费用：${money(m.actualCost)}`,`已确认收益：${money(m.realizedBenefit)}`,`开放风险：${m.openRisks} 项`,`阻塞任务：${m.blockedTasks} 项`);
  lines.push('','## 任务事实','',...v.tasks.map(t=>`- ${t.id} ${t.name}：${percent(t.progress)}；计划完成 ${fullDate(t.due)}${t.blocked?'；存在阻塞':''}`),'','## 交付验收','',...v.deliverables.map(d=>`- ${d.id} ${d.name}：${statusLabel[d.status]}`),'','说明：任务完成、交付物验收与收益确认分别记录。此简报是当前演示数据快照。');
  const url=URL.createObjectURL(new Blob(['\uFEFF'+lines.join('\n')],{type:'text/markdown;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=`NEXUS-${role().shortName}-${fullDate(state.now)}.md`;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);toast('当前角色与范围的简报已导出。');
}

function onClick(event) {
  const target=event.target.closest('button,a,[data-entity],[data-action]');if(!target)return;
  if(target.dataset.role){event.preventDefault();switchRole(target.dataset.role);return;}
  if(target.dataset.page){event.preventDefault();setPage(target.dataset.page);return;}
  if(target.dataset.entity){event.preventDefault();openDrawer(target.dataset.entity,target.dataset.id);return;}
  if(target.dataset.metric){openDrawer('metric',target.dataset.metric);return;}
  const action=target.dataset.action;if(!action)return;event.preventDefault();
  const id=target.dataset.id;
  if(action==='close')closeDrawer();
  else if(action==='home'){closeDrawer();ui.page='dashboard';render();}
  else if(action==='role')switchRole(target.dataset.target);
  else if(action==='person'){ui.personId=target.dataset.target;switchRole('contributor');}
  else if(action==='simulate')simulate();
  else if(action==='stream'){ui.streaming=!ui.streaming;render();toast(ui.streaming?'实时演示已开启：每20秒生成一个模拟事件。':'实时演示已暂停，当前事实保持可查看。');}
  else if(action==='events'||action==='search'||action==='reset')openDrawer(action);
  else if(action==='guide'||action==='dictionary')setPage(action);
  else if(action==='export')exportReport();
  else if(action==='block'){const t=state.tasks.find(t=>t.id===id);if(t)commit({type:'task.block',taskId:id,blocked:!t.blocked,reason:t.blocked?'':'当前执行遇到阻碍，待协调处理'},t.blocked?'已解除阻塞，资源和项目视角已同步。':'已记录任务阻塞，管理看板已同步。');}
  else if(action==='submit-deliverable')commit({type:'deliverable.submit',deliverableId:id},'交付物已提交，等待内部验收。');
  else if(action==='accept')commit({type:'deliverable.accept',deliverableId:id},'已记录验收，项目验收率已同步。');
  else if(action==='resolve-risk')commit({type:'risk.resolve',riskId:id},'风险已关闭，项目与经营看板已同步。');
  else if(action==='confirm-reset'){state=createSeedState();ui.streaming=false;closeDrawer();persist();render();toast('本系统演示数据已恢复初始快照。');}
}
root.addEventListener('click',onClick);overlay.addEventListener('click',onClick);
root.addEventListener('change',event=>{const value=event.target.value;const ids={'project-filter':'projectId','team-filter':'teamId','person-filter':'personId','vendor-filter':'vendorId'};if(ids[event.target.id]){ui[ids[event.target.id]]=value;if(event.target.id==='vendor-filter')ui.projectId='all';render();}});
overlay.addEventListener('input',event=>{if(event.target.id==='task-progress')$('#progress-output').textContent=`${event.target.value}%`;});
overlay.addEventListener('submit',event=>{
  event.preventDefault();const form=event.target;
  if(form.id==='task-update-form')commit({type:'task.progress',taskId:form.dataset.id,progress:Number(new FormData(form).get('progress'))},'任务已更新，项目进度和资源需求已重新计算。');
  else if(form.id==='benefit-form')commit({type:'benefit.realize',projectId:form.dataset.id,amount:Number(new FormData(form).get('amount'))},'收益确认已记录，经营与战略目标同步更新。');
  else if(form.id==='search-form'){ui.search=String(new FormData(form).get('query')||'');$('#search-results').innerHTML=searchResults(scoped(),ui.search);}
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape')closeDrawer();
  if(event.key==='Enter'&&event.target.matches('tr[data-entity]'))openDrawer(event.target.dataset.entity,event.target.dataset.id);
  if(event.key==='Tab'&&ui.drawer){const f=[...overlay.querySelectorAll('button:not([disabled]),a,input,select,textarea')].filter(el=>el.offsetParent!==null);if(!f.length)return;const first=f[0],last=f.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}
});
function receiveSharedUpdate() {try {const saved=JSON.parse(localStorage.getItem(STORE));if(saved?.schema===1&&saved.data?.version!==state.version){state=saved.data;ui.lastUpdate=Date.now();render();toast('收到其他标签页的事实更新，当前视角已同步。');}}catch{}}
channel?.addEventListener('message',receiveSharedUpdate);
window.addEventListener('storage',event=>{if(event.key===STORE)receiveSharedUpdate();});
setInterval(()=>{if(ui.streaming&&!ui.drawer&&document.visibilityState==='visible')simulate(true);},20000);
render();
