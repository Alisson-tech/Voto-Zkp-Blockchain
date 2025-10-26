import { ethers } from "hardhat";
import { Signer } from "ethers";

/**
 * Gera uma assinatura válida para o método `joinGroupWithSignature`
 * 
 * @param signer - O emissor autorizado (ex: owner ou issuerAddress)
 * @param identityCommitment - O hash público da identidade Semaphore do eleitor
 * @param pollAddress - Endereço do contrato Poll
 * @returns { messageHash, signedMessage } - Hash assinado e assinatura correspondente
 */
export async function signIdentityCommitment(
  signer: Signer,
  identityCommitment: bigint | number | string,
  pollAddress: string
): Promise<{ messageHash: string; signedMessage: string }> {
  // Cria o hash da mensagem igual ao contrato
  const messageHash = ethers.solidityPackedKeccak256(
    ["uint256", "address"],
    [identityCommitment, pollAddress]
  );

  // Assina o hash (precisa transformar em bytes antes)
  const signedMessage = await signer.signMessage(ethers.getBytes(messageHash));

  return { messageHash, signedMessage };
}