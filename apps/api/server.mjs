import {generateSecretKey,decryptTally} from '../web/secret.mjs';
import {issuerKey,blindSign} from './issuer.mjs';
import express from 'express';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';
import fs from 'node:fs';
import {provider,relay,election,deploy,identity,sign,secretElection} from './chain.mjs';

fs.mkdirSync('.local',{recursive:true,mode:0o700});
const db=new DatabaseSync('.local/demo.sqlite');
db.exec('CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY, salt TEXT, hash BLOB); CREATE TABLE IF NOT EXISTS elections(address TEXT PRIMARY KEY, config TEXT); CREATE TABLE IF NOT EXISTS settings(secret TEXT)');
db.exec('CREATE TABLE IF NOT EXISTS issuers(address TEXT PRIMARY KEY, jwk TEXT); CREATE TABLE IF NOT EXISTS issuance(address TEXT,user TEXT,blind TEXT,signature TEXT,PRIMARY KEY(address,user))');
db.exec('CREATE TABLE IF NOT EXISTS tally_keys(address TEXT PRIMARY KEY, secret TEXT)');
const issuer=address=>JSON.parse(db.prepare('SELECT jwk FROM issuers WHERE address=?').get(address).jwk);
if(!db.prepare('SELECT secret FROM settings').get()) db.prepare('INSERT INTO settings VALUES (?)').run(randomBytes(32).toString('hex'));
const secret=db.prepare('SELECT secret FROM settings').get().secret;
const students=Array.from({length:10},(_,i)=>'student'+String(i+1).padStart(2,'0'));
for(const name of ['admin',...students]){
 if(db.prepare('SELECT name FROM users WHERE name=?').get(name)) continue;
 const salt=randomBytes(16).toString('hex');
 db.prepare('INSERT INTO users VALUES (?,?,?)').run(name,salt,scryptSync(process.env.DEMO_PASSWORD || 'CampusDemo1!',salt,32));
}
function check(ok,message,status=400){if(!ok) throw Object.assign(Error(message),{status})}
function validate(x){
 check(['public','anonymous','secret'].includes(x.mode),'Mode unavailable');
 check(typeof x.title==='string' && x.title.trim() && x.title.length<=160,'Election title required');
 check(Array.isArray(x.names)&&x.names.length>=2&&x.names.length<=30&&x.names.every(n=>typeof n==='string'&&n.trim()&&n.length<=200)&&new Set(x.names).size===x.names.length,'Enter 2 to 30 distinct candidates');
 check(Array.isArray(x.roster)&&x.roster.length&&x.roster.every(n=>students.includes(n))&&new Set(x.roster).size===x.roster.length,'Invalid student roster');
 check(Number.isSafeInteger(x.from)&&Number.isSafeInteger(x.until)&&x.from>=0&&x.until>x.from,'Invalid voting period');
 return {title:x.title,mode:x.mode,names:x.names,roster:x.roster,from:x.from,until:x.until};
}
async function create(input){
 const config=validate(input),jwk=config.mode!=='public'?await issuerKey():null;
 const keys=config.mode==='secret'?generateSecretKey():null;
 const address=await deploy(config.title,jwk?Buffer.from(jwk.n,'base64url'):undefined,keys?.publicKey);
 if(keys)db.prepare('INSERT INTO tally_keys VALUES (?,?)').run(address,keys.secret);
 if(jwk)db.prepare('INSERT INTO issuers VALUES (?,?)').run(address,JSON.stringify(jwk));
 db.prepare('INSERT INTO elections VALUES (?,?)').run(address,JSON.stringify(config));return address;
}
const rows=()=>db.prepare('SELECT * FROM elections').all();
if(!rows().length){
 const now=Math.floor(Date.now()/1000);
 await create({title:'Campus project award',mode:'public',names:['Campus garden','Student radio','Open library'],roster:students,from:now-60,until:now+7*86400});
}
for(const row of rows()) check(await provider.getCode(row.address)!=='0x','Chain restarted. Archive .local/demo.sqlite before reseeding.');
if(!rows().some(r=>JSON.parse(r.config).mode==='anonymous')){
 const now=Math.floor(Date.now()/1000);
 await create({title:'Student feedback',mode:'anonymous',names:['Library','Garden','Radio'],roster:students,from:now-60,until:now+604800});
}
if(!rows().some(r=>JSON.parse(r.config).mode==='secret')){
 const now=Math.floor(Date.now()/1000);
 await create({title:'Bầu chọn đại diện sinh viên (kín)',mode:'secret',names:['Ứng viên A','Ứng viên B','Ứng viên C'],roster:students,from:now-60,until:now+604800});
}
const app=express(),sessions=new Map();
app.use(express.json({limit:'128kb'}));
app.use((req,res,next)=>{
 if(req.method==='POST' && (!req.is('application/json') || (req.headers.origin && req.headers.origin!=='http://'+req.headers.host))) return res.sendStatus(403);
 const token=/apvs=([a-f0-9]{64})/.exec(req.headers.cookie||'')?.[1];
 const session=sessions.get(token);
 req.user=session?.expires>Date.now()?session.name:null;
 req.token=token; next();
});
app.post('/api/login',(req,res)=>{
 const {name,password}=req.body,row=db.prepare('SELECT * FROM users WHERE name=?').get(String(name));
 check(row && typeof password==='string' && timingSafeEqual(row.hash,scryptSync(password,row.salt,32)),'Invalid login',401);
 const token=randomBytes(32).toString('hex');sessions.set(token,{name,expires:Date.now()+3600000});
 res.cookie('apvs',token,{httpOnly:true,sameSite:'strict',maxAge:3600000}).json({name});
});
app.post('/api/logout',(req,res)=>{sessions.delete(req.token);res.clearCookie('apvs').json({ok:true})});
app.get('/api/register',async(req,res)=>{
 const elections=[];
 for(const row of rows()){
  const cfg=JSON.parse(row.config),c=cfg.mode==='secret'?secretElection(row.address):election(row.address),stage=Number(await c.stage());
  const ballots=await c.queryFilter(cfg.mode==="secret"?c.filters.EncryptedBallot():c.filters.Ballot()), transitions=await c.queryFilter(c.filters.Transition());
  elections.push({address:row.address,mode:cfg.mode,encryptionKey:cfg.mode==="secret"?{x:String((await c.encryptionKey()).x),y:String((await c.encryptionKey()).y)}:undefined,ballotCount:cfg.mode==="secret"?Number(await c.ballotCount()):undefined,modulus:cfg.mode!=="public"?issuer(row.address).n:undefined,title:cfg.title,names:cfg.names,from:cfg.from,until:cfg.until,stage,eligible:cfg.roster.includes(req.user),roster:req.user==='admin'?cfg.roster:undefined,
   totals:cfg.mode==="secret"&&stage<4?cfg.names.map(()=>null):await Promise.all(cfg.names.map(async(_,i)=>Number(await c.totals(i)))),
   records:[...transitions,...ballots].sort((a,b)=>a.blockNumber-b.blockNumber).map(e=>({hash:e.transactionHash,block:e.blockNumber,event:e.eventName,value:e.eventName==="EncryptedBallot"?null:Number(e.args[e.args.length-1])}))});
 }
 res.json({user:req.user,students:req.user==='admin'?students:undefined,elections});
});
let pending=Promise.resolve();
app.post('/api/issue',async(req,res)=>{
 const {address,blind}=req.body,row=db.prepare('SELECT config FROM elections WHERE address=?').get(String(address));
 const cfg=row&&JSON.parse(row.config);
 check(['anonymous','secret'].includes(cfg?.mode) && req.user && cfg.roster.includes(req.user),'Ineligible',403);
 check(typeof blind==='string' && /^[0-9a-f]{512}$/.test(blind),'Invalid blind request');
 check(await election(address).stage()===1n,'Election inactive');
 const prior=()=>db.prepare('SELECT blind,signature FROM issuance WHERE address=? AND user=?').get(address,req.user);
 let record=prior();
 if(!record){
  const signature=await blindSign(issuer(address),blind);
  db.prepare('INSERT OR IGNORE INTO issuance VALUES (?,?,?,?)').run(address,req.user,blind,signature);
  record=prior();
 }
 check(record.blind===blind,'Credential already issued',409);res.set('Cache-Control','no-store').json({signature:record.signature});
});
app.post('/api/anonymous',(req,res,next)=>{
 const work=async()=>{
  check(!req.headers.cookie && !req.headers.authorization && !req.headers.referer,'Session-free submission required');
  const {address,args}=req.body,row=db.prepare('SELECT config FROM elections WHERE address=?').get(String(address));
  check(row && JSON.parse(row.config).mode==='anonymous' && Array.isArray(args) && args.length===8,'Invalid anonymous ballot');
  const receipt=await (await election(address).connect(relay).cast(...args)).wait();
  return {hash:receipt.hash,block:receipt.blockNumber};
 };
 const result=pending.then(work);pending=result.catch(()=>{});result.then(x=>res.json(x)).catch(next);
});
app.post('/api/secret',(req,res,next)=>{
 const work=async()=>{
  check(!req.headers.cookie && !req.headers.authorization && !req.headers.referer,'Session-free submission required');
  const {address,auth,ciphertext,proofs,sumC,sumZ}=req.body;
  const row=db.prepare('SELECT config FROM elections WHERE address=?').get(String(address));
  check(row && JSON.parse(row.config).mode==='secret','Invalid secret election');
  const receipt=await (await secretElection(address).connect(relay).castSecret(auth,ciphertext,proofs,sumC,sumZ)).wait();
  return {hash:receipt.hash,block:receipt.blockNumber};
 };
 const result=pending.then(work);pending=result.catch(()=>{});result.then(x=>res.json(x)).catch(next);
});
app.post('/api/action',(req,res,next)=>{
 const work=async()=>{
 const {action,address,choice,config}=req.body;
 if(action!=='vote') check(req.user==='admin','Administrator required',403);
 if(action==='create') return {address:await create(config)};
 const row=db.prepare('SELECT * FROM elections WHERE address=?').get(String(address));
 check(row,'Unknown election',404);
 const cfg=JSON.parse(row.config),c=cfg.mode==='secret'?secretElection(address):election(address);
 let tx;
 if(action==='save'){
  check(await c.stage()===0n,'Draft required');const updated=validate(config);check(updated.mode===cfg.mode,"Mode fixed at deployment");check(updated.title===cfg.title,'Title fixed at deployment');
  db.prepare('UPDATE elections SET config=? WHERE address=?').run(JSON.stringify(updated),address);return {ok:true};
 }else if(action==='activate'){
  tx=await c.activate(cfg.names,cfg.mode!=="public"?[relay.address]:cfg.roster.map(n=>identity(secret,address,n).address),cfg.from,cfg.until);
 }else if(action==='advance'){
  check(Number(await c.stage())===req.body.expectedStage,'Stage changed');
  if(cfg.mode==='secret' && req.body.expectedStage===3 && !await c.tallied()){
   const key=db.prepare('SELECT secret FROM tally_keys WHERE address=?').get(address);
   check(key,'Missing tally key');
   const publicKey=await c.encryptionKey(),count=Number(await c.ballotCount());
   const aggregate=count?await Promise.all(cfg.names.map(async(_,i)=>{
    const item=await c.aggregate(i);return {a:{x:String(item.a.x),y:String(item.a.y)},b:{x:String(item.b.x),y:String(item.b.y)}};
   })):[];
   const tally=decryptTally({...cfg,address,encryptionKey:publicKey},key.secret,aggregate,count);
   await (await c.publishTally(tally.counts,tally.challenges,tally.responses)).wait();
  }
  tx=await c.advance();
 }else if(action==='vote'){
  check(cfg.mode==='public','Anonymous route required');check(req.user && cfg.roster.includes(req.user),'Eligible student login required',403);
  check(Number.isInteger(choice)&&choice>=0&&choice<cfg.names.length,'Invalid choice');
  const sig=await sign(identity(secret,address,req.user),address,choice);
  tx=await c.connect(relay).vote(choice,sig.v,sig.r,sig.s);
 }else throw Error('Unknown action');
 const receipt=await tx.wait();return {hash:receipt.hash,block:receipt.blockNumber};
 };
 const result=pending.then(work);pending=result.catch(()=>{});result.then(x=>res.json(x)).catch(next);
});
app.use(express.static('apps/web/dist'));
app.use((err,req,res,next)=>res.status(err.status||400).json({error:err.reason||err.shortMessage||err.message}));
app.listen(Number(process.env.PORT||3000),'127.0.0.1',()=>console.log('Public voting ready'));
