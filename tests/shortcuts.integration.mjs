import assert from 'node:assert/strict';
import { Script, createContext } from 'node:vm';
const origin='http://127.0.0.1:3000',suffix=Date.now().toString(36);
async function request(path,cookie,method='GET',body,foreign=false){const form=path==='/register';return fetch(origin+path,{method,redirect:'manual',headers:{Origin:foreign?'https://foreign.invalid':origin,...(cookie?{Cookie:cookie}:{}),...(body?{'Content-Type':form?'application/x-www-form-urlencoded':'application/json'}:{})},body:body?(form?new URLSearchParams(body):JSON.stringify(body)):undefined})}
async function account(name){const r=await request('/register',null,'POST',{username:name,email:name+'@example.invalid',password:'Shortcut-Test-2026!',password_confirm:'Shortcut-Test-2026!'});assert.equal(r.status,302);return r.headers.get('set-cookie').split(';')[0]}
const a=await account('model_a_'+suffix),b=await account('model_b_'+suffix);
const note=(await (await request('/api/notes',a,'POST',{title:'Synthetic model',content:'<p>Primeira linha</p><p>Segunda linha</p>'})).json()).note;
const page=await(await request('/app',a)).text();for(const match of page.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))if(match[1].trim())new Script(match[1]);
// Exercise the actual page API helper with delayed responses, without a browser.
const start=page.indexOf('  let pendingOperations'),end=page.indexOf('  // ===',start);
let release;const overlay={hidden:true};
const context=createContext({API:'/api',setTimeout,clearTimeout,document:{getElementById:()=>overlay,body:{setAttribute(){},removeAttribute(){}}},fetch:()=>new Promise(resolve=>{release=resolve})});
new Script(page.slice(start,end)+';globalThis.run=api;').runInContext(context);
for(const [path,method,shown]of[['/notes','POST',true],['/notes/1','DELETE',true],['/notes/1','PUT',false],['/folders','POST',false],['/shortcuts','POST',false],['/notes/1/access','POST',false]]){
 const pending=context.run(path,{method});await new Promise(r=>setTimeout(r,400));assert.equal(!overlay.hidden,shown,method+' '+path+' overlay policy');release({ok:true,json:async()=>({})});await pending;assert.equal(overlay.hidden,true);
}
const failed=context.run('/notes',{method:'POST'});await new Promise(r=>setTimeout(r,400));release({ok:false,status:500,json:async()=>({error:'synthetic failure'})});await assert.rejects(failed,/synthetic failure/);assert.equal(overlay.hidden,true,'failed creation must close overlay');
assert.equal((await request('/api/shortcuts')).status,401);
assert.equal((await request('/api/shortcuts/sources')).status,401);
assert.equal((await request('/api/shortcuts',a,'POST',{command:'evolucao',note_id:note.id},true)).status,403);
assert.equal((await request('/api/shortcuts',b,'POST',{command:'evolucao',note_id:note.id})).status,404);
for(const command of ['<script>','/evolucao','Evolucao','bad name','a'.repeat(41)])assert.equal((await request('/api/shortcuts',a,'POST',{command,note_id:note.id})).status,400);
assert.equal((await request('/api/shortcuts',a,'POST',{command:'evolucao',note_id:note.id})).status,200);
assert.equal((await request('/api/shortcuts',a,'POST',{command:'admissao',note_id:note.id})).status,200);
assert.ok(page.includes('modelsRoot') && page.includes('shortcutPage'),'models live inside the authenticated workspace');
assert.equal((await request('/api/shortcuts/evolucao',b,'PUT',{command:'roubado',note_id:note.id})).status,404);
assert.equal((await request('/api/shortcuts/evolucao',a,'PUT',{command:'admissao',note_id:note.id})).status,409);
assert.equal((await request('/api/shortcuts/evolucao',a,'PUT',{command:'evolucao_nova',note_id:note.id})).status,200);
assert.equal((await request('/api/shortcuts/evolucao_nova',a,'PUT',{command:'evolucao',note_id:note.id})).status,200);
let shortcuts=(await(await request('/api/shortcuts',a)).json()).shortcuts;assert.equal(shortcuts.length,2);assert.ok(shortcuts.every(s=>s.note_id===note.id&&!('content'in s)));
assert.deepEqual((await(await request('/api/shortcuts',b)).json()).shortcuts,[]);
assert.ok(!(await(await request('/api/shortcuts/sources',b)).json()).notes.some(n=>n.id===note.id));
assert.equal((await request('/api/shortcuts/evolucao',b,'DELETE')).status,200);assert.equal((await(await request('/api/shortcuts',a)).json()).shortcuts.length,2);
await request('/api/shortcuts/evolucao',a,'DELETE');assert.equal((await(await request('/api/shortcuts',a)).json()).shortcuts.length,1);
assert.equal((await request('/api/notes/'+note.id,a)).status,200,'removing an alias keeps source note');
await request('/api/notes/'+note.id,a,'DELETE');assert.deepEqual((await(await request('/api/shortcuts',a)).json()).shortcuts,[],'source deletion cascades');
console.log('PASS: page scripts compile; shortcut authentication, CSRF, input validation, owner isolation, metadata-only sources, removal and note cascade. Local synthetic data only.');
