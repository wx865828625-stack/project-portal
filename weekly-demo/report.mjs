import {light, reasons, weeks, mergeStatus} from './engine.mjs';

const columns = ['车型/项目','健康度','当前阶段/关键节点','本周状态变化','本周重点汇报'];
const label = v => v.topic+' '+v.version;
const clean = value => String(value??'').replaceAll('|','／').replace(/\s+/g,' ').trim();
const tableRow = cells => '| '+cells.map(cell=>(Array.isArray(cell)?cell:[cell]).map(clean).join('<br>')).join(' | ')+' |';
const headers = titles => [tableRow(titles),tableRow(titles.map(()=>'---'))];
const flagged = v => ['风险','关注','待确认'].includes(v.status);
const priority = v => reasons(v).length || flagged(v) || v.issues.length || v.note || v.highlight;
const transition = v => v.prev && v.prev!==v.status ? v.prev+' → '+v.status : '';
const joinFacts = parts => parts.filter(Boolean).map(s=>s.replace(/[。；]+$/,'')).join('；');
const mergeResult = (v,week) => v.assigned==='none'?'仅计入车型，不计入版本':
  v.assigned==='yes'?'经核对归入版本':mergeStatus(v,week);

// A version that keeps the light red may differ from the one requiring a decision.
function overviewCells(p) {
  const status=light(p), why=reasons(p);
  const key=p.versions.filter(v=>reasons(v).length || flagged(v));
  const changes=[];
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
  const records=dates.map((d,i)=>['RC','FC','SR','SOP'][i]+' · '+d);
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
  add('本周重点风险/障碍',facts(v=>joinFacts([
    v.impact || (flagged(v)?v.progress:''),
    v.defect && v.defectId+' '+v.defect+'；'+mergeResult(v,week),
    v.issues.length && !v.confirmed && '待核对：请确认修复是否进入验收包'
  ])));
  add('差异化/验收/专项进展',facts(v=>v.progress));
  add('重要版本进展',facts(v=>(transition(v)||v.status)+' · 需求已验收 '+v.done+'/'+v.total+' · '+v.node));
  const next=Date.parse(weeks[week].end);
  const plans=[];
  for(const v of p.versions){
    const match=v.node.match(/^(\d{1,2})\/(\d{1,2})\s/);
    if(!match)continue;
    const distance=(Date.UTC(Number(weeks[week].end.slice(0,4)),+match[1]-1,+match[2])-next)/86400000;
    if(distance>0&&distance<=7)plans.push(label(v)+' · '+v.node);
  }
  add('下周关键工作',plans.length?plans:['未登记下周节点']);
  add('跟进措施',facts(v=>v.action));
  add('来源核对',facts(v=>{
    if(v.confirmed||!v.issues.length)return '';
    const result=mergeResult(v,week);
    const check=result.includes('分支')?'核实目标分支是否另有合入记录':
      result.includes('缺少')?'补充合入记录、分支和时间':'核实验收包清单与实际合入时间';
    return v.defectId+' · '+result+'，请人工'+check;
  }));
  add('其他专项',others.map(v=>label(v)+'（'+v.status+'） · '+v.done+'/'+v.total+' 已验收 · '+v.progress+' '+v.node+(v.action?' · '+v.action:'')));
  return rows.map(([key,items],i)=>tableRow([i===0?milestonesFor(p,week):'',key,items]));
}

export function buildReport(rows,week=0,refs=[]){
  const {start,end}=weeks[week];
  const lines=['# 多车型专项周报 ｜ '+start+' 至 '+end+'（模拟）',''];
  if(refs.length)lines.push('参考入口：'+refs.map(clean).join(' · ')+'（演示占位）','');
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
  const detail=titles.length===3;
  const body=rows.map((cells,i)=>{
    const entries=cells.map((cell,k)=>{
      const items=splitCell(cell);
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
  return '<div class="report-scroll"><table'+(detail?' class="detail-table"':'')+'><thead><tr>'+
    titles.map(t=>'<th scope="col">'+escapeText(t)+'</th>').join('')+'</tr></thead><tbody>'+body.join('')+'</tbody></table></div>';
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
      html.push('<'+h+'>'+escapeText(heading[2])+'</'+h+'>');
    }else if(line.startsWith('|')&&line.endsWith('|')&&/^\|(?:\s*:?-{3,}:?\s*\|)+$/.test(lines[i+1]||'')){
      const titles=tableCells(line),rows=[];
      i++;
      while(lines[i+1]?.startsWith('|')&&lines[i+1].endsWith('|')){
        const cells=tableCells(lines[i+1]);
        if(cells.length!==titles.length)break;
        rows.push(cells);i++;
      }
      html.push(previewTable(titles,rows));
    }else html.push('<p>'+escapeText(line)+'</p>');
  }
  return html.join('');
}
