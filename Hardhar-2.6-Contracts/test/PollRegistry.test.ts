import { expect } from "chai";
import { ethers } from "hardhat";
import { PollFactory, PollRegistry, MockSemaphore } from "../typechain-types";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

describe("PollFactory Integration Test", function () {
  let owner: HardhatEthersSigner;
  let alice: HardhatEthersSigner;
  let pollSigner: HardhatEthersSigner;
  let factorySigner: HardhatEthersSigner;

  let registry: PollRegistry;
  let semaphore: MockSemaphore;
  let factory: PollFactory;

  beforeEach(async function () {
    [owner, alice, factorySigner, pollSigner]  = await ethers.getSigners();

    const Registry = await ethers.getContractFactory("PollRegistry");
    registry = (await Registry.deploy()) as PollRegistry;

    const Semaphore = await ethers.getContractFactory("MockSemaphore");
    semaphore = (await Semaphore.deploy()) as MockSemaphore;

    const Factory = await ethers.getContractFactory("PollFactory");
    factory = (await Factory.deploy(registry.target, semaphore.target)) as PollFactory;
  });

  it("deve falhar a autorização de um contrato factory quando executado por address qualquer", async function () {
    await expect(
      registry.connect(alice).setFactoryAuthorization(factory.target, true)
    ).to.be.reverted
  });

  it("deve permitir a autorização de um contrato factory quando executado pelo deployer", async function () {
    await registry.connect(owner).setFactoryAuthorization(factory.target, true);
    expect(await registry.isFactoryAuthorized(factory.target)).to.be.true;
  });

  it("deve falhar incrementar um contrato pool com addres 0", async function () {
    const zeroAddress = ethers.ZeroAddress;

    await registry.connect(owner).setFactoryAuthorization(factorySigner.address, true);

    await expect(
        registry.connect(factorySigner).registerAndIncrement(zeroAddress, alice.address)
        ).to.be.revertedWith("Registry: Poll address cannot be zero");
  });

  it("deve falhar incrementar um contrato pool quando executado por um contrato não autorizado", async function () {
    await expect(
        registry.connect(factorySigner).registerAndIncrement(pollSigner.address, alice.address)
        ).to.be.revertedWith("Registry: Caller is not an authorized factory");
  });
  

  it("deve permitir incrementar um contrato pool quando executado por um contrato autorizado", async function () {
    
    await registry.connect(owner).setFactoryAuthorization(factorySigner.address, true);

    await registry.connect(factorySigner).registerAndIncrement(pollSigner.address, alice.address)

    const pollInfo = await registry.registeredPolls(pollSigner.address);
    expect(pollInfo.issuer).to.equal(alice.address);
    expect(pollInfo.isActive).to.equal(true);    

    const activePolls = await registry.activePollsBy(alice.address);
    expect(activePolls).to.equal(1);
  });

it("deve falhar ao decrementar um poll inativo", async function () {

    await registry.connect(owner).setFactoryAuthorization(factorySigner.address, true);
    await registry.connect(factorySigner).registerAndIncrement(pollSigner.address, alice.address);

    await registry.connect(pollSigner).decrement(); 

    await expect(
      registry.connect(pollSigner).decrement()
    ).to.be.revertedWith("Registry: Poll is not active or not registered");
  });

  it("deve falhar ao decrementar quando o sender não tem nenhuma pool registrada", async function () {
    await registry.connect(owner).setFactoryAuthorization(factorySigner.address, true);

    await expect(
        registry.connect(pollSigner).decrement()
    ).to.be.revertedWith("Registry: Poll is not active or not registered");
  });

  it("decrementa corretamente um poll ativo", async function () {
    await registry.connect(owner).setFactoryAuthorization(factorySigner.address, true);


    await registry.connect(factorySigner).registerAndIncrement(pollSigner.address, alice.address);

    expect(await registry.activePollsBy(alice.address)).to.equal(1);

    await registry.connect(pollSigner).decrement();

    const pollInfo = await registry.registeredPolls(pollSigner.address);
    expect(pollInfo.isActive).to.equal(false);

    expect(await registry.activePollsBy(alice.address)).to.equal(0);
  });

});
