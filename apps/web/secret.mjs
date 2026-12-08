import {bn254} from '@noble/curves/bn254';
import {AbiCoder,keccak256,getBytes,hexlify} from 'ethers';

const Point = bn254.ProjectivePoint;
const G = Point.BASE;
const zero = Point.ZERO;
const Q = bn254.CURVE.n;
const coder = AbiCoder.defaultAbiCoder();
const pointType = 'tuple(uint256 x,uint256 y)';
export const cipherType = 'tuple(tuple(uint256 x,uint256 y) a,tuple(uint256 x,uint256 y) b)';
const mod = n => (n % Q + Q) % Q;
const hash = (types,values) => keccak256(coder.encode(types,values));
const scalarHash = (types,values) => BigInt(hash(types,values)) % Q;
const read = p => BigInt(p.x ?? p[0]) === 0n && BigInt(p.y ?? p[1]) === 0n
    ? zero : Point.fromAffine({x:BigInt(p.x ?? p[0]),y:BigInt(p.y ?? p[1])});
const pack = p => p.equals(zero) ? {x:'0',y:'0'} : Object.fromEntries(Object.entries(p.toAffine()).map(([k,v])=>[k,String(v)]));
const mul = (p,n) => n === 0n || p.equals(zero) ? zero : p.multiply(mod(n));
function randomScalar() {
    while(true) {
        const n = BigInt(hexlify(crypto.getRandomValues(new Uint8Array(32))));
        if(n > 0n && n < Q) return n;
    }
}
export function generateSecretKey() {
    const secret = randomScalar();
    return {secret:String(secret),publicKey:pack(mul(G,secret))};
}
export function ballotContext(e,serial,ciphertext) {
    return hash(['uint256','address',pointType,'bytes32','uint256','uint256','uint256',cipherType+'[]'],
        [31337,e.address,e.encryptionKey,serial,e.names.length,e.from,e.until,ciphertext]);
}
function commitments(y,a,b,c,z) {
    return [mul(G,z).subtract(mul(a,c)),mul(y,z).subtract(mul(b,c))];
}
function challenge(tag,domain,index,points) {
    return scalarHash(['string','bytes32',...(index === null ? [] : ['uint256']),...points.map(()=>pointType)],
        [tag,domain,...(index === null ? [] : [index]),...points.map(pack)]);
}
export function encryptBallot(e,serial,choice) {
    if(!Number.isInteger(choice) || choice < 0 || choice >= e.names.length) throw Error('Lựa chọn không hợp lệ');
    const y = read(e.encryptionKey);
    const randomness = e.names.map(()=>randomScalar());
    const ciphertext = randomness.map((r,i)=>({a:pack(mul(G,r)),b:pack(mul(y,r).add(i === choice ? G : zero))}));
    const domain = ballotContext(e,serial,ciphertext);
    const proofs = randomness.map((r,i)=>{
        const bit = i === choice ? 1 : 0;
        const fake = 1-bit;
        const c = [0n,0n],z = [0n,0n],u = [],v = [];
        c[fake] = randomScalar();
        z[fake] = randomScalar();
        const a = read(ciphertext[i].a),b = read(ciphertext[i].b);
        [u[fake],v[fake]] = commitments(y,a,b.subtract(fake ? G : zero),c[fake],z[fake]);
        const witness = randomScalar();
        u[bit] = mul(G,witness); v[bit] = mul(y,witness);
        c[bit] = mod(challenge('APVS_BIT_V1',domain,i,[u[0],v[0],u[1],v[1]])-c[fake]);
        z[bit] = mod(witness+c[bit]*r);
        return {c0:String(c[0]),z0:String(z[0]),c1:String(c[1]),z1:String(z[1])};
    });
    const witness = randomScalar();
    const sumC = challenge('APVS_SUM_V1',domain,null,[mul(G,witness),mul(y,witness)]);
    const sumZ = mod(witness+sumC*mod(randomness.reduce((a,b)=>a+b,0n)));
    return {ciphertext,proofs,sumC:String(sumC),sumZ:String(sumZ),domain};
}
export function decryptTally(e,secret,aggregate,ballotCount) {
    const x = BigInt(secret);
    if(!mul(G,x).equals(read(e.encryptionKey))) throw Error('Encryption key mismatch');
    const counts = [],challenges = [],responses = [];
    for(let i=0;i<e.names.length;i++) {
        const cipher = aggregate[i] ?? {a:pack(zero),b:pack(zero)};
        const a = read(cipher.a),b = read(cipher.b);
        const plain = b.subtract(mul(a,x));
        let count = 0,expected = zero;
        while(!expected.equals(plain) && count <= ballotCount) { expected = expected.add(G); count++; }
        if(count > ballotCount) throw Error('Invalid aggregate plaintext');
        const domain = hash(['uint256','address',pointType,'uint256','uint256',cipherType,'uint256'],
            [31337,e.address,e.encryptionKey,ballotCount,i,cipher,count]);
        const witness = randomScalar();
        const c = challenge('APVS_TALLY_V1',domain,null,[mul(G,witness),mul(a,witness)]);
        counts.push(count); challenges.push(String(c)); responses.push(String(mod(witness+c*x)));
    }
    return {counts,challenges,responses};
}
