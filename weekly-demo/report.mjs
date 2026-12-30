import {light, reasons, weeks, mergeStatus, versionTotals, projects} from './engine.mjs';

const columns = ['车型/项目','健康度','当前阶段/关键节点','本周状态变化','本周重点汇报'];
const label = v => v.topic+' '+v.version;
const clean = value => String(value??'').replaceAll('|','／').replace(/\s+/g,' ').trim();
const tableRow = cells => '| '+cells.map(cell=>(Array.isArray(cell)?cell:[cell]).map(clean).join('<br>')).join(' | ')+' |';
const headers = titles => [tableRow(titles),tableRow(titles.map(()=>'---'))];
const flagged = v => ['风险','关注','待确认'].includes(v.status);
const priority = v => reasons(v).length || flagged(v) || v.defect || v.note || v.highlight;
const transition = v => v.prev && v.prev!==v.status ? v.prev+' → '+v.status : '';
const joinFacts = parts => parts.filter(Boolean).map(s=>s.replace(/[。；]+$/,'')).join('；');
const mergeResult = (v,week) => v.assigned==='none'?'仅计入车型，不计入版本':
  v.assigned==='yes'?'经核对归入版本':mergeStatus(v,week);

// Keep the standing reference pages separate from the dated weekly copy.
export const pinnedSections = ['车型项目计划全览','月度大事记','座舱验收计划','座舱TR评审','风险数据全览'];
const nodeNames=['RC','FC','SR','SOP'];
const shortDate=d=>d?.replace(/^\d{4}-0?(\d+)-0?(\d+)$/,'$1/$2');
const weekTitle=({start,end})=>{
  const monday=new Date(start);
  const year=new Date(Date.parse(start)+3*86400000).getUTCFullYear();
  const n=Math.ceil(((monday-Date.UTC(year,0,1))/86400000+4)/7);
  return end.replaceAll('-','/')+'-W'+String(n).padStart(2,'0');
};
const linkRef=(text,id)=>'['+text+'](#weekly-'+id+')';
const riskOpen=v=>flagged(v)||(!v.confirmed&&v.issues.length>0);
const lateRisk=(v,end)=>v.due && v.due<end;
const riskFacts=(v,end)=>joinFacts([
  '影响：'+(v.impact || '待补充'),
  '措施：'+(v.action || '待补充'),
  '责任人：'+(v.owner || '待补充'),
  '期限：'+(shortDate(v.due)||'待补充')+(lateRisk(v,end)?'（超期未关闭）':''),
  v.decision && '请决策：'+v.decision
]);
function standingPages(rows,week,sections,baseline){
  const {start,end}=weeks[week], month=Number(end.slice(5,7));
  const output=[],enabled=i=>sections.includes(pinnedSections[i]);
  const title=i=>i===1?month+'月大事记':pinnedSections[i];
  const entries=rows.flatMap(p=>p.versions.map(v=>({p,v})));
  const plan=rows.flatMap(p=>p.milestones.map((date,i)=>({date,p,name:nodeNames[i]})))
    .sort((a,b)=>a.date.localeCompare(b.date));
  const schedule=entries.flatMap(({p,v})=>{
    const match=v.node.match(/^(\d+)\/(\d+)\s+(.+)/);
    if(!match)return [];
    return [{p,v,date:end.slice(0,5)+match[1].padStart(2,'0')+'-'+match[2].padStart(2,'0'),event:match[3]}];
  }).sort((a,b)=>a.date.localeCompare(b.date));
  const acceptance=schedule.filter(t=>!/评审|走查/.test(t.event)&&/验收|复测|复验|验证|回归/.test(t.event));
  const reviews=schedule.filter(t=>/评审|走查/.test(t.event));
  const open=entries.filter(({v})=>riskOpen(v));
  const late=open.filter(({v})=>lateRisk(v,end));
  const links=[];
  if(enabled(0))links.push(linkRef('全车型版本进展','plan'));
  if(enabled(1))links.push(linkRef('版本日历','month'));
  if(links.length)output.push('版本信息：'+links.join('　｜　'));
  if(enabled(2))output.push('验收日历：'+linkRef('座舱验收计划','acceptance'));
  output.push('项目状态：OnTrack 正常 · 符合预期　｜　Warning 关注 · 可能偏离预期　｜　OffTrack 风险 · 严重偏离预期　｜　已完成 · 阶段收尾');
  output.push('存档：'+weeks.map((w,i)=>i===week?weekTitle(w)+'（本期）':linkRef(weekTitle(w),'archive-'+i)).join('　／　'),'');
  const indexLinks=[3,4].flatMap(i=>enabled(i)?[linkRef(title(i),i===3?'review':'risks')]:[]);
  output.push('本期导航：'+[...indexLinks,linkRef('项目组合总览','portfolio'),linkRef('汇报区','meeting'),linkRef('飞阅区','reading')].join('　｜　'),'');
  if(pinnedSections.some((_,i)=>enabled(i)))output.push('# 座舱项目信息全览（置顶）','');
  const section=i=>output.push('## '+title(i),'');
  const dataTable=(titles,records)=>output.push(...headers(titles),...records.map(tableRow),'');
  if(enabled(0)){
    section(0);
    const count=s=>rows.filter(p=>light(p)===s).length;
    output.push(rows.length+' 个车型项目　·　'+['正常','关注','风险','已完成','待确认'].filter(count).map(s=>s+' '+count(s)).join('　/　'),'');
    dataTable(['车型','当前阶段','RC','FC','SR','SOP','需求已验收'],rows.map(p=>
      [p.name+' · '+light(p),p.stage,...p.milestones.map(shortDate),p.done+'/'+p.total]));
  }
  if(enabled(1)){
    section(1);
    const events=new Map();
    const register=(date,event)=>{
      if(!date.startsWith(end.slice(0,7)))return;
      if(!events.has(date))events.set(date,[]);
      events.get(date).push(event);
    };
    for(const item of plan)register(item.date,item.p.name+' '+item.name);
    for(const {p,v,date,event} of schedule){
      if(v.decision||v.change||/验收|评审/.test(event))register(date,p.name+' '+v.version+' '+event);
    }
    for(const {p,v} of entries){
      const deadline=v.decision?.match(/^(\d{1,2})\/(\d{1,2})/);
      if(deadline)register(end.slice(0,5)+deadline[1].padStart(2,'0')+'-'+deadline[2].padStart(2,'0'),p.name+' '+v.version+' '+v.topic+'决策截止');
    }
    const dates=[...events].sort(([a],[b])=>a.localeCompare(b));
    if(dates.length)dataTable(['日期','重点事项','与本期关系'],dates.map(([d,items])=>[shortDate(d),items,d<start?'前期':d<=end?'本周':'计划']));
    else output.push('本月暂无登记事项。','');
  }
  const scheduleRows=(items,what)=>{
    if(!items.length)return output.push('暂无已登记的'+what+'。','');
    dataTable(['计划日期','车型 / 版本',what,'准备情况'],items.map(({p,v,date,event})=>
      [shortDate(date),p.name+' '+v.version,v.topic+' · '+event,v.change||v.impact||v.progress]));
  };
  if(enabled(2)){
    section(2);
    scheduleRows(acceptance,'验收与验证安排');
  }
  if(enabled(3)){
    section(3);
    output.push('重点项目规划 TR 评审情况（按评审日期排序）','');
    if(reviews.length)dataTable(['计划量产','车型 / 版本','评审日期','评审内容与准备情况'],reviews.map(({p,v,date,event})=>
      [p.milestones[3],p.name+' '+v.version,shortDate(date),[event,v.impact||v.progress]]));
    else output.push('暂无已登记的技术评审。','');
  }
  if(enabled(4)){
    section(4);
    const priorRows=new Map((baseline||[]).map(p=>[p.name,p]));
    const previous=rows.length && rows.every(p=>priorRows.has(p.name))
      ?rows.flatMap(p=>priorRows.get(p.name).versions.filter(riskOpen)):null;
    const delta=previous!=null?open.length-previous.length:null;
    const comparison=delta===null?'无上周基线':delta===0?'比上周无变化':'比上周'+(delta>0?'增加':'减少')+Math.abs(delta)+' 项';
    output.push('风险总数 '+open.length+' 项，'+comparison+'。','超期未关闭风险 '+late.length+' 项'+(late.length?'：'+late.map(({p,v})=>p.name+' '+v.topic).join('、'):'')+'。','');
    if(open.length)dataTable(['车型 / 版本','风险与影响','责任人','关闭期限','措施与进展'],
      [...open].sort((a,b)=>(a.v.due||'待').localeCompare(b.v.due||'待')).map(({p,v})=>
        [p.name+' '+v.version,[v.topic,v.impact||v.progress],v.owner||'待补充',shortDate(v.due)||'待补充',
          [lateRisk(v,end)?'超期未关闭':'跟进中',v.action||'待补充',v.decision||'']]));
    output.push('统计口径：按车型、专项和版本统计未关闭的关注、风险及异常合入项。同一项只计一次；按期合入但未核对验收包的缺陷单独核对。','');
  }
  return output;
}

