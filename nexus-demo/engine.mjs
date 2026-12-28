const DAY = 86400000;
const finite = value => typeof value === 'number' && Number.isFinite(value);
const clamp = (value, min = 0, max = 100) => Math.min(max, Math.max(min, value));
const round = value => Math.round((Number.isFinite(value) ? value : 0) * 10) / 10;
const sum = (items, select) => items.reduce((total, item) => total + select(item), 0);
const date = value => Date.parse(value.length === 10 ? `${value}T00:00:00+08:00` : value);
const endOfDay = value => date(value.length === 10 ? `${value}T23:59:59+08:00` : value);
const dayString = value => new Date(value + 8 * 3600000).toISOString().slice(0, 10);
const overdue = (task, now) => task.progress < 100 && endOfDay(task.due) < now;
const weighted = (tasks, value) => {
  const weight = sum(tasks, task => task.plannedHours);
  return weight ? round(sum(tasks, task => value(task) * task.plannedHours) / weight) : 0;
};
const planAt = (task, now) => clamp((now - date(task.start)) / Math.max(DAY, endOfDay(task.due) - date(task.start)) * 100);
const financialKeys = ['budget','plannedBenefit','realizedBenefit','nonLaborCost','actualCost','budgetUsage'];
const withoutFinance = project => Object.fromEntries(Object.entries(project).filter(([key]) => !financialKeys.includes(key)));

/** Fixed six-week window begins on Monday of the snapshot's China calendar week. */
function weeksAt(now) {
  const chinaDay = new Date(now + 8 * 3600000);
  const monday = date(dayString(now)) - ((chinaDay.getUTCDay() + 6) % 7) * DAY;
  return Array.from({length:6}, (_, i) => ({start:monday + i * 7 * DAY,end:monday + (i + 1) * 7 * DAY - 1,label:dayString(monday + i * 7 * DAY).slice(5).replace('-', '/')}));
}

function taskHoursInWeek(task, week, now) {
  if (task.progress >= 100) return 0;
  const remaining = task.plannedHours * (100 - task.progress) / 100;
  const start = Math.max(date(task.start), date(dayString(now)));
  // Overdue work remains a real obligation and is re-forecast into the current week.
  const end = Math.max(endOfDay(task.due), start + DAY - 1);
  const overlap = Math.max(0, Math.min(end, week.end) - Math.max(start, week.start) + 1);
  return remaining * overlap / Math.max(DAY, end - start + 1);
}

function projectRollup(state, project, projectTasks, projectDeliverables, projectRisks, now) {
  const progress = weighted(projectTasks, task => task.progress);
  const plannedProgress = weighted(projectTasks, task => planAt(task, now));
  const open = projectRisks.filter(risk => risk.status !== 'resolved');
  const actualCost = Math.round(project.nonLaborCost + sum(projectTasks, task => task.actualHours * (state.teams.find(team => team.id === task.teamId)?.hourlyRate || 0)));
  const budgetUsage = project.budget ? round(actualCost / project.budget * 100) : 0;
  const overdueTasks = projectTasks.filter(task => overdue(task, now)).length;
  const blockedTasks = projectTasks.filter(task => task.blocked && task.progress < 100).length;
  const highRisks = open.filter(risk => risk.severity === 'high').length;
  const variance = round(progress - plannedProgress);
  const critical = highRisks > 0 || overdueTasks > 0 || budgetUsage > 100 || variance <= -20;
  const warning = blockedTasks > 0 || variance <= -10 || budgetUsage >= 90;
  // This is a rule-based forecast, not an actual milestone or a changed baseline.
  const delayDays = Math.max(0, ...projectTasks.filter(task => overdue(task, now)).map(task => Math.ceil((now - endOfDay(task.due)) / DAY)), ...open.map(risk => risk.impactDays || 0));
  const latestTask = Math.max(date(project.due), ...projectTasks.map(task => date(task.due)));
  return {...project,progress,plannedProgress,variance,actualCost,budgetUsage,openRisks:open.length,highRisks,overdueTasks,blockedTasks,acceptedDeliverables:projectDeliverables.filter(deliverable => deliverable.status === 'accepted').length,totalDeliverables:projectDeliverables.length,health:critical ? 'critical' : warning ? 'warning' : 'healthy',forecastDue:dayString(latestTask + delayDays * DAY)};
}

