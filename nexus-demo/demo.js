// Hand-authored fictional portfolio. This page makes no requests and holds no persistent state.
(() => {
  'use strict';

  const projects = ['纸舟展台', '星图导览', '回声工坊'];
  const stages = ['待开始', '进行中', '待验收', '已验收'];
  const roles = {
    '经营班子': '看各项目的交付结果和风险，把关注点放在需要决策的地方。',
    'PMO 总监': '看各项目还有多少工作，以及受阻事项集中在哪里。',
    'PMO': '沿交付链跟踪验收队列、风险和下一步动作。',
    '项目经理': '按交付件查看负责小组、当前节点和影响进度的事项。',
    '资源负责人': '比较各小组尚未验收的工作量和受阻工作量，单位为模拟工作点。',
    '一线执行': '查看每项交付当前能做的下一步，以及由哪个小组负责。',
    '外部协同方': '只显示模拟协同交付件。送验后，验收结果会同步到项目总览。',
  };
  // Each row: project, deliverable, team, work points, stage index, open issue.
  const seed = [
    [0, '展位导向试样', '制作组', 3, 1, '等待色卡确认'],
    [0, '互动说明卡', '内容组', 2, 2, ''],
    [0, '展架连接件', '协作组', 4, 1, '等待样件到场'],
    [0, '桌面布局稿', '设计组', 2, 3, ''],
    [1, '路线索引页', '设计组', 3, 2, ''],
    [1, '导览短文', '内容组', 2, 1, ''],
    [1, '标识样板', '协作组', 3, 0, ''],
    [1, '站点清单', '制作组', 1, 3, ''],
    [2, '试听面板', '制作组', 5, 1, '等待插槽尺寸'],
    [2, '音色标签', '内容组', 2, 0, ''],
    [2, '接口试件', '协作组', 3, 2, ''],
    [2, '陈列草图', '设计组', 2, 3, ''],
  ];
  const start = () => seed.map(([project, name, team, points, stage, issue]) =>
    ({project: projects[project], name, team, points, stage, issue}));
  let work = start();
  const node = id => document.getElementById(id);
  const role = node('role-select');
  const project = node('project-select');
  const element = (tag, value) => {
    const result = document.createElement(tag);
    if (value !== undefined) result.textContent = value;
    return result;
  };
  function addOption(select, value, label = value) {
    const option = element('option', label);
    option.value = value;
    select.append(option);
  }
  Object.keys(roles).forEach(name => addOption(role, name));
  addOption(project, '', '全部项目');
  projects.forEach(name => addOption(project, name));

  const inScope = () => work.filter(item =>
    (!project.value || item.project === project.value) &&
    (role.value !== '外部协同方' || item.team === '协作组'));
  const count = (items, condition) => items.filter(condition).length;
  const points = items => items.reduce((total, item) => total + item.points, 0);
  const open = item => item.stage < 3;
  const done = item => item.stage === 3;
  const risk = item => Boolean(item.issue);
  const waiting = item => item.stage === 2;
  const next = item => item.issue ? '解除阻碍：' + item.issue :
    ['开始制作', '完成并送验', '确认验收', '交付完成'][item.stage];

  function render() {
    const chosen = role.value;
    const items = inScope();
    const scopeProjects = [...new Set(items.map(item => item.project))];
    const teams = [...new Set(items.map(item => item.team))];
    const accepted = count(items, done), queue = count(items, waiting), risks = count(items, risk);
    const remaining = items.filter(open);
    let metrics, title, columns, rows;
    const riskMetric = ['未解风险', risks, '有明确阻碍的交付件'];
    const reviewMetric = ['等待验收', queue, '已送验、待确认'];
    const progressMetric = ['已验收', accepted + ' / ' + items.length, '按交付件数统计'];
    const source = item => item.project + ' · ' + item.name;

    switch (chosen) {
      case '经营班子':
      case 'PMO 总监': {
        const executive = chosen === '经营班子';
        metrics = executive
          ? [['项目数', scopeProjects.length, '当前筛选范围'], progressMetric, riskMetric]
          : [['待交付工作点', points(remaining), '含待验收工作'], reviewMetric, riskMetric];
        title = executive ? '项目交付概览' : '项目组合与交付负荷';
        columns = executive ? ['项目', '验收进度', '未解风险', '待验收'] : ['项目', '剩余工作点', '受阻工作点', '待验收'];
        rows = scopeProjects.map(name => {
          const group = items.filter(item => item.project === name);
          return [name, executive ? count(group, done) + ' / ' + group.length : points(group.filter(open)),
            executive ? count(group, risk) : points(group.filter(risk)), count(group, waiting)];
        });
        break;
      }
      case '资源负责人':
        metrics = [['参与小组', teams.length, '当前项目范围'], ['待交付工作点', points(remaining), '估算值，不代表工时'],
          ['受阻工作点', points(items.filter(risk)), '包含在待交付工作点中']];
        title = '各小组工作分布';
        columns = ['小组', '未验收件数', '待交付工作点', '受阻工作点'];
        rows = teams.map(name => {
          const group = items.filter(item => item.team === name);
          return [name, count(group, open), points(group.filter(open)), points(group.filter(risk))];
        });
        break;
      case 'PMO':
        metrics = [reviewMetric, riskMetric, progressMetric];
        title = '需要跟进的交付件';
        columns = ['项目 · 交付件', '负责小组', '阶段', '跟进动作'];
        rows = remaining.slice().sort((a, b) => Number(risk(b)) - Number(risk(a)) || b.stage - a.stage)
          .map(item => [source(item), item.team, stages[item.stage], next(item)]);
        break;
      case '项目经理':
      case '一线执行':
      case '外部协同方': {
        const partner = chosen === '外部协同方', executor = chosen === '一线执行';
        metrics = executor
          ? [['可推进事项', count(remaining, item => !risk(item) && item.stage < 2), '尚未送验、无阻碍'], reviewMetric, riskMetric]
          : [progressMetric, reviewMetric, riskMetric];
        title = partner ? '协同交付与回执' : executor ? '执行清单' : '项目交付跟踪';
        columns = ['项目 · 交付件', partner ? '工作点' : '负责小组', '阶段', '下一步'];
        rows = items.map(item => [source(item), partner ? item.points : item.team, stages[item.stage], next(item)]);
        break;
      }
    }
    node('role-note').textContent = roles[chosen];
    node('kpis').replaceChildren(...metrics.map(([label, value, context]) => {
      const card = element('article');
      card.className = 'kpi';
      card.append(element('span', label), element('strong', value), element('small', context));
      return card;
    }));
    node('table-title').textContent = title;
    const header = node('table-head');
    const headRow = header.tagName === 'TR' ? header : element('tr');
    headRow.replaceChildren(...columns.map(label => {
      const cell = element('th', label);
      cell.scope = 'col';
      return cell;
    }));
    if (headRow !== header) header.replaceChildren(headRow);
    const makeRow = cells => {
      const row = element('tr');
      row.append(...cells.map(value => element('td', value)));
      return row;
    };
    const body = node('table-body');
    body.replaceChildren(...rows.map(makeRow));
    if (!rows.length) {
      const row = makeRow(['当前范围内的交付件均已验收。']);
      row.firstElementChild.colSpan = columns.length;
      body.append(row);
    }
    node('advance').disabled = !remaining.length;
  }
  function announceScope() {
    render();
    node('event').textContent = node('advance').disabled
      ? '当前范围的模拟已结束。可以重置，或切换到其他范围。'
      : '当前范围：' + (project.value || '全部项目') + ' · ' + role.value + '。点击推进，观察同一事件在不同角色下的影响。';
  }
  node('advance').addEventListener('click', () => {
    const items = inScope();
    const item = items.find(risk) || items.find(waiting) || items.find(open);
    if (!item) return;
    let change;
    if (item.issue) {
      change = '已解除阻碍「' + item.issue + '」';
      item.issue = '';
    } else {
      item.stage++;
      change = '已从「' + stages[item.stage - 1] + '」进入「' + stages[item.stage] + '」';
    }
    render();
    node('event').textContent = item.project + ' · ' + item.name + '：' + change + '。' +
      (node('advance').disabled ? '当前范围的模拟已结束，可重置重试。' : '相关角色的指标已同步更新。');
  });
  node('reset').addEventListener('click', () => {
    work = start();
    render();
    node('event').textContent = '全部模拟项目已恢复至初始状态，当前角色和项目筛选保持不变。';
  });
  role.addEventListener('change', announceScope);
  project.addEventListener('change', announceScope);
  announceScope();
})();
