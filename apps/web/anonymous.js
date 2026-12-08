import {encryptBallot} from './secret.mjs';
import {RSABSSA} from '@cloudflare/blindrsa-ts';
import {Wallet,AbiCoder,Signature,getBytes,hexlify,keccak256} from 'ethers';
const suite=RSABSSA.SHA384.PSS.Randomized();
const encode=(types,values)=>keccak256(AbiCoder.defaultAbiCoder().encode(types,values));
export async function requestCredential(e){
 const slot='credential:'+e.address;
 let state=JSON.parse(sessionStorage.getItem(slot));
 if(state?.sig)return state;
 const key=await crypto.subtle.importKey('jwk',{kty:'RSA',e:'AQAB',n:e.modulus},{name:'RSA-PSS',hash:'SHA-384'},true,['verify']);
 if(!state){
  const wallet=Wallet.createRandom(),serial=hexlify(crypto.getRandomValues(new Uint8Array(32)));
  const domain=encode(['uint256','address','bytes32','address'],[31337,e.address,serial,wallet.address]);
  const message=suite.prepare(getBytes(domain));
  const {blindedMsg,inv}=await suite.blind(key,message);
  state={serial,privateKey:wallet.privateKey,message:hexlify(message),inv:hexlify(inv),blind:hexlify(blindedMsg).slice(2)};
  sessionStorage.setItem(slot,JSON.stringify(state));
 }
 const res=await fetch('/api/issue',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({address:e.address,blind:state.blind})});
 const data=await res.json();if(!res.ok)throw Error(data.error);
 const sig=await suite.finalize(key,getBytes(state.message),getBytes('0x'+data.signature),getBytes(state.inv));
 state={privateKey:state.privateKey,serial:state.serial,prefix:state.message.slice(0,66),sig:hexlify(sig)};
 sessionStorage.setItem(slot,JSON.stringify(state));return state;
}
export async function castAnonymous(e,choice){
 const state=await requestCredential(e),wallet=new Wallet(state.privateKey);
 const digest=encode(['uint256','address','bytes32','uint256'],[31337,e.address,state.serial,choice]);
 const {v,r,s}=Signature.from(await wallet.signMessage(getBytes(digest)));
 const res=await fetch('/api/anonymous',{credentials:'omit',referrerPolicy:'no-referrer',method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({address:e.address,args:[state.prefix,state.serial,wallet.address,state.sig,choice,v,r,s]})});
 const data=await res.json();if(!res.ok)throw Error(data.error);return data;
}

export async function castSecret(e,choice){
 const state=await requestCredential(e),wallet=new Wallet(state.privateKey);
 const ballot=encryptBallot(e,state.serial,choice);
 const {v,r,s}=Signature.from(await wallet.signMessage(getBytes(ballot.domain)));
 const auth={prefix:state.prefix,serial:state.serial,key:wallet.address,signature:state.sig,v,r,s};
 const response=await fetch('/api/secret',{credentials:'omit',referrerPolicy:'no-referrer',method:'POST',
  headers:{'Content-Type':'application/json'},body:JSON.stringify({address:e.address,auth,...ballot})});
 const data=await response.json();if(!response.ok)throw Error(data.error);return data;
}