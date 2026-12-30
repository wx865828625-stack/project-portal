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
  assert.equal(a.total,16);
  assert.equal(a.done,12);
  assert.deepEqual(a.versions[0].requirements[0],a.versions[1].requirements[0]);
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
