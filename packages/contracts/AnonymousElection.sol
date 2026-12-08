// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
import "./ShortSHA384.sol";
import "./PublicElection.sol";

contract AnonymousElection is PublicElection {
    bytes public modulus;
    mapping(bytes32 => bool) public spent;
    constructor(string memory name, bytes memory n) PublicElection(name) {
        require(n.length==256 && uint8(n[0])>=128);
        modulus=n;
    }
    function vote(uint,uint8,bytes32,bytes32) external pure override {revert("anonymous credential required");}
    function verify(bytes32 prefix,bytes32 serial,address key,bytes calldata signature) public view returns(bool){
        bytes memory n=modulus;
        if(signature.length!=256)return false;
        bool smaller;
        for(uint i;i<256;i++){if(signature[i]!=n[i]){smaller=signature[i]<n[i];break;}}
        if(!smaller)return false;
        (bool ok,bytes memory em)=address(5).staticcall(abi.encodePacked(uint(256),uint(3),uint(256),signature,hex"010001",n));
        if(!ok || em.length!=256 || em[255]!=0xbc || uint8(em[0])>=128)return false;
        bytes memory h=new bytes(48);
        for(uint i;i<48;i++)h[i]=em[207+i];
        bytes memory salt=new bytes(48);
        for(uint32 j;j<5;j++){
            bytes memory mask=ShortSHA384.hash(abi.encodePacked(h,j));
            for(uint k;k<48;k++){
                uint i=uint(j)*48+k;if(i>=207)break;
                uint8 b=uint8(em[i]^mask[k]);if(i==0)b&=127;
                if(i<158 && b!=0 || i==158 && b!=1)return false;
                if(i>158)salt[i-159]=bytes1(b);
            }
        }
        bytes32 domain=keccak256(abi.encode(block.chainid,address(this),serial,key));
        bytes memory digest=ShortSHA384.hash(abi.encodePacked(prefix,domain));
        return keccak256(h)==keccak256(ShortSHA384.hash(abi.encodePacked(bytes8(0),digest,salt)));
    }
    function cast(bytes32 prefix,bytes32 serial,address key,bytes calldata sig,uint choice,uint8 v,bytes32 r,bytes32 s) external virtual {
        require(stage==Stage.Active && block.timestamp>=start && block.timestamp<end && choice<candidates.length,"invalid poll or choice");
        require(!spent[serial] && key!=address(0),"credential spent or invalid");
        bytes32 ballot=keccak256(abi.encode(block.chainid,address(this),serial,choice));
        require(ecrecover(keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32",ballot)),v,r,s)==key,"ballot signature");
        require(verify(prefix,serial,key,sig),"credential signature");
        spent[serial]=true;totals[choice]++;emit Ballot(key,choice);
    }
}
