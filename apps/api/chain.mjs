import fs from 'node:fs';
import solc from 'solc';
import {JsonRpcProvider,Contract,ContractFactory,Wallet,Signature,AbiCoder,keccak256,getBytes} from 'ethers';
import {createHmac} from 'node:crypto';
const source=fs.readFileSync('packages/contracts/PublicElection.sol','utf8');
const compiled=JSON.parse(solc.compile(JSON.stringify({language:'Solidity',sources:{'Election.sol':{content:source}},settings:{evmVersion:'paris',outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}}})));
if(compiled.errors?.some(e=>e.severity==='error')) throw Error(compiled.errors.map(e=>e.formattedMessage).join('\n'));
const artifact=compiled.contracts['Election.sol'].PublicElection;
export const provider=new JsonRpcProvider('http://127.0.0.1:8545',undefined,{cacheTimeout:-1});
if((await provider.getNetwork()).chainId!==31337n) throw Error('Local chain 31337 required');
export const admin=await provider.getSigner(0), relay=await provider.getSigner(1);
export function election(address){return new Contract(address,artifact.abi,admin)}
export async function deploy(title){
 const c=await new ContractFactory(artifact.abi,artifact.evm.bytecode.object,admin).deploy(title);
 await c.waitForDeployment(); return c.target;
}
export function identity(secret,address,user){
 return new Wallet('0x'+createHmac('sha256',secret).update(address+'|'+user).digest('hex'));
}
export async function sign(wallet,address,choice){
 const digest=keccak256(AbiCoder.defaultAbiCoder().encode(['uint256','address','uint256'],[31337,address,choice]));
 return Signature.from(await wallet.signMessage(getBytes(digest)));
}
