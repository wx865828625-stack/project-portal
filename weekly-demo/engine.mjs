import {extraTopics,milestones} from './samples.mjs';
// All dates and records in this module are fabricated for the public demo.
export const weeks = [
  {start:'2026-06-08', end:'2026-06-14', cutoff:'2026-06-14 23:59'},
  {start:'2026-06-01', end:'2026-06-07', cutoff:'2026-06-07 23:59'}
];

const vehicles = [
  {stage:'集成测试', versions:[
    {version:'V2.3', status:'关注', prev:'正常', node:'6/16 联合验收', ddl:'2026-06-12 18:00',
      topic:'座舱音频', owner:'版本负责人', due:'2026-06-15', progress:'完成通话、导航和媒体三路音频的联调，剩余两项待验收。',
      report:'语音播报卡顿已修复，子项周报原计划按时进入整车验收。',
      highlight:'人机体验项目集 → 多音源体验子项 → 座舱音频规则确认等 3 条需求',
      defect:'音源切换后语音播报卡顿｜已关闭', merged:'2026-06-13 11:20',
      impact:'目标分支晚于截止时间收到修复，当前验收包尚未确认包含修复。',
      decision:'6/15 12:00 前请项目负责人确认是否允许补入 V2.3 验收包。',
      action:'若批准，由版本负责人重新出包，测试负责人回归音源切换。', total:12, done:10, priorDone:8},
    {version:'V2.4', status:'风险', prev:'风险', node:'6/22 跨域接口评审',
      topic:'设备互联', owner:'接口负责人', due:'2026-06-12', progress:'完成设备配对接口定义，待确认断连恢复策略。',
      impact:'接口依赖仍待关闭，延续上周风险。', action:'接口负责人继续跟踪跨域联调窗口。',
      priorImpact:'接口依赖尚未关闭，影响跨域联调。', priorAction:'与接口团队确认联调前置条件，登记待补充的依赖清单。',
      total:5, done:2, priorDone:1, shared:true}
  ]},
  {stage:'验证排期', versions:[
    {version:'V1.8', status:'正常', prev:'正常', node:'6/19 环境实验室验证', priorNode:'6/17 环境实验室验证',
      change:'环境实验室验证由 6/17 调整至 6/19', topic:'空调控制',
      progress:'温控策略完成台架验证，实验室测试时段调整。',
      impact:'实验室验证晚两天，暂不影响下阶段整车窗口。', action:'测试负责人更新样车和实验室预约。',
      defect:'低温时风量切换滞后｜已关闭', merged:'2026-06-12 18:00', total:9, done:8, priorDone:6}
  ]},
  {stage:'试验验证', versions:[
    {version:'V3.1', status:'关注', prev:'关注', owner:'验证负责人', due:'2026-06-16', node:'6/18 场地测试', topic:'全景影像',
      progress:'完成两种场地的拼接校准，低照度清晰度仍需验证。',
      decision:'6/16 前请业务负责人确认优先保障低照度场景，或保留原全部场景验收范围。',
      impact:'两种范围的测试资源需求不同。', action:'验证负责人整理两个范围的样车和人员排期。',
      defect:'影像边缘偶发跳变｜已关闭', total:10, done:7, priorDone:5}
  ]},
  {stage:'整车联调', versions:[
    {version:'V2.0', status:'关注', prev:'正常', owner:'算法负责人', due:'2026-06-19', node:'6/19 整车联调复测', topic:'辅助泊车',
      progress:'常规泊入完成联调；窄位场景退出率超出预期。',
      impact:'窄位场景不能作为已通过能力对外通报。', action:'算法负责人在原计划窗口内补测并更新退出率。',
      defect:'窄位车辆识别不稳｜已关闭', merged:'2026-06-10 10:00', mergeBranch:'develop',
      total:11, done:8, priorDone:7}
  ]},
  {stage:'灰度验证', versions:[
    {version:'V1.6', status:'正常', prev:'正常', node:'6/18 灰度数据复盘', topic:'OTA 升级',
      progress:'首批灰度车辆升级完毕，安装和回滚流程正常。',
      action:'版本负责人在下次复盘后评估是否扩大灰度。', total:8, done:8, priorDone:7}
  ]},
  {stage:'集成测试', versions:[
    {version:'V2.1', status:'关注', prev:'关注', owner:'整车测试组', due:'2026-06-13', node:'6/20 能耗回归', topic:'能耗监测',
      progress:'补齐快充曲线历史记录，低温数据仍在收集。',
      impact:'低温数据仍在收集，关注项延续。', action:'整车测试组继续执行原定回归。',
      priorImpact:'低温样本不足，仍需补测。', priorAction:'安排低温试验，补充首批样本。',
      total:7, done:5, priorDone:4}
  ]},
  {stage:'阶段收尾', versions:[
    {version:'V1.0', status:'已完成', prev:'已完成', node:'阶段验收完成', topic:'车身灯光',
      progress:'交付包完成归档，无本周新增变更。', total:6, done:6, priorDone:6}
  ]},
  {stage:'功能验证', versions:[
    {version:'V3.4', status:'正常', prev:'正常', node:'6/17 高速场景复测', topic:'车道辅助',
      progress:'完成封闭场地的标准场景覆盖，待高速场景复测。',
      defect:'道路曲率显示抖动｜已关闭', merged:'2026-06-11 15:30', total:8, done:6, priorDone:5},
    {version:'V3.5', status:'正常', prev:'正常', node:'6/24 仿真用例评审', topic:'感知标定',
      progress:'已收集雨雾场景的合成用例。', total:5, done:2, priorDone:1, shared:true}
  ]},
  {stage:'架构设计', versions:[
    {version:'V0.9', status:'正常', prev:'正常', node:'6/23 接口方案走查', topic:'远程车控',
      progress:'完成权限、超时和错误处理方案初稿。', total:7, done:3, priorDone:2}
  ]},
  {stage:'系统验证', versions:[
    {version:'V2.6', status:'正常', prev:'正常', node:'6/18 通信回归评审', topic:'车载以太网',
      progress:'新增连接保持用例，基本通信无阻塞。', total:9, done:7, priorDone:6}
  ]}
];

