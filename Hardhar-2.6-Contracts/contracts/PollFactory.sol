// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Poll} from "./Poll.sol";
import {PollRegistry} from "./PollRegistry.sol";
import "@semaphore-protocol/contracts/interfaces/ISemaphore.sol";

contract PollFactory {
    ISemaphore public immutable semaphore;
    PollRegistry public immutable pollRegistry;
    uint256 public constant MAX_ACTIVE_POLLS_PER_ISSUER = 10;

    uint256 public constant MIN_POLL_DURATION = 1 hours;
    uint256 public constant MAX_POLL_DURATION = 30 days;

    event PollCreated(
        address indexed pollAddress,
        address indexed issuer,
        string pollMetadataCID,
        uint256 closingTime,
        uint256 groupId
    );

    constructor(address _registryAddress, address _semaphoreAddress) {
        require(_registryAddress != address(0), "Factory: Registry address cannot be zero");
        require(_semaphoreAddress != address(0), "Factory: Semaphore address cannot be zero");
        pollRegistry = PollRegistry(_registryAddress);
        semaphore = ISemaphore(_semaphoreAddress); 
    }

    /**
     * @notice Cria uma nova votação com uma duração definida pelo usuário.
     * @param _pollMetadataCID O CID do IPFS com os metadados da votação.
     * @param _durationInSeconds A duração da votação em segundos.
     */
    function createPoll(string memory _pollMetadataCID, uint256 _durationInSeconds) public {
        require(
            _durationInSeconds >= MIN_POLL_DURATION && _durationInSeconds <= MAX_POLL_DURATION,
            "PollFactory: Duration is outside the allowed range (1hr - 30days)"
        );
        

        bytes memory cidBytes = bytes(_pollMetadataCID);
        require(cidBytes.length > 30 && cidBytes.length < 100, "PollFactory: CID length is out of reasonable range");
        
  
        uint256 activePolls = pollRegistry.activePollsBy(msg.sender);
        require(activePolls < MAX_ACTIVE_POLLS_PER_ISSUER, "PollFactory: Active poll limit reached");

        uint256 newGroupId = semaphore.createGroup(msg.sender);

        Poll newPoll = new Poll(
            _pollMetadataCID,
            msg.sender,
            address(pollRegistry),
            _durationInSeconds,
            address(semaphore),
            newGroupId
        );

        pollRegistry.registerAndIncrement(address(newPoll), msg.sender);
        
        uint256 pollClosingTime = newPoll.closingTime();

        emit PollCreated(address(newPoll), msg.sender, _pollMetadataCID, pollClosingTime, newGroupId);
    }
}