// A version that keeps the light red may differ from the one requiring a decision.
function overviewCells(p) {
  const status=light(p), why=reasons(p);
  const key=p.versions.filter(v=>reasons(v).length || flagged(v));
  const changes=[];
  if(transition({prev:p.prev,status}))changes.push('项目健康度：'+p.prev+' → '+status);
  if(p.override)changes.push('项目经理核定：'+status);
  for(const v of key){
    const update=[];
    if(transition(v))update.push(transition(v));
    if(v.change)update.push(v.change);
    if(flagged(v))update.push(v.impact||v.progress);
    else if(!v.change)update.push(v.progress);
    if(v.decision)update.push('待决策：'+v.decision);
    changes.push(label(v)+'：'+joinFacts(update));
  }
  if(!p.prev)changes.push('无上周基线');
  if(!key.length){
    const first=p.versions[0];
    changes.push(first.topic+'：'+first.progress);
    key.push(first);
  }
  if(p.lastWeekDone!=null && p.done!==p.lastWeekDone){
    changes.push('需求验收：'+p.lastWeekDone+' → '+p.done+' 条（共 '+p.total+' 条）');
  }
  return [p.name,status,[p.stage,...new Set(key.map(v=>v.version+' · '+v.node))],changes,why.length?'是':'否'];
}

