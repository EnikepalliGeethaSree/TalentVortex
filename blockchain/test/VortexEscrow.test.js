const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("VortexEscrow", function () {
  let escrow;
  let admin, client, freelancer, other;

  beforeEach(async function () {
    [admin, client, freelancer, other] = await ethers.getSigners();
    const VortexEscrow = await ethers.getContractFactory("VortexEscrow");
    escrow = await VortexEscrow.deploy();
  });

  describe("Deployment", function () {
    it("Should set the right admin", async function () {
      expect(await escrow.admin()).to.equal(admin.address);
    });
  });

  describe("Deal Lifecycle", function () {
    it("Should initiate a deal, report deliverables, validate milestones and rate participants", async function () {
      const budget = ethers.parseEther("1.0");
      const descriptions = ["Design", "Development"];
      const percentages = [40, 60];

      // Initiate deal
      await expect(
        escrow.connect(client).initiateDeal(freelancer.address, descriptions, percentages, { value: budget })
      )
        .to.emit(escrow, "DealInitiated")
        .withArgs(1, client.address, freelancer.address, budget);

      const deal = await escrow.deals(1);
      expect(deal.totalFunds).to.equal(budget);
      expect(deal.status).to.equal(0); // DealStatus.Active

      // Report deliverable for milestone 0
      await expect(escrow.connect(freelancer).reportDeliverable(1, 0, "ipfs://cid1"))
        .to.emit(escrow, "DeliverableReported")
        .withArgs(1, 0, "ipfs://cid1");

      let milestones = await escrow.getDealMilestones(1);
      expect(milestones[0].status).to.equal(1); // MilestoneStatus.Submitted

      // Validate milestone 0 (Client approves)
      const initialFreelancerBalance = await ethers.provider.getBalance(freelancer.address);
      const expectedPayout = (budget * 40n) / 100n;

      await expect(escrow.connect(client).validateMilestone(1, 0))
        .to.emit(escrow, "MilestoneValidated")
        .withArgs(1, 0, expectedPayout);

      const finalFreelancerBalance = await ethers.provider.getBalance(freelancer.address);
      expect(finalFreelancerBalance - initialFreelancerBalance).to.equal(expectedPayout);

      milestones = await escrow.getDealMilestones(1);
      expect(milestones[0].status).to.equal(2); // MilestoneStatus.Approved

      // Submit and decline milestone 1 first time
      await escrow.connect(freelancer).reportDeliverable(1, 1, "ipfs://cid2");
      await expect(escrow.connect(client).declineMilestone(1, 1, "Colors look bad"))
        .to.emit(escrow, "MilestoneDeclined")
        .withArgs(1, 1, "Colors look bad", 1);

      milestones = await escrow.getDealMilestones(1);
      expect(milestones[1].status).to.equal(3); // MilestoneStatus.Rejected

      // Submit and validate milestone 1
      await escrow.connect(freelancer).reportDeliverable(1, 1, "ipfs://cid2_fixed");
      await escrow.connect(client).validateMilestone(1, 1);

      const completedDeal = await escrow.deals(1);
      expect(completedDeal.status).to.equal(1); // DealStatus.Completed

      // Rate freelancer
      await expect(escrow.connect(client).rateParticipant(1, 5))
        .to.emit(escrow, "ParticipantRated")
        .withArgs(1, client.address, freelancer.address, 5);

      const freelancerScore = await escrow.getReputationScore(freelancer.address);
      expect(freelancerScore).to.equal(50n); // 5.0 * 10 = 50
    });

    it("Should go to arbitration and resolve in favor of freelancer/client distribution", async function () {
      const budget = ethers.parseEther("1.0");
      const descriptions = ["All Work"];
      const percentages = [100];

      await escrow.connect(client).initiateDeal(freelancer.address, descriptions, percentages, { value: budget });

      // Reject twice to trigger automatic arbitration
      await escrow.connect(freelancer).reportDeliverable(1, 0, "ipfs://some_cid");
      await escrow.connect(client).declineMilestone(1, 0, "First reject");

      await escrow.connect(freelancer).reportDeliverable(1, 0, "ipfs://some_cid");
      await expect(escrow.connect(client).declineMilestone(1, 0, "Second reject"))
        .to.emit(escrow, "ArbitrationTriggered")
        .withArgs(1, 0);

      const deal = await escrow.deals(1);
      expect(deal.status).to.equal(2); // DealStatus.Arbitrating

      // Admin resolves dispute (60% to freelancer, 40% to client refund)
      const freelancerInitial = await ethers.provider.getBalance(freelancer.address);
      const clientInitial = await ethers.provider.getBalance(client.address);

      const payout = ethers.parseEther("0.6");
      const refund = ethers.parseEther("0.4");

      await expect(escrow.connect(admin).settleArbitration(1, payout, refund))
        .to.emit(escrow, "DealSettled")
        .withArgs(1, payout, refund);

      const freelancerFinal = await ethers.provider.getBalance(freelancer.address);
      expect(freelancerFinal - freelancerInitial).to.equal(payout);

      const finishedDeal = await escrow.deals(1);
      expect(finishedDeal.status).to.equal(3); // DealStatus.Terminated
    });
  });
  describe("Hardening", function () {
    const open = (value, pcts, who = freelancer) =>
      escrow.connect(client).initiateDeal(who.address, pcts.map((_, i) => "M" + i), pcts, { value });
    const submit = (i) => escrow.connect(freelancer).reportDeliverable(1, i, "ipfs://x");
    const toArbitration = async () => {
      await open(1000n, [100]);
      await submit(0);
      await escrow.connect(client).declineMilestone(1, 0, "no");
      await submit(0);
      await escrow.connect(client).declineMilestone(1, 0, "no again");
    };

    it("pays rounding dust on the final approval", async function () {
      await open(101n, [33, 33, 34]);
      const before = await ethers.provider.getBalance(freelancer.address);
      let gas = 0n;
      for (let i = 0; i < 3; i++) {
        const tx = await submit(i);
        const rc = await tx.wait();
        gas += rc.gasUsed * rc.gasPrice;
        await escrow.connect(client).validateMilestone(1, i);
      }
      const after = await ethers.provider.getBalance(freelancer.address);
      expect(after - before + gas).to.equal(101n); // freelancer receives all 101 wei
      const deal = await escrow.deals(1);
      expect(deal.totalFunds).to.equal(deal.fundsReleased);
      expect(deal.status).to.equal(1);
      expect(await ethers.provider.getBalance(await escrow.getAddress())).to.equal(0n);
    });

    it("final MilestoneValidated event carries the remainder", async function () {
      await open(101n, [50, 50]);
      await submit(0);
      await expect(escrow.connect(client).validateMilestone(1, 0)).to.emit(escrow, "MilestoneValidated").withArgs(1, 0, 50n);
      await submit(1);
      await expect(escrow.connect(client).validateMilestone(1, 1)).to.emit(escrow, "MilestoneValidated").withArgs(1, 1, 51n);
    });

    it("records fundsReleased/fundsRefunded after settlement", async function () {
      await toArbitration();
      await escrow.connect(admin).settleArbitration(1, 600n, 400n);
      const deal = await escrow.deals(1);
      expect(deal.fundsReleased).to.equal(600n);
      expect(deal.fundsRefunded).to.equal(400n);
      expect(deal.status).to.equal(3);
    });

    it("accounts for prior payouts when settling", async function () {
      await open(1000n, [50, 50]);
      await submit(0);
      await escrow.connect(client).validateMilestone(1, 0);
      await submit(1);
      await escrow.connect(client).declineMilestone(1, 1, "a");
      await submit(1);
      await escrow.connect(client).declineMilestone(1, 1, "b");
      await escrow.connect(admin).settleArbitration(1, 100n, 400n);
      const deal = await escrow.deals(1);
      expect(deal.fundsReleased).to.equal(600n);
      expect(deal.fundsRefunded).to.equal(400n);
    });

    it("rejects zero-address and self freelancer", async function () {
      await expect(escrow.connect(client).initiateDeal(ethers.ZeroAddress, ["a"], [100], { value: 1n }))
        .to.be.revertedWithCustomError(escrow, "InvalidFreelancer");
      await expect(open(1n, [100], client)).to.be.revertedWithCustomError(escrow, "InvalidFreelancer");
    });

    it("caps milestones at 20", async function () {
      const ok = Array(19).fill(0).concat([100]);
      await open(1n, ok);
      const bad = Array(20).fill(0).concat([100]);
      await expect(open(1n, bad)).to.be.revertedWithCustomError(escrow, "TooManyMilestones");
    });

    it("enforces access control", async function () {
      await open(1000n, [100]);
      await expect(escrow.connect(other).validateMilestone(1, 0)).to.be.revertedWithCustomError(escrow, "NotClient");
      await expect(escrow.connect(other).declineMilestone(1, 0, "x")).to.be.revertedWithCustomError(escrow, "NotClient");
      await expect(escrow.connect(client).reportDeliverable(1, 0, "x")).to.be.revertedWithCustomError(escrow, "NotFreelancer");
      await expect(escrow.connect(client).settleArbitration(1, 0, 0)).to.be.revertedWithCustomError(escrow, "NotAdmin");
      await expect(escrow.connect(other).raiseArbitration(1)).to.be.revertedWithCustomError(escrow, "NotParticipant");
      await expect(escrow.connect(other).rateParticipant(1, 5)).to.be.revertedWithCustomError(escrow, "NotParticipant");
    });

    it("blocks deliverables while Arbitrating and after Terminated", async function () {
      await toArbitration();
      await expect(submit(0)).to.be.revertedWithCustomError(escrow, "InvalidDealState");
      await escrow.connect(admin).settleArbitration(1, 0, 1000n);
      await expect(submit(0)).to.be.revertedWithCustomError(escrow, "InvalidDealState");
    });

    it("handles rating errors and rating after Terminated", async function () {
      await toArbitration();
      await expect(escrow.connect(client).rateParticipant(1, 5)).to.be.revertedWithCustomError(escrow, "InvalidDealState");
      await escrow.connect(admin).settleArbitration(1, 500n, 500n);
      await expect(escrow.connect(client).rateParticipant(1, 0)).to.be.revertedWithCustomError(escrow, "RatingOutOfRange");
      await expect(escrow.connect(client).rateParticipant(1, 6)).to.be.revertedWithCustomError(escrow, "RatingOutOfRange");
      await escrow.connect(client).rateParticipant(1, 4);
      await expect(escrow.connect(client).rateParticipant(1, 4)).to.be.revertedWithCustomError(escrow, "AlreadyRated");
      await escrow.connect(freelancer).rateParticipant(1, 3);
      expect(await escrow.getReputationScore(freelancer.address)).to.equal(40n);
      expect(await escrow.getReputationScore(client.address)).to.equal(30n);
    });

    it("reverts settlement with wrong sum", async function () {
      await toArbitration();
      await expect(escrow.connect(admin).settleArbitration(1, 600n, 500n)).to.be.revertedWithCustomError(escrow, "InsufficientFunding");
      await expect(escrow.connect(admin).settleArbitration(1, 100n, 100n)).to.be.revertedWithCustomError(escrow, "InsufficientFunding");
    });

    it("raiseArbitration requires a rejection first", async function () {
      await open(1000n, [100]);
      await submit(0);
      await expect(escrow.connect(client).raiseArbitration(1)).to.be.revertedWithCustomError(escrow, "RejectionThresholdNotMet");
      await escrow.connect(client).declineMilestone(1, 0, "no");
      await expect(escrow.connect(freelancer).raiseArbitration(1))
        .to.emit(escrow, "ArbitrationTriggered").withArgs(1, 0);
      expect((await escrow.deals(1)).status).to.equal(2);
    });
  });
});
