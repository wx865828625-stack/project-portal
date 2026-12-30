import {weeks,projects,syncBaseline,light,reasons,mergeStatus} from './engine.mjs';
import {buildReport,renderPreview,pinnedSections} from './report.mjs';
const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const opt = (value,text,chosen) => '<option value="'+esc(value)+'" '+(chosen?'selected':'')+'>'+esc(text)+'</option>';
const periods = weeks.map(w=>w.start.replaceAll('-','/')+' – '+w.end.slice(5).replace('-','/'));
$('week').innerHTML=periods.map((w,i)=>opt(i,w)).join('');
const profiles=[
  ['需求',['Meego','Jira','CSV'],['所属业务、所属项目、目标交付版本、需求编号、验收状态','业务域、项目、修复版本、事项键、验收状态','业务、项目、版本、需求编号、状态']],
  ['缺陷',['Jira','Meego','CSV'],['项目、业务、缺陷键、解决状态','所属项目、所属业务、缺陷编号、状态','项目、业务、编号、状态']],
  ['子项周报',['飞书文档','Markdown','文本'],['子项标题、版本、本周进展、风险、措施','标题、版本、进展段、风险段、措施段','子项、版本、进展、风险、措施']],
  ['代码合入',['GitLab','GitHub','CSV'],['关联缺陷、目标分支、合入时间','关联事项、目标分支、合并时间','缺陷编号、分支、合入时间']],
  ['版本计划',['版本台账','CSV'],['版本、目标分支、合入截止、关键节点、决策项','版本号、分支、截止时间、节点、待决策事项']]
];
const refs=pinnedSections;
$('source-settings').innerHTML=profiles.map(([key,names,fields],i)=>'<div class="source-card"><label>'+key+' · 模拟来源<select id="source'+i+'">'+names.map((n,k)=>opt(k,n)).join('')+'</select></label><p id="mapping'+i+'">'+fields[0]+'</p></div>').join('');
$('reference-settings').innerHTML=refs.map(x=>'<label><input type="checkbox" checked value="'+x+'">'+x+'</label>').join('');
const source=i=>profiles[i][1][$('source'+i).selectedIndex];
const lanes=['全部','汇报区','飞阅区'];
const lane=p=>reasons(p).length?1:2;
const colors={'正常':'green','关注':'amber','风险':'red','已完成':'done'};
const tag=(t,c='')=>'<span class="pill '+c+'">'+esc(t)+'</span>';
const lamp=s=>tag(s,colors[s]||'');
const groups=weeks.map((_,i)=>({list:projects(i),draft:null,edited:false,stale:false}));
let week=0,selected=0,version=0,filter=0,tab='review';
const state=()=>groups[week];
const list=()=>state().list;
const active=()=>list()[selected];
const current=()=>active().versions[version];
const note=v=>v.note?.trim()||'';
const pending=v=>v.defect&&!v.confirmed;
const outcome=v=>v.assigned==='none'?'仅项目层':v.assigned==='yes'?'经核对归入版本':mergeStatus(v,week);
function changed(settings=false){
  if(week===1 && !settings)syncBaseline(groups[0].list,groups[1].list);
  for(const [i,g] of groups.entries()){
    if(!settings && i>week)continue;
    if(g.draft===null)continue;
    if(g.edited)g.stale=true;
    else g.draft=null;
  }
  $('copy-status').textContent='';
}
function overview(){
  const n=list().filter(p=>lane(p)===1).length;
  const issues=list().flatMap(p=>p.versions).filter(pending).length;
  const count=list().reduce((sum,p)=>sum+p.specialties.length,0);
  $('metrics').innerHTML=[[list().length,'车型 · '+count+' 个专项'],[n,'会上汇报'],[list().length-n,'自行飞阅'],[issues,'缺陷待核对']].map(([n,t])=>'<div class="metric"><strong>'+n+'</strong><span>'+t+'</span></div>').join('');
}
function renderTable(){
  const rows=list().map((p,i)=>({p,i})).filter(({p})=>!filter||lane(p)===filter);
  if(!rows.length){filter=0;return renderTable()}
  if(!rows.some(r=>r.i===selected)){selected=rows[0].i;version=0}
  $('filters').innerHTML=lanes.map((f,i)=>'<button data-filter="'+i+'" aria-pressed="'+(filter===i)+'">'+f+' '+list().filter(p=>!i||lane(p)===i).length+'</button>').join('');
  $('projects').innerHTML=rows.map(({p,i})=>{
    const why=reasons(p);
    return '<tr data-selected="'+(selected===i)+'"><td><button class="project-link" aria-pressed="'+(selected===i)+'" data-project="'+i+'">'+p.name+'</button><span class="task-sub">'+p.stage+' · '+p.specialties.length+' 个专项</span></td><td>'+lamp(light(p))+'<small class="task-sub">'+(p.prev?'上周'+p.prev:'无上周基线')+'</small></td><td><div class="chips">'+(why.length?why.map(x=>tag(x,'done')).join(''):tag('飞阅'))+'</div></td></tr>';
  }).join('');
  overview();renderDetail();
}
function fact(k,v){return v?'<p class="fact"><b>'+k+'：</b>'+esc(v)+'</p>':''}
function evidence(title,body,open=false){return '<details '+(open?'open':'')+'><summary>'+esc(title)+'</summary>'+body+'</details>'}
function renderDetail(){
  const p=active(),v=current(),why=reasons(p);
  const req=v.requirements.map(r=>'<li>'+esc(r.id+' '+r.title+' · '+r.status+(r.specialties.length>1?' · 跨专项':'')+(r.versions.length>1?' · 跨版本':'') )+'</li>').join('');
  const defect=v.defect?fact(v.defectId,v.defect)+fact('版本分支',v.branch)+fact('合入截止',v.ddl)+fact('实际记录',v.merged?v.mergeBranch+' · '+v.merged:'无合入记录')+fact('判断',mergeStatus(v,week)):'<p>本期无缺陷记录。</p>';
  const topic=p.specialties.find(t=>t.name===v.topic);
  const choices=p.specialties.map((t,i)=>'<button type="button" data-topic="'+i+'" aria-pressed="'+(t===topic)+'">'+esc(t.name)+' '+lamp(light(t))+'</button>').join('');
  $('detail').innerHTML='<div class="panel-head"><div><h2>'+p.name+' · '+p.stage+'</h2><p>需求已验收 '+p.done+' / '+p.total+'（跨专项、跨版本去重） · '+(why.join('、')||'无汇报触发项')+'</p></div>'+lamp(light(p))+'</div>'+
    '<div class="versions topics" role="group" aria-label="选择专项">'+choices+'</div>'+
    '<div class="versions" role="group" aria-label="选择专项版本">'+topic.versions.map(item=>'<button data-version="'+p.versions.indexOf(item)+'" aria-pressed="'+(v===item)+'">'+item.version+' · '+item.status+'</button>').join('')+'</div>'+
    '<div class="content"><div class="version-status">'+lamp(v.prev||'无基线')+' → '+lamp(v.status)+'<span class="muted">'+esc(v.node)+'</span></div>'+
    fact('进展',v.progress)+fact('节点变化',v.change)+fact('影响',v.impact)+fact('行动',v.action)+fact('待决策',v.decision)+
    (v.defect?'<p class="notice">'+(pending(v)?'待核对':'已核对')+' · '+esc(outcome(v))+'。缺陷关闭不等于修复已进入验收包。</p>':'')+
    '<div class="evidence"><h3>查看汇总依据</h3>'+
    evidence(source(1)+' × '+source(3)+' · '+outcome(v),defect,!!pending(v))+
    evidence(source(0)+' · '+v.done+' / '+v.total+' 条需求已验收',fact('归属','智能汽车 → '+p.name+' → '+v.topic+' → '+v.version)+'<ul>'+req+'</ul>')+
    evidence(source(2)+' · 子项周报',fact('原文',v.report)+fact('亮点',v.highlight)+fact('关联需求',v.highlightRequirements.join('、')))+
    evidence(source(4)+' · 节点与版本',fact('节点',v.node)+fact('分支',v.branch)+fact('合入截止',v.ddl)+fact('统计截止',weeks[week].cutoff))+'</div>'+
    '<form id="checks" class="review-form"><h3>项目经理核对</h3><div class="fields">'+
    '<label>项目总灯<select name="override">'+['','正常','关注','风险','已完成'].map(x=>opt(x,x||'自动汇总',x===p.override)).join('')+'</select></label>'+
    '<label>专项版本状态<select name="status">'+['正常','关注','风险','已完成'].map(x=>opt(x,x,x===v.status)).join('')+'</select></label>'+
    (v.defect?'<label class="wide">缺陷归属 · '+v.defectId+'<select name="assigned">'+[['','按合入记录判断'],['none','仅计入车型，不计入版本'],['yes','已核对归入 '+v.version]].map(([k,t])=>opt(k,t,k===(v.assigned||''))).join('')+'</select></label>':'')+
    '<label class="wide">关键节点变化（无变化留空）<input name="change" type="text" value="'+esc(v.change)+'"></label>'+
    '<label class="wide">待负责人决策（已解决请清空）<textarea class="note" name="decision" rows="2">'+esc(v.decision)+'</textarea></label>'+
    '<label>风险责任人 / 团队<input name="owner" type="text" placeholder="待补充" value="'+esc(v.owner)+'"></label>'+
    '<label>风险关闭期限<input name="due" type="date" value="'+esc(v.due)+'"></label>'+
    '<label class="wide">跟进措施<textarea name="action" rows="2">'+esc(v.action)+'</textarea></label>'+
    '<label class="wide">补充说明 / 核对依据<textarea name="note" class="note" rows="2" placeholder="补充影响、措施、责任人和时间">'+esc(note(v))+'</textarea></label></div>'+
    '<button class="secondary">保存核对并重新分区</button> <span role="status" id="saved"></span></form></div>';
}
$('filters').onclick=e=>{if(e.target.dataset.filter){filter=+e.target.dataset.filter;renderTable()}};
$('projects').onclick=e=>{
  const row=e.target.closest('tr');if(!row)return;
  selected=+row.querySelector('button').dataset.project;version=0;renderTable();
  if(matchMedia('(max-width:860px)').matches)$('detail').scrollIntoView({block:'start'});
};
$('detail').onclick=e=>{
  const btn=e.target.closest('button[data-topic],button[data-version]');
  if(!btn || btn.getAttribute('aria-pressed')==='true')return;
  const p=active();
  version=btn.hasAttribute('data-topic')?p.versions.indexOf(p.specialties[+btn.dataset.topic].versions[0]):+btn.dataset.version;
  renderDetail();
};
$('detail').onsubmit=e=>{
  e.preventDefault();
  const data=Object.fromEntries(new FormData(e.target));
  if(data.assigned&&!data.note.trim()){$('saved').textContent='请填写人工归属依据。';return}
  const p=active(),v=current();
  p.override=data.override;
  for(const k of ['status','change','decision','note','assigned','owner','due','action'])v[k]=(data[k]||'').trim();
  v.confirmed=!!data.assigned;
  changed();filter=0;renderTable();
  $('saved').textContent='已保存 · '+lanes[lane(p)];
};
$('source-settings').onchange=e=>{
  const i=Number(e.target.id.slice(6));
  $('mapping'+i).textContent=profiles[i][2][e.target.selectedIndex];
  changed(true);renderDetail();
};
$('reference-settings').onchange=()=>changed(true);
function report(){
  const refs=[...$('reference-settings').querySelectorAll(':checked')].map(c=>c.value);
  return buildReport(list(),week,refs,{previous:groups[week+1]?.list,sources:profiles.map((_,i)=>source(i))});
}
function syncExpansion(){
  const folds=[...$('preview').querySelectorAll('details')];
  $('expand-all').hidden=$('preview').hidden||!folds.length;
  $('expand-all').textContent=folds.every(d=>d.open)?'收起常规专项':'展开全部专项';
}
function draftMode(editing){
  $('preview').hidden=editing;
  $('output').hidden=!editing;
  $('preview-mode').setAttribute('aria-pressed',String(!editing));
  $('edit-mode').setAttribute('aria-pressed',String(editing));
  if(!editing)$('preview').innerHTML=renderPreview($('output').value);
  $('copy-status').textContent='';
  syncExpansion();
  $('copy').textContent=editing?'复制 Markdown':'复制周报';
}
$('preview-mode').onclick=()=>draftMode(false);
$('edit-mode').onclick=()=>{draftMode(true);$('output').focus()};
$('preview').addEventListener('click',e=>{
  const link=e.target.closest('a[href^="#weekly-"]');
  if(!link)return;
  e.preventDefault();
  const archive=link.hash.match(/^#weekly-archive-(\d+)$/);
  if(archive && weeks[+archive[1]]){
    $('week').value=archive[1];
    $('week').onchange();
    $('preview').scrollIntoView({block:'start'});
    return;
  }
  const target=document.getElementById(link.hash.slice(1));
  if(target && $('preview').contains(target))target.scrollIntoView({block:'start'});
});
$('preview').addEventListener('toggle',syncExpansion,true);
$('expand-all').onclick=()=>{
  const folds=[...$('preview').querySelectorAll('details')];
  const open=folds.some(d=>!d.open);
  for(const d of folds)d.open=open;
  syncExpansion();
};
function show(next){
  tab=next;
  for(const [id,page] of [['source','sources'],['review','review'],['draft','draft']]){
    $(page).hidden=id!==next;
    if(id===next)$('step-'+id).setAttribute('aria-current','step');
    else $('step-'+id).removeAttribute('aria-current');
  }
  if(next==='draft'){
    const g=state();
    if(g.draft===null)g.draft=report();
    $('output').value=g.draft;$('stale').hidden=!g.stale;
    draftMode(false);
    $('copy-status').textContent='';
  }
}
function generate(){
  const g=state();
  if(g.edited){
    $('confirm').returnValue='cancel';
    $('confirm').showModal();return;
  }
  g.draft=report();g.stale=false;show('draft');
  $('step-draft').scrollIntoView({block:'start'});
}
$('confirm').onclose=()=>{if($('confirm').returnValue==='replace'){state().edited=false;generate()}};
$('output').oninput=()=>{state().draft=$('output').value;state().edited=true;$('copy-status').textContent=''};
$('copy').onclick=async()=>{
  try{
    const text=$('output').value;
    if(!$('preview').hidden && window.ClipboardItem && navigator.clipboard?.write){
      const doc=$('preview').cloneNode(true);
      for(const shortcut of doc.querySelectorAll('a'))shortcut.replaceWith(shortcut.textContent);
      for(const fold of doc.querySelectorAll('details'))fold.replaceWith(fold.querySelector('ul'));
      await navigator.clipboard.write([new ClipboardItem({
        'text/html':new Blob([doc.innerHTML],{type:'text/html'}),
        'text/plain':new Blob([text],{type:'text/plain'})
      })]);
    }else await navigator.clipboard.writeText(text);
    $('copy-status').textContent='已复制完整周报';
  }
  catch{draftMode(true);$('output').select();$('copy-status').textContent='已选中草稿，请按 ⌘C 或 Ctrl+C 复制'}
};
$('week').onchange=()=>{
  week=+$('week').value;selected=version=filter=0;
  renderTable();show(tab);
};
for(const name of ['review','source','draft'])$('step-'+name).onclick=()=>show(name);
$('to-review').onclick=()=>{show('review');$('step-review').scrollIntoView()};
$('generate').onclick=$('regenerate').onclick=generate;
renderTable();