function milestonesFor(p,week){
  const dates=p.milestones;
  const end=weeks[week].end;
  const sop=dates[3];
  const days=(Date.parse(sop)-Date.parse(end))/86400000;
  const records=dates.map((d,i)=>nodeNames[i]+' · '+d);
  return [p.name,light(p),p.stage,'里程碑（模拟）',...records,days>0?'距计划量产 '+days+' 天':days===0?'本日计划量产':'已量产',
    '需求已验收 '+p.done+'/'+p.total+'（去重）'];
}

function detailRows(p,week) {
  const focus=p.versions.filter(priority);
  if(!focus.length)focus.push(p.versions[0]);
  const others=p.versions.filter(v=>!focus.includes(v));
  const rows=[];
  const add=(category,items)=>{if(items.length)rows.push([category,items])};
  const facts=fn=>focus.flatMap(v=>{const info=fn(v);return info?[label(v)+'：'+info]:[]});
  add('重要信息',[
    ...facts(v=>v.decision && '待决策：'+v.decision),
    ...facts(v=>v.change),
    ...facts(v=>v.note && '项目经理补充：'+v.note),
    ...facts(v=>v.highlight)
  ]);
  add('本周重点风险/障碍',facts(v=>riskOpen(v) && riskFacts(v,weeks[week].end)));
  add('差异化/验收/专项进展',facts(v=>v.progress));
  add('重要版本进展',versionTotals(p).map(({version,done,total})=>{
    const members=p.versions.filter(v=>v.version===version);
    const defects=members.filter(v=>v.defect&&v.assigned!=='none');
    const onTime=defects.filter(v=>mergeStatus(v,week).startsWith('按期合入')).length;
    const summary=[version+' · 整版需求已验收 '+done+'/'+total+'（版内去重）'];
    if(defects.length)summary.push('关联缺陷 '+defects.length+' 项，按期合入 '+onTime+' 项');
    if(!members.every(v=>v.status==='已完成'))summary.push('整版测试结论待补充');
    return summary.join('；')+'；专项明细：'+members.map(v=>
      v.topic+' '+v.done+'/'+v.total+' · '+(transition(v)||v.status)+' · '+v.node).join('；');
  }));
  const next=Date.parse(weeks[week].end);
  const plans=[];
  for(const v of p.versions){
    const match=v.node.match(/^(\d{1,2})\/(\d{1,2})\s/);
    if(!match)continue;
    const distance=(Date.UTC(Number(weeks[week].end.slice(0,4)),+match[1]-1,+match[2])-next)/86400000;
    if(distance>0&&distance<=7)plans.push(label(v)+' · '+v.node);
  }
  add('下周关键工作',plans.length?plans:['未登记下周节点']);
  add('跟进措施',facts(v=>!riskOpen(v)&&v.action));
  add('来源核对',facts(v=>{
    if(!v.defect)return '';
    const result=mergeResult(v,week);
    if(v.confirmed)return v.defectId+' · '+result+' · '+(v.note||'核对依据待补充');
    if(result.startsWith('按期合入'))return v.defectId+' · '+result+'，请核实验收包清单。';
    const check=result.includes('分支')?'核实目标分支是否另有合入记录':
      result.includes('缺少')?'补充合入记录、分支和时间':'核实验收包清单与实际合入时间';
    return v.defectId+' · '+result+'，请人工'+check;
  }));
  add('其他专项',others.map(v=>label(v)+'（'+v.status+'） · '+v.done+'/'+v.total+' 已验收 · '+v.progress+' '+v.node+(v.action?' · '+v.action:'')));
  return rows.map(([key,items],i)=>tableRow([i===0?milestonesFor(p,week):'',key,items]));
}

