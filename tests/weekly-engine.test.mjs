import test from 'node:test';
import assert from 'node:assert/strict';
import {projects, light, reasons, mergeStatus, syncBaseline, versionTotals} from '../weekly-demo/engine.mjs';

test('ten fictional vehicles; three solo conditions, one combined, six quiet', () => {
  const rows = projects();
  assert.deepEqual(rows.map(row => row.name), [...'ABCDEFGHIJ'].map(code => '车型' + code));
  assert.deepEqual(rows.map(row => reasons(row)), [
    ['状态变差','待决策'], ['节点变化'], ['待决策'], ['状态变差'], [], [], [], [], [], []
  ]);
  assert.equal(light(rows[0], 'prev'), '风险');
  assert.equal(light(rows[0]), '风险');
  rows[2].versions[0].decision = '';
  assert.deepEqual(reasons(rows[2]), []);
  rows[4].override = '风险';
  assert.deepEqual(reasons(rows[4]), ['状态变差']);
  assert.equal(light(rows[6]), '已完成');
});

test('unknown baseline does not invent deterioration; weeks have independent records', () => {
  const earlier = projects(1);
  for (const [i, p] of earlier.entries()) {
    assert.equal(light(p), projects()[i].prev);
    assert.equal(light(p,'prev'), '待确认');
    assert.deepEqual(reasons(p), []);
    assert.ok(p.done <= projects()[i].done);
  }
  assert.deepEqual(projects(2), []);
  earlier[0].versions[0].requirements.pop();
  assert.equal(projects(1)[0].versions[0].requirements.length, 12);
});

test('highlights and version overlap do not count twice', () => {
  const [a] = projects();
  assert.equal(a.versions[0].highlightRequirements.length, 3);
  assert.equal(a.versions[0].total + a.versions[1].total,17);
  assert.equal(a.total,41);
  assert.equal(a.done,30);
  assert.deepEqual(a.versions[0].requirements[0],a.versions[1].requirements[0]);
});

test('rechecking last week updates vehicle and specialty baselines by name, topic and version', () => {
  const rows = projects(), prior = projects(1);
  const d = rows[3], earlierD = prior[3];
  earlierD.versions[0].status = '关注';
  prior[0].versions[0].status = '关注';
  prior[4].override = '风险';
  prior.reverse();
  for (const p of prior) p.versions.reverse();
  syncBaseline(rows, prior);
  assert.equal(d.versions[0].prev, '关注');
  assert.equal(d.lastWeekDone, earlierD.done);
  assert.equal(light(d,'prev'), '关注');
  assert.deepEqual(reasons(d), []);
  assert.equal(rows[0].versions[0].prev, '关注');
  assert.equal(rows[0].versions.at(-1).prev, '正常');
  assert.deepEqual(reasons(rows[0]), ['待决策']);
  assert.equal(light(rows[4], 'prev'), '风险');
  assert.equal(rows[4].versions[0].prev, '正常');
  earlierD.versions.find(v => v.topic === '辅助泊车').status = '正常';
  syncBaseline(rows, prior);
  assert.deepEqual(reasons(d), ['状态变差']);
  syncBaseline(rows, []);
  assert.equal(d.lastWeekDone, null);
  assert.equal(light(d, 'prev'), '待确认');
  assert.equal(d.versions[0].prev, '');
  assert.deepEqual(reasons(d), []);
  assert.equal(light(d), '关注');
});

test('vehicle version acceptance totals include every topic but not duplicate demand rows', () => {
  const [a,b] = projects();
  assert.deepEqual(versionTotals(b), [{version:'V1.8',done:16,total:20}]);
  const original = versionTotals(a);
  assert.deepEqual(original, [{version:'V2.3',done:26,total:33},{version:'V2.4',done:5,total:9}]);
  a.versions[2].requirements.push(a.versions[0].requirements[0]);
  assert.deepEqual(versionTotals(a), original);
  assert.equal(a.done, 30);
  assert.equal(a.total, 41);
});

test('each vehicle groups three to five independent topics in both weeks', () => {
  for (const week of [0,1]) {
    const rows=projects(week);
    assert.deepEqual(rows.map(p=>p.specialties.length),[5,3,4,5,3,4,3,5,4,3]);
    for(const p of rows){
      assert.equal(new Set(p.specialties.map(t=>t.name)).size,p.specialties.length);
      for(const t of p.specialties){
        assert.ok(t.versions.length);
        assert.equal(new Set(t.versions.map(v=>v.version)).size,t.versions.length);
        for(const v of t.versions){
          assert.ok(v.topic===t.name && v.progress && v.node && v.total);
          assert.ok(v.requirements.every(r=>r.specialties.includes(t.name)&&r.versions.includes(v.version)));
        }
      }
      assert.equal(p.total,new Set(p.versions.flatMap(v=>v.requirements.map(r=>r.id))).size);
    }
    assert.deepEqual(rows[0].specialties[0].versions.map(v=>v.version),['V2.3','V2.4']);
    const e=rows[4];
    e.specialties[2].versions[0].status='风险';
    assert.equal(light(e),'风险');
    assert.equal(e.specialties[0].versions[0].status,'正常');
    if(!week)assert.deepEqual(reasons(e),['状态变差']);
  }
});

test('both cutoffs inclusive, wrong branch and unavailable evidence require review', () => {
  const [a,b,c,d] = projects().map(p=>p.versions[0]);
  assert.equal(mergeStatus(a),'截止后合入');
  assert.match(mergeStatus(b),/^按期合入/);
  assert.match(mergeStatus(c),/缺少/);
  assert.match(mergeStatus(d),/分支/);
  const at = t => mergeStatus({...a, ddl:'2026-06-15 12:00', mergeCandidates:[{time:t,branch:a.branch}]});
  assert.match(at('2026-06-14 23:59'),/^按期合入/);
  assert.match(at('2026-06-15 00:00'),/统计截止/);
  assert.match(at('2026-02-29 23:59'),/缺少/);
  assert.match(mergeStatus({...b,ambiguous:true}), /多版本/);
});
