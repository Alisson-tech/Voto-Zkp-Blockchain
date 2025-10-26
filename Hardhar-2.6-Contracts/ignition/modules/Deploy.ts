import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const DeploymentModule = buildModule("DeployModule", (m) => {

    const poseidonT3 = m.contract("PoseidonT3", []); 

    const semaphoreVerifier = m.contract("SemaphoreVerifier", [])

    const semaphore = m.contract(
        "Semaphore", 
        [semaphoreVerifier], // Argumentos do construtor
        {
            libraries: {

                "poseidon-solidity/PoseidonT3.sol:PoseidonT3": poseidonT3, 
            },
        }
    );

    const pollRegistry = m.contract("PollRegistry", []);

    const pollFactory = m.contract("PollFactory", [pollRegistry, semaphore]);

    return {
        semaphoreVerifier,
        semaphore,
        pollRegistry,
        pollFactory
    };
});

export default DeploymentModule;