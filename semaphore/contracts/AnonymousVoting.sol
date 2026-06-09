// SPDX-License-Identifier: MIT
pragma solidity >=0.8.23 <0.9.0;

import {ISemaphore} from "@semaphore-protocol/contracts/interfaces/ISemaphore.sol";

contract AnonymousVoting {
    error InvalidChoice(uint256 choice);
    error WrongProofMessage(uint256 expected, uint256 actual);
    error WrongProofScope(uint256 expected, uint256 actual);

    ISemaphore public immutable semaphore;
    uint256 public immutable groupId;
    uint256 public immutable ballotScope;

    mapping(uint256 => uint256) public voteCounts;
    uint256 public totalVotes;

    event VoterRegistered(uint256 indexed groupId, uint256 identityCommitment);
    event AnonymousVoteAccepted(
        uint256 indexed groupId,
        uint256 indexed scope,
        uint256 choice,
        uint256 nullifier,
        uint256 merkleTreeRoot
    );

    constructor(ISemaphore _semaphore, uint256 _ballotScope, uint256 merkleTreeDuration) {
        semaphore = _semaphore;
        ballotScope = _ballotScope;
        groupId = _semaphore.createGroup(address(this), merkleTreeDuration);
    }

    function registerVoter(uint256 identityCommitment) external {
        semaphore.addMember(groupId, identityCommitment);
        emit VoterRegistered(groupId, identityCommitment);
    }

    function castVote(uint256 choice, ISemaphore.SemaphoreProof calldata proof) external {
        if (choice != 1 && choice != 2) {
            revert InvalidChoice(choice);
        }

        if (proof.message != choice) {
            revert WrongProofMessage(choice, proof.message);
        }

        if (proof.scope != ballotScope) {
            revert WrongProofScope(ballotScope, proof.scope);
        }

        semaphore.validateProof(groupId, proof);

        voteCounts[choice] += 1;
        totalVotes += 1;

        emit AnonymousVoteAccepted(groupId, ballotScope, choice, proof.nullifier, proof.merkleTreeRoot);
    }
}
