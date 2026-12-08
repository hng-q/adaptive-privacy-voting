import fs from 'node:fs';
import solc from 'solc';
import {JsonRpcProvider,Contract,ContractFactory,Wallet,Signature,AbiCoder,keccak256,getBytes} from 'ethers';
import {createHmac} from 'node:crypto';
const sources=Object.fromEntries(fs.readdirSync('packages/contracts').filter(n=>n.endsWith('.sol')).map(n=>[n,{content:fs.readFileSync('packages/contracts/'+n,'utf8')}]));
const compiled=JSON.parse(solc.compile(JSON.stringify({language:'Solidity',sources,settings:{viaIR:true,optimizer:{enabled:true,runs:200},evmVersion:'paris',outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}}})));
if(compiled.errors?.some(e=>e.severity==='error')) throw Error(compiled.errors.map(e=>e.formattedMessage).join('\n'));
const artifact=compiled.contracts['PublicElection.sol'].PublicElection;
const secretArtifact=compiled.contracts['SecretElection.sol'].SecretElection;
const anon=compiled.contracts['AnonymousElection.sol'].AnonymousElection;
export const provider=new JsonRpcProvider('http://127.0.0.1:8545',undefined,{cacheTimeout:-1});
if((await provider.getNetwork()).chainId!==31337n) throw Error('Local chain 31337 required');
export const admin=await provider.getSigner(0), relay=await provider.getSigner(1);
export function election(address){return new Contract(address,[...artifact.abi,...anon.abi.filter(item=>['cast','verify','spent','modulus'].includes(item.name))],admin)}
export function secretElection(address){return new Contract(address,secretArtifact.abi,admin)}
export async function deploy(title,n,key){
 const build=key?secretArtifact:n?anon:artifact;
 const c=await new ContractFactory(build.abi,build.evm.bytecode.object,admin).deploy(title,...(n?[n]:[]),...(key?[key]:[]));
 await c.waitForDeployment(); return c.target;
}
export function identity(secret,address,user){
 return new Wallet('0x'+createHmac('sha256',secret).update(address+'|'+user).digest('hex'));
}
export async function sign(wallet,address,choice){
 const digest=keccak256(AbiCoder.defaultAbiCoder().encode(['uint256','address','uint256'],[31337,address,choice]));
 return Signature.from(await wallet.signMessage(getBytes(digest)));
}