const ranks = new Map([['已完成', -1], ['正常', 0], ['关注', 1], ['风险', 2]]);
const known = status => ranks.has(status) ? status : '待确认';

export function light(project, field = 'status') {
  if (field === 'status' && project.override) return known(project.override);
  if (field === 'prev' && Object.hasOwn(project, 'prev')) return known(project.prev);
  const statuses = (project.versions ?? []).map(v => known(v[field]));
  if (!statuses.length) return known(project[field]);
  if (statuses.includes('风险')) return '风险';
  if (statuses.includes('关注')) return '关注';
  if (statuses.includes('待确认')) return '待确认';
  return statuses.includes('正常') ? '正常' : '已完成';
}

export function reasons(project) {
  const comparison = [{prev:light(project, 'prev'), status:light(project), change:project.change, decision:project.decision}, ...(project.versions ?? [])];
  const worsens = ({prev, status}) => ranks.has(prev) && ranks.has(status) && ranks.get(status) > ranks.get(prev);
  return [
    comparison.some(worsens) && '状态变差',
    comparison.some(entry => Boolean(entry.change?.trim())) && '节点变化',
    comparison.some(entry => Boolean(entry.decision?.trim())) && '待决策'
  ].filter(Boolean);
}

function validTime(t) {
  if (!/^\d{4}-\d{2}-\d{2} [0-2]\d:[0-5]\d$/.test(t ?? '')) return false;
  const date = new Date(t.replace(' ', 'T') + ':00Z');
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 16).replace('T', ' ') === t;
}

export function mergeStatus(version, week = 0) {
  if (!version.defect) return '未登记缺陷';
  if (!weeks[week] || !version.branch || !validTime(version.ddl)) return '待确认：版本分支或截止缺失';
  const candidates = version.mergeCandidates?.length
    ? version.mergeCandidates
    : version.merged && version.mergeBranch ? [{branch:version.mergeBranch, time:version.merged}] : [];
  const valid = candidates.filter(record => record.branch && validTime(record.time));
  if (!valid.length) return '待确认：缺少有效合入记录';
  const observed = valid.filter(record => record.time <= weeks[week].cutoff);
  if (!observed.length) return '待确认：统计截止前无合入记录';
  const sameBranch = observed.filter(record => record.branch === version.branch);
  if (!sameBranch.length) return '待确认：合入分支与版本不匹配';
  if (!sameBranch.some(record => record.time <= version.ddl)) return '截止后合入';
  if (version.ambiguous) return '待确认：多版本归属';
  return '按期合入（未核对验收包）';
}

const demandKey = row => [row.source, row.space, row.id].join(':');
const unique = rows => [...new Map(rows.map(row => [demandKey(row), row])).values()];
const countDone = rows => rows.filter(row => row.status === '已验收').length;

// The approved project light and individual specialty lights are separate baselines.
export function syncBaseline(current, previous = []) {
  const byName = new Map(previous.map(p => [p.name, p]));
  for (const p of current) {
    const prior = byName.get(p.name);
    p.prev = prior ? light(prior) : '';
    p.lastWeekDone = prior?.done ?? null;
    for (const v of p.versions) {
      const match = prior?.versions.find(item => item.topic === v.topic && item.version === v.version);
      v.prev = match?.status ?? '';
    }
  }
  return current;
}

// Shared demand counts once in each target version, but only once for the vehicle.
export function versionTotals(p) {
  const groups = new Map();
  for (const v of p.versions) {
    if (!groups.has(v.version)) groups.set(v.version, []);
    groups.get(v.version).push(...v.requirements);
  }
  return [...groups].map(([version, items]) => {
    const records = unique(items);
    return {version, done:countDone(records), total:records.length};
  });
}

