import {RSABSSA} from '@cloudflare/blindrsa-ts';
export const suite=RSABSSA.SHA384.PSS.Randomized();
export async function issuerKey(){
 const pair=await suite.generateKey({modulusLength:2048,publicExponent:new Uint8Array([1,0,1])});
 return crypto.subtle.exportKey('jwk',pair.privateKey);
}
export async function blindSign(jwk,hex){
 const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSA-PSS',hash:'SHA-384'},true,['sign']);
 return Buffer.from(await suite.blindSign(key,Buffer.from(hex,'hex'))).toString('hex');
}
