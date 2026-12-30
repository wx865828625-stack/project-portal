import test from 'node:test';
import assert from 'node:assert/strict';
import {projects} from '../weekly-demo/engine.mjs';
import {buildReport} from '../weekly-demo/report.mjs';

test('risk register and action rows share the same cutoff, owners and due dates',()=>{
  const rows=projects();
  const item=rows[5].versions[0];
  item.owner='专项验证组';
  item.due='2026-06-14';
  item.action='补测并归档';
  const report=buildReport(rows);
  assert.match(report,/风险总数 5 项/);
  assert.match(report,/超期未关闭风险 1 项/);
  assert.ok(report.split('专项验证组').length>=3);
  assert.ok(report.split('补测并归档').length>=3);
  item.status='正常';
  const closed=buildReport(rows);
  assert.match(closed,/风险总数 4 项/);
  assert.doesNotMatch(closed.split('风险数据全览').at(-1).split('# 2026/')[0],/专项验证组/);
});

test('selected sources, missing reports and unmatched versions appear with the correct cutoff',()=>{
  const rows=projects();
  rows[1].versions[0].report='';
  rows[2].versions[0].version='';
  const text=buildReport(rows,0,[],{sources:['CSV','Jira','文本','GitLab','版本台账']});
  assert.match(text,/专项周报已收 38\/39/);
  assert.match(text,/缺报：车型B/);
  assert.match(text,/未匹配专项或版本 1 项：车型C/);
  assert.match(text,/统计截止：2026-06-14 23:59/);
  assert.match(text,/需求 · CSV/);
  assert.doesNotMatch(text,/#weekly-(?:plan|month|review|risks|acceptance)\)/);
});
const current=buildReport(projects(),0);
const prior=buildReport(projects(1),1);

// Read only the vehicle's detailed rows, not mentions elsewhere in the portfolio.
function details(name){
  const rows=current.split('二、项目汇报区').at(-1).split('\n');
  const start=rows.findIndex(line=>line.startsWith('|') && line.split('|')[1].trim().startsWith(name));
  assert.notEqual(start,-1,name);
  const block=[rows[start]];
  for(const row of rows.slice(start+1)){
    if(!/^\|\s*\|/.test(row))break;
    block.push(row);
  }
  return block.join('\n');
}

test('version acceptance includes all specialties without losing the individual counts',()=>{
  const b=details('车型B');
  assert.match(b,/V1\.8[^\n]*16\s*\/\s*20/);
  assert.match(b,/空调控制[^\n]*8\s*\/\s*9/);
});

test('a timely merge still needs package verification but is not a delivery risk',()=>{
  const h=details('车型H');
  assert.doesNotMatch(h,/本周重点风险\/障碍/);
  assert.match(h,/按期合入/);
  assert.match(h,/验收包/);
});

test('the risk itself includes an accountable role and deadline, not just a separate decision',()=>{
  const risk=details('车型A').split('\n').find(row=>row.includes('本周重点风险/障碍'));
  assert.ok(risk);
  assert.match(risk,/责任人|负责人|主责/);
  assert.match(risk,/截止|期限|到期|完成时间|6[\/月-]15/);
});

test('both weeks retain the pinned portfolio sections before the weekly overview',()=>{
  for(const report of [current,prior]){
    const headings=report.split('\n').filter(line=>line.startsWith('#')).join('\n').replace(/[ \t]/g,'');
    let last=-1;
    for(const title of ['车型项目计划全览','6月大事记','座舱验收计划','座舱TR评审','风险数据全览','一、项目组合总览']){
      const index=headings.indexOf(title,last+1);
      assert.ok(index>last,title);
      last=index;
    }
  }
});

test('the earliest week neither backfills later progress nor invents a zero risk delta',()=>{
  assert.doesNotMatch(prior,/BUG-A1-01|完成通话、导航和媒体三路音频的联调|6\/15 12:00/);
  const risk=prior.split('风险数据全览').at(-1).split('一、项目组合总览')[0];
  assert.match(risk,/无.{0,6}基线|无可比|不可比|缺少上周|无上周|暂无上周|上周.{0,8}(?:缺失|暂无|未提供|无记录)/);
  assert.doesNotMatch(risk,/(?:环比|比上周|较上周)[：:\s]*(?:[+\-]?0(?:\s|项|%|$)|持平|无变化)/);
});
