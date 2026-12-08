// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
import "./AnonymousElection.sol";
import "./SecretCurve.sol";

contract SecretElection is AnonymousElection {
    using SecretCurve for SecretCurve.Point;
    uint constant Q = 21888242871839275222246405745257275088548364400416034343698204186575808495617;
    struct Cipher { SecretCurve.Point a; SecretCurve.Point b; }
    struct Proof { uint c0; uint z0; uint c1; uint z1; }
    struct Authorization { bytes32 prefix; bytes32 serial; address key; bytes signature; uint8 v; bytes32 r; bytes32 s; }
    SecretCurve.Point public encryptionKey;
    Cipher[] public aggregate;
    uint public ballotCount;
    bool public tallied;
    event EncryptedBallot(bytes32 indexed serial, bytes32 ciphertextHash);
    constructor(string memory name, bytes memory n, SecretCurve.Point memory key) AnonymousElection(name,n) {
        require(key.x != 0 || key.y != 0,"zero key");
        key.mul(1);
        encryptionKey = key;
    }
    function cast(bytes32,bytes32,address,bytes calldata,uint,uint8,bytes32,bytes32) external pure override {
        revert("encrypted ballot required");
    }
    function context(bytes32 serial, Cipher[] calldata ciphertext) public view returns(bytes32) {
        return keccak256(abi.encode(block.chainid,address(this),encryptionKey,serial,candidates.length,start,end,ciphertext));
    }
    function checkBit(bytes32 domain, uint index, Cipher calldata cipher, Proof calldata proof) internal view {
        require(cipher.a.x != 0 || cipher.a.y != 0,"zero randomness");
        (SecretCurve.Point memory u0,SecretCurve.Point memory v0) =
            SecretCurve.commitments(encryptionKey,cipher.a,cipher.b,proof.c0,proof.z0);
        (SecretCurve.Point memory u1,SecretCurve.Point memory v1) =
            SecretCurve.commitments(encryptionKey,cipher.a,cipher.b.add(SecretCurve.Point(1,2).neg()),proof.c1,proof.z1);
        uint challenge = uint(keccak256(abi.encode("APVS_BIT_V1",domain,index,u0,v0,u1,v1))) % Q;
        require(addmod(proof.c0,proof.c1,Q) == challenge,"invalid binary proof");
    }
    function castSecret(Authorization calldata auth, Cipher[] calldata ciphertext, Proof[] calldata proofs, uint sumC, uint sumZ) external {
        require(stage == Stage.Active && block.timestamp >= start && block.timestamp < end,"poll closed");
        require(ciphertext.length == candidates.length && proofs.length == ciphertext.length,"invalid vector");
        require(!spent[auth.serial] && auth.key != address(0),"credential spent or invalid");
        bytes32 domain = context(auth.serial,ciphertext);
        require(ecrecover(keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32",domain)),auth.v,auth.r,auth.s) == auth.key,"ballot signature");
        require(verify(auth.prefix,auth.serial,auth.key,auth.signature),"credential signature");
        Cipher memory sum;
        for(uint i; i < ciphertext.length; ++i) {
            checkBit(domain,i,ciphertext[i],proofs[i]);
            sum.a = sum.a.add(ciphertext[i].a);
            sum.b = sum.b.add(ciphertext[i].b);
        }
        (SecretCurve.Point memory u,SecretCurve.Point memory v) =
            SecretCurve.commitments(encryptionKey,sum.a,sum.b.add(SecretCurve.Point(1,2).neg()),sumC,sumZ);
        require(sumC == uint(keccak256(abi.encode("APVS_SUM_V1",domain,u,v))) % Q,"invalid one-hot proof");
        spent[auth.serial] = true;
        if(aggregate.length == 0) for(uint i; i < ciphertext.length; ++i) aggregate.push();
        for(uint i; i < ciphertext.length; ++i) {
            aggregate[i].a = aggregate[i].a.add(ciphertext[i].a);
            aggregate[i].b = aggregate[i].b.add(ciphertext[i].b);
        }
        ballotCount++;
        emit EncryptedBallot(auth.serial,keccak256(abi.encode(ciphertext)));
    }
    function publishTally(uint[] calldata counts, uint[] calldata challenges, uint[] calldata responses) external owner {
        require(stage == Stage.Tallying && !tallied,"tally unavailable");
        require(counts.length == candidates.length && challenges.length == counts.length && responses.length == counts.length,"invalid tally size");
        uint total;
        for(uint i; i < counts.length; ++i) {
            require(counts[i] <= ballotCount,"invalid count");
            Cipher memory cipher;
            if(aggregate.length > 0) cipher = aggregate[i];
            SecretCurve.Point memory decrypted = cipher.b.add(SecretCurve.Point(1,2).mul(counts[i]).neg());
            // Proof log_G(publicKey) = log_aggregateA(decryptionFactor).
            (SecretCurve.Point memory u,SecretCurve.Point memory v) =
                SecretCurve.commitments(cipher.a,encryptionKey,decrypted,challenges[i],responses[i]);
            bytes32 domain = keccak256(abi.encode(block.chainid,address(this),encryptionKey,ballotCount,i,cipher,counts[i]));
            require(challenges[i] == uint(keccak256(abi.encode("APVS_TALLY_V1",domain,u,v))) % Q,"invalid decryption proof");
            totals[i] = counts[i];
            total += counts[i];
        }
        require(total == ballotCount,"invalid tally sum");
        tallied = true;
    }
    function advance() external override owner {
        require(stage >= Stage.Active && stage < Stage.Finalized,"invalid transition");
        require(stage != Stage.Tallying || tallied,"verified tally required");
        stage = Stage(uint(stage)+1);
        emit Transition(stage);
    }
}
