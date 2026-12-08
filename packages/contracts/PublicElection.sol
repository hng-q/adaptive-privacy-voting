// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

contract PublicElection {
    enum Stage { Draft, Active, Closed, Tallying, Finalized }
    Stage public stage;
    address public immutable admin = msg.sender;
    string public title;
    string[] public candidates;
    uint public start;
    uint public end;
    mapping(address => bool) public eligible;
    mapping(address => bool) public used;
    mapping(uint => uint) public totals;
    event Transition(Stage stage);
    event Ballot(address indexed pseudonym, uint choice);

    constructor(string memory name) { title = name; }
    modifier owner() { require(msg.sender == admin, "admin required"); _; }
    function activate(string[] calldata names, address[] calldata roster, uint from, uint until) external owner {
        require(stage == Stage.Draft && names.length >= 2 && roster.length > 0 && until > from && until > block.timestamp, "invalid setup");
        for(uint i; i < names.length; ++i) candidates.push(names[i]);
        for(uint i; i < roster.length; ++i) eligible[roster[i]] = true;
        start = from;
        end = until;
        stage = Stage.Active;
        emit Transition(stage);
    }
    function advance() external virtual owner {
        require(stage >= Stage.Active && stage < Stage.Finalized, "invalid transition");
        stage = Stage(uint(stage)+1);
        emit Transition(stage);
    }
    function vote(uint choice, uint8 v, bytes32 r, bytes32 s) external virtual {
        require(stage == Stage.Active && block.timestamp >= start && block.timestamp < end, "poll closed");
        require(choice < candidates.length, "invalid candidate");
        bytes32 ballot = keccak256(abi.encode(block.chainid,address(this),choice));
        address voter = ecrecover(keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32",ballot)),v,r,s);
        require(voter != address(0) && eligible[voter] && !used[voter], "ineligible or already voted");
        used[voter] = true;
        totals[choice]++;
        emit Ballot(voter,choice);
    }
}
