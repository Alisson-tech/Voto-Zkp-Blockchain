import { expect } from "chai";
import { ethers } from "hardhat";
import { PollFactory, PollRegistry, Poll, MockSemaphore } from "../typechain-types";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { EventLog } from "ethers";
import {signIdentityCommitment} from "./utils/Utils"

describe("PollFactory Integration Test", function () {
  let owner: HardhatEthersSigner;
  let aliceCreator: HardhatEthersSigner;
  let bobUser: HardhatEthersSigner;
  let fakeCreator : HardhatEthersSigner;

  let registry: PollRegistry;
  let semaphore: MockSemaphore;
  let factory: PollFactory;
  let poll: Poll;
  let identityCommitment : bigint;
  let groupId : string;

  const CID = "QmSomeFakeCidThatIsLongEnoughToPassValidation";
  const merkleTreeRoot = 12345;
  const nullifierHash = 67890;
  const option = 0;
  const voteOption = [0, 1, 2];
  const fakeProof: [bigint, bigint, bigint, bigint, bigint, bigint, bigint, bigint] = [
      0n, 0n, 0n, 0n, 0n, 0n, 0n, 0n
    ];

  
  beforeEach(async function () {
    [owner, aliceCreator, bobUser, fakeCreator] = await ethers.getSigners();

    const Registry = await ethers.getContractFactory("PollRegistry");
    registry = await Registry.deploy();

    const MockSemaphore = await ethers.getContractFactory("MockSemaphore");
    semaphore = await MockSemaphore.deploy();

    const Factory = await ethers.getContractFactory("PollFactory");
    factory = await Factory.deploy(registry.target, semaphore.target);

    await registry.connect(owner).setFactoryAuthorization(factory.target, true);

    const tx = await factory.connect(aliceCreator).createPoll(CID, 3600);
    const receipt = await tx.wait();

    const event = receipt?.logs.find(
      (log) => (log as any).address === factory.target
    ) as EventLog;

    const pollAddress = event.args.pollAddress; 
    
    groupId = event.args.groupId.toString();
    poll = await ethers.getContractAt("Poll", pollAddress);

    identityCommitment = ethers.toBigInt("123456789");
  });

  it("deve falhar ao tentar entrar no grupo com assinatura inválida", async function () {

    const { signedMessage } = await signIdentityCommitment(
      fakeCreator,             
      identityCommitment,
      poll.target.toString()
    );

    await expect(
      poll.connect(bobUser).joinGroupWithSignature(identityCommitment, signedMessage)
    ).to.be.revertedWith("Poll: Invalid signature for this poll");

    const isMember = await semaphore.members(groupId, identityCommitment);
    expect(isMember).to.equal(false);

  });

  it("deve permitir entrar no grupo com assinatura valida", async function () {

    const { signedMessage } = await signIdentityCommitment(
      aliceCreator,             
      identityCommitment,
      poll.target.toString()
    );

    await poll.connect(bobUser).joinGroupWithSignature(identityCommitment, signedMessage);

    const isMember = await semaphore.members(groupId, identityCommitment);

    expect(isMember).to.equal(true);

  });

  it("deve falhar a contagem de votos com proof fake", async function () {

    const { signedMessage } = await signIdentityCommitment(
      aliceCreator,             
      identityCommitment,
      poll.target.toString()
    );

    await semaphore.setShouldValidateProofSucceed(false);

    await poll.connect(bobUser).joinGroupWithSignature(identityCommitment, signedMessage);

    await expect(
      poll.castVote(
        option,                      
        merkleTreeRoot,                  
        nullifierHash,                  
        fakeProof         
      )
    ).to.be.revertedWith("MockSemaphore: Proof validation failed intentionally")

    const result = await poll.connect(bobUser).getResults(voteOption);
    const contOption = result[option];

    expect(contOption).to.equal(ethers.getBigInt(0)); 
  });

  it("deve falhar ao tentar votar com contrato inativo", async function () {

    const { signedMessage } = await signIdentityCommitment(
      aliceCreator,             
      identityCommitment,
      poll.target.toString()
    );

    await semaphore.setShouldValidateProofSucceed(true);

    await poll.connect(bobUser).joinGroupWithSignature(identityCommitment, signedMessage);

    await poll.connect(aliceCreator).endPoll();

    await expect(
      poll.castVote(
        option,                      
        merkleTreeRoot,                  
        nullifierHash,                  
        fakeProof         
      )
    ).to.be.revertedWith("Poll: Voting is closed");

    const result = await poll.connect(bobUser).getResults(voteOption);
    const contOption = result[0];

    expect(contOption).to.equal(ethers.getBigInt(0));
  });

  it("deve permitir a contagem de votos com proof correto", async function () {

    const { signedMessage } = await signIdentityCommitment(
      aliceCreator,             
      identityCommitment,
      poll.target.toString()
    );
    await semaphore.setShouldValidateProofSucceed(true);

    await poll.connect(bobUser).joinGroupWithSignature(identityCommitment, signedMessage);

    await expect(
      poll.castVote(
        option,                      
        merkleTreeRoot,                  
        nullifierHash,                  
        fakeProof         
      )
    ).not.to.be.reverted;

    const result = await poll.connect(bobUser).getResults(voteOption);
    const contOption = result[0];

    expect(contOption).to.equal(ethers.getBigInt(1));
  });

  it("qualquer pessoa pode ver a contagem de votos", async function () {

    const result = await poll.connect(bobUser).getResults(voteOption);

    expect(result[0]).to.equal(ethers.getBigInt(0));
    expect(result[1]).to.equal(ethers.getBigInt(0));
    expect(result[2]).to.equal(ethers.getBigInt(0));
  });

  it("deve falhar fechar a votação ao não ser executado com seu criador", async function () {

    await expect(
      poll.connect(bobUser).endPoll()
    ).to.be.revertedWith("Poll: Only the issuer can end the poll early");

    expect(await poll.isOpen()).to.be.true;
    expect(await registry.activePollsBy(aliceCreator)).to.equal(ethers.getBigInt(1))
  });

  it("deve falhar fechar a votação já fechada", async function () {

    expect(await registry.activePollsBy(aliceCreator)).to.equal(ethers.getBigInt(1))
    
    await poll.connect(aliceCreator).endPoll();

    await expect(
      poll.connect(aliceCreator).endPoll()
    ).to.be.revertedWith("Poll: Already closed");

    expect(await poll.isOpen()).to.be.false;
    expect(await registry.activePollsBy(aliceCreator)).to.equal(ethers.getBigInt(0))
  });

  it("deve fechar a votação ao ser executado com seu criador", async function () {

    await expect(
      poll.connect(aliceCreator).endPoll()
    ).to.not.be.reverted

    expect(await poll.isOpen()).to.be.false;
    expect(await registry.activePollsBy(aliceCreator)).to.equal(ethers.getBigInt(0))
  });
});