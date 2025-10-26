// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

// Importações essenciais
import "@semaphore-protocol/contracts/interfaces/ISemaphore.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";

import {PollRegistry} from "./PollRegistry.sol";

contract Poll {
    using ECDSA for bytes32;
    using MessageHashUtils for bytes32;

    uint256 private constant GROUP_MERKLE_TREE_DEPTH = 20;
    address public immutable issuerAddress; 
    string public pollMetadataCID; 
    PollRegistry public immutable pollRegistry; 
    uint256 public immutable closingTime; 

    // --- Lógica de Votação e ZKP ---
    ISemaphore public immutable semaphore; 
    uint256 public immutable groupId; 
    
    mapping(uint256 => uint256) public voteCounts;

    bool public isOpen = true;
    event PollEnded(uint256 endedAt);

    modifier whenActive() {
        if (block.timestamp >= closingTime) {
            isOpen = false;
            emit PollEnded(block.timestamp);
            revert("Poll: Voting is closed");
        }
        require(isOpen, "Poll: Voting is closed");
        _;
    }

    constructor(
        string memory _pollMetadataCID,
        address _issuerAddress,
        address _registryAddress,
        uint256 _durationInSeconds,
        address _semaphoreAddress,
        uint256 _groupId 
    ) {
        pollMetadataCID = _pollMetadataCID;
        issuerAddress = _issuerAddress;
        pollRegistry = PollRegistry(_registryAddress);
        closingTime = block.timestamp + _durationInSeconds;

        semaphore = ISemaphore(_semaphoreAddress); 
        groupId  = _groupId;
    }

    /**
     * @notice Permite que um eleitor se junte ao grupo de votação
     * provando que tem uma assinatura do "Carimbador".
     * @param _identityCommitment O hash público da identidade Semaphore do eleitor.
     * @param _signature A assinatura do issuer sobre o _identityCommitment.
     */
    function joinGroupWithSignature(uint256 _identityCommitment, bytes memory _signature) external whenActive {

        bytes32 messageHash = keccak256(abi.encodePacked(_identityCommitment, address(this)));
        bytes32 signedMessageHash = messageHash.toEthSignedMessageHash();

        address recoveredAddress = signedMessageHash.recover(_signature);
        require(recoveredAddress == issuerAddress, "Poll: Invalid signature for this poll");
        
        semaphore.addMember(groupId, _identityCommitment);
    }

    /**
     * @notice Permite que um membro do grupo vote anonimamente usando ZKP.
     * @param _voteOption O índice da opção de voto (ex: 0 para "Sim", 1 para "Não").
     * @param _merkleTreeRoot A raiz da árvore Merkle do grupo no momento do voto.
     * @param _nullifierHash O hash que previne voto duplo.
     * @param _proof A prova ZKP gerada pelo eleitor.
     */
    function castVote(
        uint256 _voteOption,
        uint256 _merkleTreeRoot,
        uint256 _nullifierHash,
        uint256[8] memory _proof
    ) external whenActive {

        ISemaphore.SemaphoreProof memory semaphoreProof = ISemaphore.SemaphoreProof({
            merkleTreeDepth: GROUP_MERKLE_TREE_DEPTH, 
            merkleTreeRoot: _merkleTreeRoot,
            nullifier: _nullifierHash,
            message: _voteOption, 
            scope: uint256(uint160(address(this))), 
            points: _proof
        });

        semaphore.validateProof(groupId, semaphoreProof);

        voteCounts[_voteOption]++;
    }

        /**
     * @notice Retorna a contagem de votos para um conjunto de opções de voto.
     * @param _voteOptions Um array com os índices das opções de voto (ex: [0, 1] para "Sim" e "Não").
     * @return Um array com a contagem de votos correspondente a cada opção.
     */
    function getResults(uint256[] memory _voteOptions) external view returns (uint256[] memory) {
        uint256[] memory results = new uint256[](_voteOptions.length);
        
        for (uint256 i = 0; i < _voteOptions.length; i++) {
            results[i] = voteCounts[_voteOptions[i]];
        }
        
        return results;
    }
    
    function endPoll() public {
        require(isOpen, "Poll: Already closed");
        require(msg.sender == issuerAddress, "Poll: Only the issuer can end the poll early");
        isOpen = false;
        pollRegistry.decrement();
        emit PollEnded(block.timestamp);
    }
}