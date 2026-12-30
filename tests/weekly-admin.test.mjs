import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url),'utf8');
const dir = 'weekly-demo/admin/';
const html = read(dir+'index.html');
const js = read(dir+'access.mjs');

test('weekly admin uses the existing private GitHub workspace without public report files',()=>{
  assert.match(read('weekly-demo/index.html'),/href="\.\/admin\/">管理员专区/);
  const login = new URL(html.match(/href="(https:\/\/github.com\/login[^"]+)"/)[1]);
  assert.equal(login.searchParams.get('return_to').split('#')[0],'https://github.com/wx865828625-stack/project-portal-admin');
  assert.deepEqual(readdirSync(new URL('../'+dir,import.meta.url)).sort(),['access.css','access.mjs','index.html']);
  const deploy = read('.github/workflows/pages.yml').split('\n').filter(s=>s.trim().startsWith('cp weekly-demo/admin/'));
  assert.deepEqual(deploy.map(s=>s.trim()),['cp weekly-demo/admin/index.html weekly-demo/admin/access.mjs weekly-demo/admin/access.css _site/weekly-demo/admin/']);
  assert.doesNotMatch(html+js,/Weekly-Admin\.html|weekly\.enc|data:image|type="password"|\/wiki\/|\/docx\//i);
  assert.ok(html.length + js.length < 15000);
});

test('weekly viewer is local only, checks the file and isolates it from the portal',()=>{
  assert.match(html,/connect-src 'none'/);
  assert.match(html,/form-action 'none'/);
  assert.doesNotMatch(js,/localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|sendBeacon|WebSocket/);
  assert.match(js,/crypto\.subtle\.digest\('SHA-256',bytes\)/);
  assert.match(js,/const approved='[a-f0-9]{64}'/);
  assert.match(js,/setAttribute\('sandbox','allow-scripts'\)/);
  assert.match(js,/viewer\.replaceChildren\(\)/);
  assert.match(js,/window\.addEventListener\('pagehide',reset\)/);
});
