import {bn254} from '@noble/curves/bn254';
import test from 'node:test';
import assert from 'node:assert/strict';
import {AbiCoder,Wallet,Signature,getBytes,hexlify,keccak256} from 'ethers';
import {generateSecretKey,encryptBallot,decryptTally,ballotContext} from '../apps/web/secret.mjs';
import {suite,issuerKey,blindSign} from '../apps/api/issuer.mjs';
import {deploy,secretElection,provider,relay} from '../apps/api/chain.mjs';

test('secret ballot authorization, proofs, aggregation and verified tally',async t=>{
 const keys=generateSecretKey(),jwk=await issuerKey();
 const address=await deploy('Secret contract checks',Buffer.from(jwk.n,'base64url'),keys.publicKey);
 const c=secretElection(address),now=(await provider.getBlock('latest')).timestamp;
 const e={address,encryptionKey:keys.publicKey,names:['A','B','C'],from:now-10,until:now+86400};
 await (await c.activate(e.names,[relay.address],e.from,e.until)).wait();
 const pub=await crypto.subtle.importKey('jwk',{kty:'RSA',n:jwk.n,e:jwk.e},{name:'RSA-PSS',hash:'SHA-384'},true,['verify']);
 async function payload(choice){
  const wallet=Wallet.createRandom(),serial=hexlify(crypto.getRandomValues(new Uint8Array(32)));
  const domain=keccak256(AbiCoder.defaultAbiCoder().encode(['uint256','address','bytes32','address'],[31337,address,serial,wallet.address]));
  const message=suite.prepare(getBytes(domain)),{blindedMsg,inv}=await suite.blind(pub,message);
  const signed=await blindSign(jwk,Buffer.from(blindedMsg).toString('hex'));
  const signature=hexlify(await suite.finalize(pub,message,Buffer.from(signed,'hex'),inv));
  const ballot=encryptBallot(e,serial,choice);
  const sig=Signature.from(await wallet.signMessage(getBytes(ballot.domain)));
  return {wallet,ballot,auth:{prefix:hexlify(message.slice(0,32)),serial,key:wallet.address,signature,v:sig.v,r:sig.r,s:sig.s}};
 }
 const send=p=>c.connect(relay).castSecret(p.auth,p.ballot.ciphertext,p.ballot.proofs,p.ballot.sumC,p.ballot.sumZ).then(tx=>tx.wait());
 function adversarialVector(serial,bits){
  const G=bn254.ProjectivePoint.BASE,Y=bn254.ProjectivePoint.fromAffine({x:BigInt(keys.publicKey.x),y:BigInt(keys.publicKey.y)});
  const q=bn254.CURVE.n,mod=n=>(n%q+q)%q,pointType='tuple(uint256 x,uint256 y)';
  const scalar=()=>BigInt(hexlify(crypto.getRandomValues(new Uint8Array(32))))%(q-1n)+1n;
  const pack=p=>{const a=p.toAffine();return {x:String(a.x),y:String(a.y)}};
  const random=bits.map(scalar);
  const ciphertext=bits.map((bit,i)=>({a:pack(G.multiply(random[i])),b:pack(Y.multiply(random[i]).add((bit===0?bn254.ProjectivePoint.ZERO:G.multiply(BigInt(bit)))))}));
  const domain=ballotContext(e,serial,ciphertext);
  const challenge=(tag,index,points)=>BigInt(keccak256(AbiCoder.defaultAbiCoder().encode(
   ['string','bytes32',...(index===null?[]:['uint256']),...points.map(()=>pointType)],
   [tag,domain,...(index===null?[]:[index]),...points.map(pack)])))%q;
  const proofs=bits.map((bit,i)=>{
   // For a nonbinary component, falsely claim it is zero.
   const claimed=bit===1?1:0,fake=1-claimed,c=[0n,0n],z=[0n,0n],u=[],v=[];
   const a=bn254.ProjectivePoint.fromAffine({x:BigInt(ciphertext[i].a.x),y:BigInt(ciphertext[i].a.y)});
   const b=bn254.ProjectivePoint.fromAffine({x:BigInt(ciphertext[i].b.x),y:BigInt(ciphertext[i].b.y)});
   c[fake]=scalar();z[fake]=scalar();
   u[fake]=G.multiply(z[fake]).subtract(a.multiply(c[fake]));
   v[fake]=Y.multiply(z[fake]).subtract((fake?b.subtract(G):b).multiply(c[fake]));
   const witness=scalar();u[claimed]=G.multiply(witness);v[claimed]=Y.multiply(witness);
   c[claimed]=mod(challenge('APVS_BIT_V1',i,[u[0],v[0],u[1],v[1]])-c[fake]);
   z[claimed]=mod(witness+c[claimed]*random[i]);
   return {c0:String(c[0]),c1:String(c[1]),z0:String(z[0]),z1:String(z[1])};
  });
  const witness=scalar(),sumC=challenge('APVS_SUM_V1',null,[G.multiply(witness),Y.multiply(witness)]);
  return {ciphertext,proofs,sumC:String(sumC),sumZ:String(mod(witness+sumC*random.reduce((a,b)=>a+b,0n))),domain};
 }
 const first=await payload(1);
 for(const bits of [[0,0,0],[1,1,0],[2,0,0]]){
  await t.test('reject invalid plaintext vector '+bits.join(','),async()=>{
   const p=await payload(0);
   p.ballot=adversarialVector(p.auth.serial,bits);
   const sig=Signature.from(await p.wallet.signMessage(getBytes(p.ballot.domain)));
   Object.assign(p.auth,{v:sig.v,r:sig.r,s:sig.s});
   await assert.rejects(send(p));
  });
 }
 await t.test('bad binary proof',async()=>{
  const p=structuredClone({...first,wallet:undefined});p.ballot.proofs[0].c0='0';
  await assert.rejects(send(p));
 });
 await t.test('bad sum proof',async()=>{
  const p=structuredClone({...first,wallet:undefined});p.ballot.sumC='0';await assert.rejects(send(p));
 });
 await t.test('malformed ciphertext with fresh ballot authorization',async()=>{
  const p=structuredClone({...first,wallet:undefined});p.ballot.ciphertext[0].a={x:'1',y:'1'};
  const sig=Signature.from(await first.wallet.signMessage(getBytes(ballotContext(e,p.auth.serial,p.ballot.ciphertext))));
  Object.assign(p.auth,{v:sig.v,r:sig.r,s:sig.s});await assert.rejects(send(p));
 });
 await t.test('wrong credential',async()=>{
  const p=structuredClone({...first,wallet:undefined});p.auth.signature='0x'+'00'.repeat(256);await assert.rejects(send(p));
 });
 await t.test('cross-election authorization and proof replay blocked',async()=>{
  const other=secretElection(await deploy('Replay target',Buffer.from(jwk.n,'base64url'),keys.publicKey));
  await (await other.activate(e.names,[relay.address],e.from,e.until)).wait();
  await assert.rejects(other.connect(relay).castSecret(first.auth,first.ballot.ciphertext,first.ballot.proofs,first.ballot.sumC,first.ballot.sumZ));
 });
 await t.test('changed ciphertext signature blocked',async()=>{
  const p=structuredClone({...first,wallet:undefined});
  p.ballot.ciphertext=encryptBallot(e,p.auth.serial,2).ciphertext;
  await assert.rejects(send(p));
 });
 await t.test('valid encrypted votes',async()=>{
  await send(first);await send(await payload(2));assert.equal(await c.ballotCount(),2n);
  assert.equal(await c.totals(1),0n);
 });
 await t.test('duplicate credential',()=>assert.rejects(send(first)));
 await t.test('plaintext and anonymous bypasses disabled',async()=>{
  await assert.rejects(c.vote(0,27,'0x'+'00'.repeat(32),'0x'+'00'.repeat(32)));
  await assert.rejects(c.cast(first.auth.prefix,first.auth.serial,first.auth.key,first.auth.signature,0,first.auth.v,first.auth.r,first.auth.s));
 });
 const aggregate=await Promise.all(e.names.map(async(_,i)=>{
  const v=await c.aggregate(i);return {a:{x:String(v.a.x),y:String(v.a.y)},b:{x:String(v.b.x),y:String(v.b.y)}};
 }));
 const tally=decryptTally(e,keys.secret,aggregate,2);
 assert.deepEqual(tally.counts,[0,1,1]);
 await t.test('early tally blocked',()=>assert.rejects(c.publishTally(tally.counts,tally.challenges,tally.responses)));
 await (await c.advance()).wait();await (await c.advance()).wait();
 await t.test('unverified finalization blocked',()=>assert.rejects(c.advance()));
 await t.test('incorrect tally blocked',()=>assert.rejects(c.publishTally([1,1,0],tally.challenges,tally.responses)));
 await t.test('correct aggregate decryption verified',async()=>{
  await (await c.publishTally(tally.counts,tally.challenges,tally.responses)).wait();
  await (await c.advance()).wait();assert.equal(await c.stage(),4n);
  assert.deepEqual(await Promise.all(e.names.map((_,i)=>c.totals(i))),[0n,1n,1n]);
 });
 await t.test('empty election can finalize with verified zero tally',async()=>{
  const empty=secretElection(await deploy('Empty secret election',Buffer.from(jwk.n,'base64url'),keys.publicKey));
  await (await empty.activate(e.names,[relay.address],e.from,e.until)).wait();
  await (await empty.advance()).wait();await (await empty.advance()).wait();
  const result=decryptTally({...e,address:empty.target},keys.secret,[],0);
  await (await empty.publishTally(result.counts,result.challenges,result.responses)).wait();
  await (await empty.advance()).wait();
  assert.equal(await empty.stage(),4n);
 });
 await t.test('final result immutable',()=>assert.rejects(c.publishTally(tally.counts,tally.challenges,tally.responses)));
});
