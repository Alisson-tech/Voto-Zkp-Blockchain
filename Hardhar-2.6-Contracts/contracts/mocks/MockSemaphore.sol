// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title MockSemaphore
 * @notice Mock simples do contrato Semaphore para facilitar testes.
 */
contract MockSemaphore {
    uint256 public lastGroupId;
    mapping(uint256 => mapping(uint256 => bool)) public members;

    bool public shouldValidateProofSucceed = true; 
    uint256 public lastNullifierHash;

    struct SemaphoreProof {
        uint256 merkleTreeDepth;
        uint256 merkleTreeRoot;
        uint256 nullifier;
        uint256 message;
        uint256 scope;
        uint256[8] points;
    }

    function setShouldValidateProofSucceed(bool _shouldSucceed) external {
        shouldValidateProofSucceed = _shouldSucceed;
    }

    function createGroup(address) external returns (uint256) {
        lastGroupId++;
        return lastGroupId;
    }

    /**
     * @notice Simula a adição de um membro ao grupo.
     * No mock, apenas registra o identityCommitment como membro do groupId.
     * @param _groupId O ID do grupo.
     * @param _identityCommitment O hash público da identidade Semaphore do eleitor.
     */
    function addMember(uint256 _groupId, uint256 _identityCommitment) external {
        members[_groupId][_identityCommitment] = true;
    }

    function isMember(uint256 _groupId, uint256 _identityCommitment) external view returns (bool) {
        return members[_groupId][_identityCommitment];
    }
    
    /**
     * @notice Simula a validação da prova ZKP.
     * Por padrão, retorna sucesso. Pode ser configurada para falhar.
     * @param _proof A estrutura contendo a prova ZKP e metadados.
     */
    function validateProof(uint256, SemaphoreProof memory _proof) external {

        require(shouldValidateProofSucceed, "MockSemaphore: Proof validation failed intentionally");
        lastNullifierHash = _proof.nullifier;
    }
}