export function buildReport(rows,week=0,refs=pinnedSections,options={}){
  const {start,end,cutoff}=weeks[week];
  const baseline=Object.hasOwn(options,'previous')?options.previous:(weeks[week+1]?projects(week+1):null);
  const lines=standingPages(rows,week,refs,baseline);
  const all=rows.flatMap(p=>p.versions.map(v=>({p,v})));
  const submitted=new Set(all.filter(({v})=>v.report?.trim()).map(({p,v})=>p.name+' / '+v.topic));
  const expected=new Set(all.map(({p,v})=>p.name+' / '+v.topic));
  const missing=[...expected].filter(name=>!submitted.has(name));
  const unmatched=all.filter(({v})=>!v.version||!v.topic);
  const checks=all.filter(({v})=>v.defect&&!v.confirmed);
  const names=entries=>entries.map(({p,v})=>p.name+' '+label(v)).join('、');
  const models=options.sources||['Meego','Jira','飞书文档','GitLab','版本台账'];
  const generated=options.generated || new Date().toLocaleString('sv-SE',{timeZone:'Asia/Shanghai'});
  lines.push('# '+weekTitle(weeks[week])+' ｜ 多车型专项周报（模拟）','',
    '统计周期：'+start+' 至 '+end+'　｜　统计截止：'+cutoff+'（北京时间）',
    '生成时间：'+generated+'（北京时间）',
    '材料来源：'+['需求','缺陷','子项周报','代码合入','版本计划'].map((k,i)=>k+' · '+clean(models[i])).join('　｜　')+'（模拟）',
    '来源校验：专项周报已收 '+submitted.size+'/'+expected.size+
      (missing.length?'，缺报：'+missing.join('、'):'')+'；未匹配专项或版本 '+unmatched.length+' 项'+(unmatched.length?'：'+names(unmatched):'')+
      '；合入异常待核对 '+checks.filter(({v})=>v.issues.length).length+' 项，按期合入待核对验收包 '+checks.filter(({v})=>!v.issues.length).length+' 项。',
    '本周重点：'+rows.filter(p=>reasons(p).length).length+' 个项目会上汇报，'+all.filter(({v})=>v.decision).length+' 项待决策，'+all.filter(({v})=>v.change).length+' 项节点变化。','');
  lines.push('## 一、项目组合总览','',...headers(columns));
  for(const p of rows)lines.push(tableRow(overviewCells(p)));
  for(const meeting of [true,false]){
    lines.push('',meeting?'## 二、项目汇报区':'## 三、项目飞阅区','');
    const members=rows.filter(p=>!!reasons(p).length===meeting);
    if(!members.length)lines.push('本周无项目。');
    for(const p of members){
      lines.push(...headers(['车型与里程碑','汇报栏目','具体内容']),...detailRows(p,week),'');
    }
  }
  return lines.join('\n');
}