/**
 * One snapshot -> all views. Project metrics always use the complete project even
 * when tasks are narrowed to a person/team. Vendor scopes use only shared facts
 * and omit financial fields; real authorization still requires a backend.
 */
export function derive(state, filters = {}) {
  const now = date(state.now);
  const vendorScope = !!filters.vendorId;
  let tasks = state.tasks.filter(task => (!filters.projectId || task.projectId === filters.projectId) && (!filters.teamId || task.teamId === filters.teamId) && (!filters.personId || task.assigneeId === filters.personId) && (!vendorScope || (task.external && task.vendorId === filters.vendorId)));
  const taskIds = new Set(tasks.map(task => task.id));
  const scopedProjects = new Set(tasks.map(task => task.projectId));
  if (vendorScope && !filters.teamId && !filters.personId) {
    for (const deliverable of state.deliverables) {
      if (deliverable.external && deliverable.vendorId === filters.vendorId && (!filters.projectId || deliverable.projectId === filters.projectId)) scopedProjects.add(deliverable.projectId);
    }
  }
  if (!filters.teamId && !filters.personId && !vendorScope) for (const project of state.projects) if (!filters.projectId || project.id === filters.projectId) scopedProjects.add(project.id);
  const projectsBase = state.projects.filter(project => scopedProjects.has(project.id));
  const deliverables = state.deliverables.filter(deliverable => scopedProjects.has(deliverable.projectId) && (!vendorScope || (deliverable.external && deliverable.vendorId === filters.vendorId)) && (!(filters.teamId || filters.personId) || deliverable.taskIds.some(id => taskIds.has(id))));
  const risks = vendorScope ? [] : state.risks.filter(risk => scopedProjects.has(risk.projectId) && (!(filters.teamId || filters.personId) || !risk.taskId || taskIds.has(risk.taskId)));
  let projects = projectsBase.map(project => {
    const projectTasks = (vendorScope ? tasks : state.tasks).filter(task => task.projectId === project.id);
    const projectDeliverables = (vendorScope ? deliverables : state.deliverables).filter(deliverable => deliverable.projectId === project.id);
    const projectRisks = (vendorScope ? [] : state.risks).filter(risk => risk.projectId === project.id);
    const rollup = projectRollup(state, project, projectTasks, projectDeliverables, projectRisks, now);
    return vendorScope ? withoutFinance(rollup) : rollup;
  });
  const teamIds = new Set(tasks.map(task => task.teamId));
  const weeks = weeksAt(now);
  let teams = state.teams.filter(team => filters.teamId ? team.id === filters.teamId && teamIds.has(team.id) : teamIds.has(team.id)).map(team => {
    const teamTasks = tasks.filter(task => task.teamId === team.id);
    const weeklyLoads = weeks.map(week => {
      const demand = round(sum(teamTasks, task => taskHoursInWeek(task, week, now)));
      const capacity = team.weeklyCapacity;
      return {label:week.label,demand,capacity,utilization:capacity ? round(demand / capacity * 100) : 0};
    });
    return {...team,demandHours:weeklyLoads[0].demand,capacityHours:team.weeklyCapacity,utilization:weeklyLoads[0].utilization,weeklyLoads};
  });
  const peopleIds = new Set(tasks.map(task => task.assigneeId));
  const people = state.people.filter(person => peopleIds.has(person.id));
  const goalIds = new Set(projects.map(project => project.goalId));
  const goals = state.goals.filter(goal => goalIds.has(goal.id)).map(goal => {
    const linked = projects.filter(project => project.goalId === goal.id);
    const actual = vendorScope ? undefined : sum(linked, project => project.realizedBenefit);
    return {...goal,projectIds:linked.map(project => project.id),actual,achievement:actual == null ? undefined : round(actual / goal.target * 100)};
  });
  const allowedDeliverableIds = new Set(deliverables.map(deliverable => deliverable.id));
  const externalTypes = ['task.progress','task.block','deliverable.submit','deliverable.accept'];
  const events = state.events.filter(event => scopedProjects.has(event.projectId) && (!vendorScope || (externalTypes.includes(event.type) && ((event.taskId && taskIds.has(event.taskId)) || (event.deliverableId && allowedDeliverableIds.has(event.deliverableId)))))).map(event => vendorScope ? {...event,detail:event.type === 'task.progress' ? '对外协作任务进度已同步。' : event.type === 'task.block' ? '对外协作任务状态已同步。' : '对外交付物状态已同步。'} : event);
  const totalBudget = vendorScope ? undefined : sum(projects, project => project.budget);
  const actualCost = vendorScope ? undefined : sum(projects, project => project.actualCost);
  const acceptedDeliverables = deliverables.filter(deliverable => deliverable.status === 'accepted').length;
  const dueTasks = tasks.filter(task => endOfDay(task.due) <= now);
  const completedDueTasks = dueTasks.filter(task => task.progress === 100 && task.completedAt && date(task.completedAt) <= endOfDay(task.due)).length;
  const capacity = sum(teams, team => team.capacityHours);
  const metrics = {
    projectCount:projects.length,
    healthyProjects:projects.filter(project => project.health === 'healthy').length,
    warningProjects:projects.filter(project => project.health === 'warning').length,
    criticalProjects:projects.filter(project => project.health === 'critical').length,
    onTimeRate:dueTasks.length ? round(completedDueTasks / dueTasks.length * 100) : null,
    totalBudget,actualCost,budgetUsage:totalBudget ? round(actualCost / totalBudget * 100) : vendorScope ? undefined : 0,
    plannedBenefit:vendorScope ? undefined : sum(projects, project => project.plannedBenefit),
    realizedBenefit:vendorScope ? undefined : sum(projects, project => project.realizedBenefit),
    progress:weighted(tasks, task => task.progress),plannedProgress:weighted(tasks, task => planAt(task, now)),
    openRisks:risks.filter(risk => risk.status !== 'resolved').length,
    highRisks:risks.filter(risk => risk.status !== 'resolved' && risk.severity === 'high').length,
    overdueTasks:tasks.filter(task => overdue(task, now)).length,
    blockedTasks:tasks.filter(task => task.blocked && task.progress < 100).length,
    acceptedDeliverables,totalDeliverables:deliverables.length,acceptanceRate:deliverables.length ? round(acceptedDeliverables / deliverables.length * 100) : 0,
    completedTasks:tasks.filter(task => task.progress === 100).length,totalTasks:tasks.length,
    resourceUtilization:vendorScope ? undefined : capacity ? round(sum(teams, team => team.demandHours) / capacity * 100) : 0,
  };
  if (vendorScope) {
    tasks = tasks.map(({actualHours,plannedHours,...task}) => task);
    for (const goal of goals) { delete goal.target; delete goal.actual; delete goal.achievement; }
    teams = [];
  }
  return {projects,tasks,deliverables,risks,teams,people,goals,events,metrics};
}

