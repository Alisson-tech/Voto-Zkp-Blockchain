import { HardhatUserConfig } from "hardhat/config";
// 🚨 CORREÇÃO: Importe o plugin Ignition Ethers e o plugin Hardhat Ethers diretamente.
// Hardhat irá carregá-los a partir desta importação.
import "@nomicfoundation/hardhat-ethers";
import "@nomicfoundation/hardhat-ignition-ethers"; 
import "hardhat-dependency-compiler";
import "@typechain/hardhat";
import "@nomicfoundation/hardhat-chai-matchers"; 

// É ALTAMENTE recomendado usar variáveis de ambiente (process.env) para chaves privadas.
// Por favor, garanta que a chave seja carregada com process.env e que o 'dotenv' esteja configurado.
const BESU_WALLET_PRIVATE_KEY = "0x8f2a55949038a9610f50fb23b5883af3b4ecb3c3bb792cbcefbd1542c692be63";

const config: HardhatUserConfig = {
    // 🚨 REMOVEMOS A PROPRIEDADE 'plugins' AQUI para resolver o erro de tipagem.
    // O Hardhat já carregou os plugins através das instruções de importação acima.
    
    solidity: {
        version: "0.8.23",
        settings: {
            optimizer: { enabled: true, runs: 200 },
        },
    },
    networks: {
        besuLocal: {
            url: "http://127.0.0.1:8545",
            chainId: 1337,
            accounts: [
                BESU_WALLET_PRIVATE_KEY
            ],
        },
    },
    paths: {
        sources: "./contracts",
        cache: "./cache",
        artifacts: "./artifacts",
    },
    dependencyCompiler: {
        paths: [
            "@semaphore-protocol/contracts/Semaphore.sol",
            "@semaphore-protocol/contracts/base/SemaphoreVerifier.sol"
        ]
    }
};

export default config;