const steps = ['规则确认','接口定义','边界校验','异常处理','稳定性验证','兼容性验证','集成用例','系统测试','日志记录','联调支持','验收复核','交付资料'];

export function projects(week = 0) {
  if (!weeks[week]) return [];
  const previous = week === 0 ? projects(1) : [];
  const rows = vehicles.map((vehicle, index) => {
    const code = String.fromCharCode(65 + index);
    const name = '车型' + code;
    const primary = vehicle.versions[0];
    const completed = primary.status === '已完成';
    const additions = extraTopics[index].map(([topic, progress, node, action, total, done, priorDone]) => ({
      topic, progress, node, action, total, done, priorDone, version:primary.version,
      status:completed ? '已完成' : '正常', prev:completed ? '已完成' : '正常'
    }));
    if (code === 'A') additions.push({
      topic:primary.topic, version:'V2.4', status:'正常', prev:'正常',
      node:'6/22 功放标定复核', progress:'完成扬声器校准样本采集，下一版继续验证不同音量下的表现。',
      action:'音频测试负责人复核三组标定参数。', total:4, done:2, priorDone:1
    });
    const seeds = [...vehicle.versions, ...additions];
    const sharedSeeds = seeds.filter(seed => seed.shared);
    const versions = seeds.map((seed, vi) => {
      const {topic, version} = seed;
      const requirements = Array.from({length:seed.total - Number(Boolean(seed.shared))}, (_, ri) => ({
        id:`REQ-${code}${vi + 1}-${String(ri + 1).padStart(2, '0')}`,
        title:topic + ' · ' + steps[ri],
        status:ri < (week ? seed.priorDone : seed.done) ? '已验收' : '待验收',
        source:'Meego',
        space:'模拟需求空间',
        business:'智能汽车',
        project:name,
        specialties:[topic],
        versions:[version]
      }));
      const items = [...requirements];
      const highlight = vi === 0 ? seed.highlight ?? '' : '';
      if (seed.shared) {
        items.unshift({
          id:`REQ-${code}1-01`,
          title:primary.topic + ' · ' + steps[0],
          status:(week ? primary.priorDone : primary.done) > 0 ? '已验收' : '待验收',
          source:'Meego',
          space:'模拟需求空间',
          business:'智能汽车',
          project:name,
          specialties:[primary.topic, topic],
          versions:[primary.version, version]
        });
      } else if (vi === 0 && sharedSeeds.length) {
        items[0].specialties.push(...sharedSeeds.map(other => other.topic));
        items[0].versions.push(...sharedSeeds.map(other => other.version));
      }
      const highlightRequirements = highlight ? items.slice(0, 3).map(row => row.id) : [];
      const deduped = unique(highlight ? [...items, ...items.slice(0, 3)] : items);
      const branch = `release/${code.toLowerCase()}/${version.toLowerCase()}`;
      const defect = week ? '' : seed.defect ?? '';
      const merged = week ? '' : seed.merged ?? '';
      const mergeBranch = merged ? seed.mergeBranch ?? branch : '';
      const v = {
        topic, version, prev:'', status:week ? seed.prev : seed.status,
        node:week ? seed.priorNode ?? seed.node : seed.node, change:week ? '' : seed.change ?? '',
        owner:seed.owner||'', due:seed.due||'',
        decision:week ? '' : seed.decision ?? '',
        progress:week ? `${topic}截至本周完成 ${countDone(deduped)} 条需求验收，继续跟进下一个节点。` : seed.progress,
        impact:week ? seed.priorImpact ?? '' : seed.impact ?? '', action:week ? seed.priorAction ?? '' : seed.action ?? '',
        branch, ddl:seed.ddl ?? '2026-06-12 18:00', merged, mergeBranch, defect,
        defectId:defect ? `BUG-${code}${vi + 1}-01` : '',
        report:week ? `${topic}子项：继续推进验收和联调准备。` : seed.report ?? seed.progress,
        highlight, highlightRequirements, requirements:deduped, total:deduped.length, done:countDone(deduped),
        issues:[], mergeCandidates:merged ? [{branch:mergeBranch, time:merged}] : []
      };
      if (defect && !mergeStatus(v, week).startsWith('按期合入')) v.issues.push(mergeStatus(v, week));
      return v;
    });
    const records = unique(versions.flatMap(v => v.requirements));
    const byTopic = new Map();
    for (const v of versions) {
      if (!byTopic.has(v.topic)) byTopic.set(v.topic, {name:v.topic, versions:[]});
      byTopic.get(v.topic).versions.push(v);
    }
    const specialties = [...byTopic.values()];
    const project = {name, stage:vehicle.stage, milestones:milestones[index], specialties, versions, override:'', total:records.length, done:countDone(records)};
    project.status = light(project);
    return project;
  });
  return syncBaseline(rows, previous);
}