// Only report headings, plain text and pipe tables are supported. Never trust edited HTML.
const escapeText=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  .replaceAll('"','&quot;').replaceAll("'","&#39;");
const splitCell=s=>s.split(/<br\s*\/?>/i).map(escapeText);
const tableCells=line=>line.slice(1,-1).split('|').map(c=>c.trim());
const badges={'正常':'green','风险':'red','关注':'amber','已完成':'done'};
const badge=t=>Object.hasOwn(badges,t)?'<span class="pill '+badges[t]+'">'+t+'</span>':t;
function listHtml(items){
  return '<ul>'+items.map(t=>'<li>'+t+'</li>').join('')+'</ul>';
}
function previewTable(titles,rows){
  const detail=titles.length===3&&titles[1]==='汇报栏目';
  const overview=titles[0]===columns[0]&&titles.length===5;
  const body=rows.map((cells,i)=>{
    const entries=cells.map((cell,k)=>{
      const items=splitCell(cell);
      if(!detail&&!overview){
        if(k===0&&titles[0]==='车型'){
          const [name,status]=items[0].split(' · ');
          return '<td>'+name+' '+badge(status||'')+'</td>';
        }
        return '<td>'+items.join('<br>')+'</td>';
      }
      if(!detail){
        if(k===1)return '<td>'+badge(items[0])+items.slice(1).map(s=>'<br>'+s).join('')+'</td>';
        if(k===4)return '<td><span class="meeting-flag '+(cell==='是'?'yes':'')+'">'+items.join('<br>')+'</span></td>';
        return '<td>'+items.join('<br>')+'</td>';
      }
      if(k===0){
        if(!cell&&i)return '';
        let span=1;
        while(i+span<rows.length&&!rows[i+span][0])span++;
        return '<td rowspan="'+span+'"><h3>'+items[0]+'</h3>'+badge(items[1]||'')+listHtml(items.slice(2))+'</td>';
      }
      if(k===1)return '<th scope="row">'+items.join('<br>')+'</th>';
      const content=listHtml(items);
      return '<td>'+(cells[1]==='其他专项'?'<details><summary>其他专项进展（'+items.length+' 条）</summary>'+content+'</details>':content)+'</td>';
    });
    return '<tr>'+entries.join('')+'</tr>';
  });
  return '<div class="report-scroll"><table'+(detail?' class="detail-table"':overview?' class="portfolio-table"':' class="pin-table"')+'><thead><tr>'+
    titles.map(t=>'<th scope="col">'+escapeText(t)+'</th>').join('')+'</tr></thead><tbody>'+body.join('')+'</tbody></table></div>';
}

const anchorNames=new Map([...pinnedSections,'一、项目组合总览','二、项目汇报区','三、项目飞阅区'].map((s,i)=>
  [s,['plan','month','acceptance','review','risks','portfolio','meeting','reading'][i]]));
function reportParagraph(line){
  const content=escapeText(line).replace(/\[([^\]]+)\]\(#weekly-([a-z-]+|archive-\d+)\)/g,
    (_,name,id)=>'<a href="#weekly-'+id+'">'+name+'</a>');
  const type=/^(版本信息|验收日历|项目状态|本期导航|存档)：/.test(line)?'reference-line':
    /^(风险总数|超期未关闭风险)/.test(line)?'risk-summary':
    /^(统计周期|生成时间|材料来源|来源校验|本周重点)：/.test(line)?'week-info':'';
  return '<p'+(type?' class="'+type+'"':'')+'>'+content+'</p>';
}
export function renderPreview(markdown){
  const lines=markdown.split(/\r?\n/).map(s=>s.trim());
  const html=[];
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    if(!line)continue;
    const heading=line.match(/^(#{1,4})\s+(.+)/);
    if(heading){
      const h='h'+heading[1].length;
      const id=anchorNames.get(heading[2].replace(/^\d+月/,'月度'));
      html.push('<'+h+(id?' id="weekly-'+id+'"':'')+'>'+escapeText(heading[2])+'</'+h+'>');
    }else if(line.startsWith('|')&&line.endsWith('|')&&/^\|(?:\s*:?-{3,}:?\s*\|)+$/.test(lines[i+1]||'')){
      const titles=tableCells(line),rows=[];
      i++;
      while(lines[i+1]?.startsWith('|')&&lines[i+1].endsWith('|')){
        const cells=tableCells(lines[i+1]);
        if(cells.length!==titles.length)break;
        rows.push(cells);i++;
      }
      html.push(previewTable(titles,rows));
    }else html.push(reportParagraph(line));
  }
  return html.join('');
}
