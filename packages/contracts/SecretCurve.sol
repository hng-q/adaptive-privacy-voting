// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

library SecretCurve {
    uint internal constant P = 21888242871839275222246405745257275088696311157297823662689037894645226208583;
    uint internal constant Q = 21888242871839275222246405745257275088548364400416034343698204186575808495617;
    struct Point { uint x; uint y; }
    function add(Point memory a, Point memory b) internal view returns(Point memory) {
        (bool ok, bytes memory result) = address(6).staticcall(abi.encode(a,b));
        require(ok && result.length == 64, "invalid curve point");
        return abi.decode(result,(Point));
    }
    function mul(Point memory a, uint scalar) internal view returns(Point memory) {
        (bool ok, bytes memory result) = address(7).staticcall(abi.encode(a,scalar));
        require(ok && result.length == 64, "invalid curve point");
        return abi.decode(result,(Point));
    }
    function neg(Point memory a) internal pure returns(Point memory) {
        require(a.x < P && a.y < P, "noncanonical point");
        return Point(a.x,a.y == 0 ? 0 : P-a.y);
    }
    function equal(Point memory a, Point memory b) internal pure returns(bool) {
        return a.x == b.x && a.y == b.y;
    }
    // Chaum-Pedersen transcript proving log_G(A) = log_Y(B).
    function commitments(Point memory y, Point memory a, Point memory b, uint c, uint z)
        internal view returns(Point memory u, Point memory v)
    {
        require(c < Q && z < Q,"noncanonical scalar");
        u = add(mul(Point(1,2),z),neg(mul(a,c)));
        v = add(mul(y,z),neg(mul(b,c)));
    }
}
