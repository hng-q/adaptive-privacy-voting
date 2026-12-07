import assert from 'node:assert/strict';
import {RSABSSA} from '@cloudflare/blindrsa-ts';
const base='http://127.0.0.1:3000/api/';
const post=(path,data,cookie='')=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',cookie},body:JSON.stringify(data)});
async function login(name){return (await post('login',{name,password:process.env.DEMO_PASSWORD||'CampusDemo1!'})).headers.get('set-cookie').split(';')[0]}
const admin=await login('admin'),student=await login('student10');
const now=Math.floor(Date.now()/1000);
const created=await post('action',{action:'create',config:{title:'Issuance concurrency check',mode:'anonymous',names:['A','B'],roster:['student10'],from:now-60,until:now+86400}},admin);
const {address}=await created.json();assert.ok(address);
assert.equal((await post('action',{action:'activate',address},admin)).status,200);
const e=(await (await fetch(base+'register')).json()).elections.find(x=>x.address===address);
const suite=RSABSSA.SHA384.PSS.Randomized();
const key=await crypto.subtle.importKey('jwk',{kty:'RSA',n:e.modulus,e:'AQAB'},{name:'RSA-PSS',hash:'SHA-384'},true,['verify']);
async function blind(){const m=suite.prepare(crypto.getRandomValues(new Uint8Array(32)));return Buffer.from((await suite.blind(key,m)).blindedMsg).toString('hex')}
const requests=await Promise.all([blind(),blind()]);
const send=b=>post('issue',{address,blind:b},student);
const results=await Promise.all(requests.map(send));
assert.deepEqual(results.map(x=>x.status).sort(),[200,409]);
const i=results.findIndex(x=>x.ok);assert.deepEqual(await (await send(requests[i])).json(),await results[i].json());
assert.equal((await post('issue',{address,blind:requests[i]},await login('student09'))).status,403);
console.log('PASS concurrent distinct issuance, idempotent retry, ineligible issuer request');
