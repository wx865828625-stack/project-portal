import test from 'node:test';
import assert from 'node:assert/strict';
import {projects, light, reasons, mergeStatus} from '../weekly-demo/engine.mjs';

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