function required(items, id, label) {
  const item = items.find(value => value.id === id);
  if (!item) throw new Error(`${label}不存在：${id || '空标识'}`);
  return item;
}

/** Every mutation is validated first and returns a new JSON-serializable state. */
export function applyEvent(state, event) {
  if (!event || typeof event !== 'object') throw new Error('事件不能为空');
  const next = structuredClone(state);
  const now = date(state.now);
  let projectId,taskId = null,deliverableId,actor = event.actor || '演示操作',title,detail;
  if (event.type === 'task.progress') {
    const task = required(next.tasks, event.taskId, '任务');
    if (!finite(event.progress) || event.progress < 0 || event.progress > 100) throw new Error('进度必须为 0 至 100 的数字');
    if (date(task.start) > now) throw new Error('尚未到计划开始时间，不能更新执行进度');
    if (task.blocked && event.progress > task.progress) throw new Error('请先解除任务阻塞再更新进度');
    if (event.progress > task.progress && task.dependencies.some(id => required(next.tasks,id,'前置任务').progress < 100)) throw new Error('前置任务尚未完成');
    const submitted = next.deliverables.some(deliverable => ['submitted','accepted'].includes(deliverable.status) && deliverable.taskIds.includes(task.id));
    if (submitted && event.progress < 100) throw new Error('已提交或已验收交付物的任务不能回退进度');
    if (task.progress === event.progress) throw new Error('进度未发生变化');
    const previous = task.progress;
    task.progress = round(event.progress);
    if (task.progress === 100) task.completedAt = state.now;
    else delete task.completedAt;
    // Progress is a completion assessment, not an actual-hours submission.
    projectId = task.projectId; taskId = task.id;
    title = `${task.name}：${previous}% → ${task.progress}%`;
    detail = '已更新统一任务事实；项目进度、资源剩余需求与角色看板重新计算，实际工时与收益不自动增加。';
  } else if (event.type === 'task.block') {
    const task = required(next.tasks, event.taskId, '任务');
    if (typeof event.blocked !== 'boolean') throw new Error('阻塞状态必须是布尔值');
    if (task.progress === 100 && event.blocked) throw new Error('已完成任务不能被阻塞');
    if (date(task.start) > now && event.blocked) throw new Error('尚未开始的任务不应登记执行阻塞');
    if (task.blocked === event.blocked) throw new Error('阻塞状态未发生变化');
    if (event.blocked && !(typeof event.reason === 'string' && event.reason.trim())) throw new Error('请填写阻塞原因');
    task.blocked = event.blocked;task.blocker = event.blocked ? event.reason.trim() : '';
    projectId = task.projectId;taskId = task.id;
    title = `${task.name}：${event.blocked ? '新增阻塞' : '阻塞已解除'}`;
    detail = event.blocked ? task.blocker : '任务恢复执行；关联风险仍需由风险责任人单独核验和关闭。';
  } else if (event.type === 'deliverable.submit' || event.type === 'deliverable.accept') {
    const deliverable = required(next.deliverables,event.deliverableId,'交付物');
    const linked = deliverable.taskIds.map(id => required(next.tasks,id,'关联任务'));
    if (!linked.length || linked.some(task => task.progress < 100 || task.blocked)) throw new Error('关联任务必须全部完成且无阻塞');
    if (event.type === 'deliverable.submit') {
      if (!['draft','rejected'].includes(deliverable.status)) throw new Error('仅草稿或被退回的交付物可提交');
      deliverable.status = 'submitted';
      title = `${deliverable.name}已提交验收`;
      detail = '进入待验收队列；不自动确认验收结果或收益。';
    } else {
      if (deliverable.status !== 'submitted') throw new Error('必须先提交交付物，再进行验收确认');
      deliverable.status = 'accepted'; deliverable.acceptedAt = state.now;
      title = `${deliverable.name}验收通过`;
      detail = '交付物验收计数已更新；收益须经业务另行核验确认。';
    }
    projectId = deliverable.projectId;deliverableId = deliverable.id;taskId = linked[0]?.id || null;
  } else if (event.type === 'risk.resolve') {
    const risk = required(next.risks,event.riskId,'风险');
    if (risk.status === 'resolved') throw new Error('风险已经关闭');
    if (risk.taskId && required(next.tasks,risk.taskId,'风险关联任务').blocked) throw new Error('风险关联任务仍有阻塞，请先解除并核验');
    risk.status = 'resolved'; risk.resolvedAt = state.now;
    projectId = risk.projectId;taskId = risk.taskId;
    title = `${risk.title}：风险已关闭`;
    detail = '风险责任人已确认缓解措施生效，健康度与规则预测重新计算。';
  } else if (event.type === 'benefit.realize') {
    const project = required(next.projects,event.projectId,'项目');
    if (!finite(event.amount) || event.amount <= 0) throw new Error('核验收益必须为大于零的金额');
    if (date(project.start) > now) throw new Error('未启动项目不能确认演示交付收益');
    if (!next.deliverables.some(deliverable => deliverable.projectId === project.id && deliverable.status === 'accepted')) throw new Error('至少有一项已验收交付物后才能确认交付收益');
    project.realizedBenefit = Math.round(project.realizedBenefit + event.amount);
    projectId = project.id; title = `${project.name}新增已核验收益`;
    detail = `本次确认 ${Math.round(event.amount).toLocaleString('zh-CN')} 元，累计 ${project.realizedBenefit.toLocaleString('zh-CN')} 元；独立于任务进度与验收率。`;
  } else throw new Error(`不支持的事件类型：${event.type || '空类型'}`);
  next.version = (state.version || 0) + 1;
  next.now = new Date(now + 1000).toISOString();
  next.events.unshift({id:`E${String(next.version).padStart(6,'0')}-${Date.parse(next.now)}`,at:next.now,type:event.type,title,detail,projectId,taskId,deliverableId,actor});
  next.events = next.events.slice(0,100);
  return next;
}

