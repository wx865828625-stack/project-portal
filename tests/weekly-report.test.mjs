import test from 'node:test';
import assert from 'node:assert/strict';
import {projects, reasons} from '../weekly-demo/engine.mjs';
import {buildReport, renderPreview} from '../weekly-demo/report.mjs';

const header = ['车型/项目','健康度','当前阶段/关键节点','本周状态变化','本周重点汇报'];
const cells = line => line.trim().slice(1,-1).split('|').map(cell=>cell.trim());
function overview(rows, week=0) {
  const table = buildReport(rows,week).split('## 一、项目组合总览').at(-1).split('\n').filter(line=>line.startsWith('|')).map(cells);
  assert.deepEqual(table[0].map(cell=>cell.replace(/\s/g,'')),header);
  const records=table.slice(2,2+rows.length);
  for(const p of rows){
    const matches=records.filter(row=>row[0].includes(p.name));
    assert.equal(matches.length,1,p.name);
    assert.equal(matches[0].length,5);
    assert.match(matches[0][4],reasons(p).length?/是/:/否/,p.name);
  }
  return records;
}

test('an unchanged red project shows both its ongoing risk and a separate decision',()=>{
  const rows=projects();
  const a=overview(rows).find(row=>row[0].includes('车型A'));
  assert.match(a[1],/风险/);
  assert.match(a[3],/V2\.4/);
  assert.match(a[3],/接口/);
  assert.match(a[3],/V2\.3/);
  assert.match(a[3],/决策|确认|补入/);
  rows[2].versions[0].decision='';
  assert.match(overview(rows).find(row=>row[0].includes('车型C'))[4],/否/);
  overview(projects(1),1);
});

test('preview retains five-column overview, three-column details and all specialties in both weeks',()=>{
  for(const week of [0,1]){
    const rows=projects(week);
    const html=renderPreview(buildReport(rows,week));
    const widths=[...html.matchAll(/<table\b[^>]*>[^]*?<tr\b[^>]*>([^]*?)<\/tr>/gi)]
      .map(match=>match[1].match(/<th\b/gi)?.length);
    assert.equal(widths[0],7);
    assert.match(html,/<table class="portfolio-table"><thead><tr>(?:<th [^>]+>[^<]+<\/th>){5}<\/tr>/);
    assert.equal((html.match(/class="detail-table"/g)??[]).length,10);
    assert.ok(widths.includes(3));
    for(const p of rows){
      assert.ok(html.includes(p.name));
      for(const t of p.specialties)assert.ok(html.includes(t.name),t.name);
    }
  }
});

test('weekly evidence, decisions, milestones and action dates follow the chosen cutoff',()=>{
  const current=projects(),earlier=projects(1);
  for(const [i,p] of current.entries())assert.equal(p.lastWeekDone,earlier[i].done);
  const draft=buildReport(current,0);
  assert.ok(draft.includes('缺少有效合入记录'));
  assert.ok(draft.includes('分支与版本不匹配'));
  assert.match(draft,/距计划量产 50 天/);
  const next=draft.split('\n').find(line=>line.includes('下周关键工作'));
  assert.match(next,/6\/16/);
  assert.doesNotMatch(next,/6\/22/);
  const prior=buildReport(earlier,1);
  assert.doesNotMatch(prior,/6\/15 12:00|6\/16 联合验收.*6\/15 12:00|BUG-A1-01/);
  assert.match(prior,/距计划量产 57 天/);
});

test('manual edits render as text even in headings and table cells',()=>{
  const unsafe='<img src=x onerror=alert(1)>';
  const md=buildReport(projects(),0).replace('车型A',unsafe);
  const html=renderPreview(md+'\n## <script>alert(1)</script>\n普通文本 <svg onload=alert(1)>');
  assert.doesNotMatch(html,/<(?:img|script|svg)\b/i);
  assert.match(html,/&lt;img/);
  assert.match(html,/&lt;script/);
  assert.match(html,/&lt;svg/);
});
