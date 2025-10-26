// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

contract PollRegistry is Ownable {
    struct PollInfo {
        address issuer;
        bool isActive;
    }

    mapping(address => uint256) public activePollsBy;
    mapping(address => bool) public isFactoryAuthorized;
    mapping(address => PollInfo) public registeredPolls;


    constructor() Ownable(msg.sender) {}

    function setFactoryAuthorization(address _factory, bool _isAuthorized) external onlyOwner {
        isFactoryAuthorized[_factory] = _isAuthorized;
    }

    /**
     * @notice Chamado pela PollFactory para registrar um novo Poll e incrementar o contador.
     * @param _pollAddress O endereço do novo contrato Poll.
     * @param _issuer O endereço do criador da votação.
     */
    function registerAndIncrement(address _pollAddress, address _issuer) external {
        require(isFactoryAuthorized[msg.sender], "Registry: Caller is not an authorized factory");
        require(_pollAddress != address(0), "Registry: Poll address cannot be zero");
        
        registeredPolls[_pollAddress] = PollInfo({
            issuer: _issuer,
            isActive: true
        });
        
        activePollsBy[_issuer]++;
    }
    
    /**
     * @notice Chamado por um contrato Poll para se marcar como encerrado e decrementar o contador.
     * A função agora verifica se o chamador (msg.sender) é um Poll ativo e registrado.
     */
    function decrement() external {
        PollInfo storage poll = registeredPolls[msg.sender];
        
        require(poll.isActive, "Registry: Poll is not active or not registered");

        poll.isActive = false;

        if (activePollsBy[poll.issuer] > 0) {
            activePollsBy[poll.issuer]--;
        }
    }
}