/** Deterministic, valid demo sequence; never performs acceptance or benefit recognition. */
export function simulateNext(state) {
  const candidates = [
    {type:'task.block',taskId:'T0203',blocked:false},
    {type:'task.progress',taskId:'T0203',progress:100},
    {type:'deliverable.submit',deliverableId:'D0202'},
    {type:'task.progress',taskId:'T0303',progress:100},
    {type:'task.block',taskId:'T0403',blocked:false},
    {type:'task.progress',taskId:'T0403',progress:100},
    {type:'task.progress',taskId:'T0503',progress:100},
    {type:'deliverable.submit',deliverableId:'D0502'},
    {type:'task.progress',taskId:'T0302',progress:90},
    {type:'task.progress',taskId:'T0202',progress:80},
  ];
  const index = state.simulationIndex || 0;
  for (let offset = 0; offset < candidates.length; offset++) {
    const current = (index + offset) % candidates.length;
    const event = {...candidates[current],actor:'实时演示'};
    if (event.type === 'task.progress' && state.tasks.find(task => task.id === event.taskId)?.progress >= event.progress) continue;
    try {const next = applyEvent(state,event);next.simulationIndex = current + 1;return {state:next,event:next.events[0]};} catch { /* a manual change may have already fulfilled this scenario */ }
  }
  const eligible = state.tasks.filter(task => date(task.start) <= date(state.now) && !task.blocked && task.progress < 100 && task.dependencies.every(id => state.tasks.find(item => item.id === id)?.progress === 100));
  if (eligible.length) {
    const task = eligible[0];
    const next = applyEvent(state,{type:'task.progress',taskId:task.id,progress:Math.min(100,task.progress + 5),actor:'实时演示'});
    next.simulationIndex = index + 1;
    return {state:next,event:next.events[0]};
  }
  // At a fully completed snapshot, heartbeat records freshness without inventing work.
  const next = structuredClone(state);
  next.version += 1;next.now = new Date(date(state.now) + 20000).toISOString();next.simulationIndex = index + 1;
  const event = {id:`H${next.version}`,at:next.now,type:'sync.heartbeat',title:'统一事实源已同步',detail:'当前无可推进演示任务，保持既有验收和收益事实。',projectId:state.projects.find(project => date(project.start) <= date(state.now))?.id || null,taskId:null,actor:'实时演示'};
  next.events.unshift(event);next.events = next.events.slice(0,100);
  return {state:next,event};
}

export function traceTask(state,taskId) {
  const task = required(state.tasks,taskId,'任务');
  const project = derive(state,{projectId:task.projectId}).projects[0];
  return {task:structuredClone(task),project,goal:structuredClone(state.goals.find(goal => goal.id === project.goalId)),deliverables:structuredClone(state.deliverables.filter(deliverable => deliverable.taskIds.includes(task.id))),risks:structuredClone(state.risks.filter(risk => risk.taskId === task.id)),team:structuredClone(state.teams.find(team => team.id === task.teamId)),person:structuredClone(state.people.find(person => person.id === task.assigneeId))};
}
