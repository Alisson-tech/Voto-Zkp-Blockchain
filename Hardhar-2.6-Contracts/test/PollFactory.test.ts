// test/PollIntegration.test.ts
import { expect } from "chai";
import { ethers } from "hardhat";
import { anyValue } from "@nomicfoundation/hardhat-chai-matchers/withArgs";
import { PollFactory, PollRegistry, MockSemaphore } from "../typechain-types";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

describe("PollFactory Integration Test", function () {
  let owner: HardhatEthersSigner;
  let alice: HardhatEthersSigner;
  let bob: HardhatEthersSigner;

  let registry: PollRegistry;
  let semaphore: MockSemaphore;
  let factory: PollFactory;

  const CID = "QmSomeFakeCidThatIsLongEnoughToPassValidation"
  const INVALIDCID = "QmSomeFakeCid"
  
  beforeEach(async function () {
    [owner, alice, bob]  = await ethers.getSigners();

    const Registry = await ethers.getContractFactory("PollRegistry");
    registry = (await Registry.deploy()) as PollRegistry;

    const Semaphore = await ethers.getContractFactory("MockSemaphore");
    semaphore = (await Semaphore.deploy()) as MockSemaphore;

    const Factory = await ethers.getContractFactory("PollFactory");
    factory = (await Factory.deploy(registry.target, semaphore.target)) as PollFactory;

  });

  it("deve falhar ao criar poll sem autorização do factory", async function () {
    await expect(
      factory.connect(alice).createPoll(CID, 3600)
    ).to.be.revertedWith("Registry: Caller is not an authorized factory");
  });

  it("deve falhar ao criar poll com CID Inválido", async function () {
    await registry.setFactoryAuthorization(factory.target, true);

    await expect(
      factory.connect(alice).createPoll(INVALIDCID, 3600)
    ).to.be.revertedWith("PollFactory: CID length is out of reasonable range");

  });

  it("deve respeitar limite máximo de polls por usuário", async function () {
    await registry.setFactoryAuthorization(factory.target, true);

    for (let i = 0; i < 10; i++) {
      await factory.connect(alice).createPoll(
        `${CID}${i}`,
        3600 + i * 100
      );
    }

    await expect(
      factory.connect(alice).createPoll(
        CID,
        3600
      )
    ).to.be.revertedWith("PollFactory: Active poll limit reached");
  });

  it("deve criar poll corretamente com autorização do factory", async function () {
    await registry.setFactoryAuthorization(factory.target, true);

    const tx = await factory.connect(alice).createPoll(
      CID,
      3600
    );

    const receipt = await tx.wait();

    await expect(receipt)
      .to.emit(factory, "PollCreated")
      .withArgs(
        anyValue,   
        alice.address, 
        CID,      
        anyValue,
        anyValue
      );


    const activePolls = await registry.activePollsBy(alice.address);

    expect(activePolls).to.equal(1);

    await factory.connect(bob).createPoll(
      CID,
      7200
    );
    
    const activePollsBob = await registry.activePollsBy(bob.address);
    expect(activePollsBob).to.equal(1);
  });

});
