// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title VortexEscrow
 * @notice On-chain milestone-governed escrow and dispute resolution contract for TalentVortex.
 * @dev Addresses CO2, CO3, and subjective work quality evaluation (Double-Rejection trigger).
 */
contract VortexEscrow is ReentrancyGuard {
    
    // --- ENUMS & STRUCTS ---

    enum DealStatus { Active, Completed, Arbitrating, Terminated }
    enum MilestoneStatus { Unstarted, Submitted, Approved, Rejected, Disputed }

    struct VortexMilestone {
        string description;
        uint8 percentOfBudget;
        string ipfsDeliverableCID;
        string rejectionMessage;
        uint8 rejectionsReceived;
        MilestoneStatus status;
    }

    struct VortexDeal {
        uint256 dealId;
        address payable client;
        address payable freelancer;
        uint256 totalFunds;
        uint256 fundsReleased;
        uint8 milestoneCount;
        DealStatus status;
        bool clientRated;
        bool freelancerRated;
        uint256 fundsRefunded;
    }

    struct ReputationRecord {
        uint256 totalScore;
        uint256 ratingCount;
    }

    // --- STATE VARIABLES ---

    address public immutable admin;
    uint256 public dealCount;

    mapping(uint256 => VortexDeal) public deals;
    mapping(uint256 => VortexMilestone[]) public dealMilestones;
    mapping(address => ReputationRecord) public reputations;

    // --- EVENTS ---

    event DealInitiated(uint256 indexed dealId, address indexed client, address indexed freelancer, uint256 totalFunds);
    event DeliverableReported(uint256 indexed dealId, uint8 indexed milestoneIdx, string ipfsCID);
    event MilestoneValidated(uint256 indexed dealId, uint8 indexed milestoneIdx, uint256 payoutAmount);
    event MilestoneDeclined(uint256 indexed dealId, uint8 indexed milestoneIdx, string reason, uint8 rejectionCount);
    event ArbitrationTriggered(uint256 indexed dealId, uint8 indexed milestoneIdx);
    event DealSettled(uint256 indexed dealId, uint256 freelancerPayout, uint256 clientRefund);
    event ParticipantRated(uint256 indexed dealId, address indexed reviewer, address indexed reviewee, uint8 stars);

    // --- CUSTOM ERRORS ---

    error NotAdmin();
    error NotClient();
    error NotFreelancer();
    error NotParticipant();
    error InvalidDealState();
    error InvalidMilestoneState();
    error InvalidMilestoneIndex();
    error PercentagesMustSumTo100();
    error InsufficientFunding();
    error RejectionThresholdNotMet();
    error RatingOutOfRange();
    error AlreadyRated();
    error PaymentTransferFailed();
    error InvalidFreelancer();
    error TooManyMilestones();

    uint256 public constant MAX_MILESTONES = 20;

    // --- MODIFIERS ---

    modifier onlyAdmin() {
        if (msg.sender != admin) revert NotAdmin();
        _;
    }

    modifier onlyClient(uint256 _dealId) {
        if (msg.sender != deals[_dealId].client) revert NotClient();
        _;
    }

    modifier onlyFreelancer(uint256 _dealId) {
        if (msg.sender != deals[_dealId].freelancer) revert NotFreelancer();
        _;
    }

    modifier onlyParticipant(uint256 _dealId) {
        VortexDeal storage deal = deals[_dealId];
        if (msg.sender != deal.client && msg.sender != deal.freelancer) revert NotParticipant();
        _;
    }

    modifier inDealStatus(uint256 _dealId, DealStatus _status) {
        if (deals[_dealId].status != _status) revert InvalidDealState();
        _;
    }

    // --- CONSTRUCTOR ---

    constructor() {
        admin = msg.sender;
    }

    // --- EXTERNAL WRITE FUNCTIONS ---

    /**
     * @notice Initiates a new escrow deal, depositing the funds and establishing milestones.
     * @param _freelancer Address of the hired freelancer.
     * @param _descriptions Milestone descriptions.
     * @param _percentages Milestone payment percentages (must sum to 100).
     */
    function initiateDeal(
        address payable _freelancer,
        string[] calldata _descriptions,
        uint8[] calldata _percentages
    ) external payable nonReentrant returns (uint256) {
        if (msg.value == 0) revert InsufficientFunding();
        if (_freelancer == address(0) || _freelancer == msg.sender) revert InvalidFreelancer();
        if (_descriptions.length > MAX_MILESTONES) revert TooManyMilestones();
        if (_descriptions.length == 0 || _descriptions.length != _percentages.length) revert InvalidMilestoneIndex();

        uint256 totalPercent = 0;
        for (uint256 i = 0; i < _percentages.length; i++) {
            totalPercent += _percentages[i];
        }
        if (totalPercent != 100) revert PercentagesMustSumTo100();

        dealCount++;
        uint256 newDealId = dealCount;

        VortexDeal storage deal = deals[newDealId];
        deal.dealId = newDealId;
        deal.client = payable(msg.sender);
        deal.freelancer = _freelancer;
        deal.totalFunds = msg.value;
        deal.milestoneCount = uint8(_percentages.length);
        deal.status = DealStatus.Active;

        for (uint8 i = 0; i < _percentages.length; i++) {
            dealMilestones[newDealId].push(VortexMilestone({
                description: _descriptions[i],
                percentOfBudget: _percentages[i],
                ipfsDeliverableCID: "",
                rejectionMessage: "",
                rejectionsReceived: 0,
                status: MilestoneStatus.Unstarted
            }));
        }

        emit DealInitiated(newDealId, msg.sender, _freelancer, msg.value);
        return newDealId;
    }

    /**
     * @notice Freelancer submits proof of work (IPFS CID) for a milestone.
     */
    function reportDeliverable(
        uint256 _dealId,
        uint8 _milestoneIdx,
        string calldata _ipfsCID
    ) external onlyFreelancer(_dealId) inDealStatus(_dealId, DealStatus.Active) {
        if (_milestoneIdx >= dealMilestones[_dealId].length) revert InvalidMilestoneIndex();
        
        VortexMilestone storage milestone = dealMilestones[_dealId][_milestoneIdx];
        if (milestone.status != MilestoneStatus.Unstarted && milestone.status != MilestoneStatus.Rejected) {
            revert InvalidMilestoneState();
        }

        milestone.ipfsDeliverableCID = _ipfsCID;
        milestone.status = MilestoneStatus.Submitted;

        emit DeliverableReported(_dealId, _milestoneIdx, _ipfsCID);
    }

    /**
     * @notice Client validates the deliverable, releasing that milestone's fund fraction to the freelancer.
     */
    function validateMilestone(
        uint256 _dealId,
        uint8 _milestoneIdx
    ) external onlyClient(_dealId) inDealStatus(_dealId, DealStatus.Active) nonReentrant {
        if (_milestoneIdx >= dealMilestones[_dealId].length) revert InvalidMilestoneIndex();
        
        VortexMilestone storage milestone = dealMilestones[_dealId][_milestoneIdx];
        if (milestone.status != MilestoneStatus.Submitted) revert InvalidMilestoneState();

        VortexDeal storage deal = deals[_dealId];
        milestone.status = MilestoneStatus.Approved;

        // Check if all milestones are approved to auto-complete the deal
        bool allApproved = true;
        for (uint8 i = 0; i < deal.milestoneCount; i++) {
            if (dealMilestones[_dealId][i].status != MilestoneStatus.Approved) {
                allApproved = false;
                break;
            }
        }

        uint256 payout;
        if (allApproved) {
            // Final approval pays the full remainder so rounding dust is never stranded
            payout = deal.totalFunds - deal.fundsReleased - deal.fundsRefunded;
            deal.status = DealStatus.Completed;
        } else {
            payout = (deal.totalFunds * milestone.percentOfBudget) / 100;
        }
        deal.fundsReleased += payout;

        emit MilestoneValidated(_dealId, _milestoneIdx, payout);

        (bool success, ) = deal.freelancer.call{value: payout}("");
        if (!success) revert PaymentTransferFailed();
    }

    /**
     * @notice Client declines the milestone's deliverable. 
     * @dev If rejected twice, triggers automatic Arbitration mode.
     */
    function declineMilestone(
        uint256 _dealId,
        uint8 _milestoneIdx,
        string calldata _reason
    ) external onlyClient(_dealId) inDealStatus(_dealId, DealStatus.Active) {
        if (_milestoneIdx >= dealMilestones[_dealId].length) revert InvalidMilestoneIndex();

        VortexMilestone storage milestone = dealMilestones[_dealId][_milestoneIdx];
        if (milestone.status != MilestoneStatus.Submitted) revert InvalidMilestoneState();

        milestone.rejectionsReceived++;
        milestone.rejectionMessage = _reason;

        if (milestone.rejectionsReceived >= 2) {
            milestone.status = MilestoneStatus.Disputed;
            deals[_dealId].status = DealStatus.Arbitrating;
            emit ArbitrationTriggered(_dealId, _milestoneIdx);
        } else {
            milestone.status = MilestoneStatus.Rejected;
        }

        emit MilestoneDeclined(_dealId, _milestoneIdx, _reason, milestone.rejectionsReceived);
    }

    /**
     * @notice Allows either participant to manually request arbitration if at least one milestone is rejected.
     */
    function raiseArbitration(
        uint256 _dealId
    ) external onlyParticipant(_dealId) inDealStatus(_dealId, DealStatus.Active) {
        bool hasRejections = false;
        uint8 disputedIdx = 0;
        for (uint8 i = 0; i < deals[_dealId].milestoneCount; i++) {
            if (dealMilestones[_dealId][i].status == MilestoneStatus.Rejected) {
                hasRejections = true;
                disputedIdx = i;
                break;
            }
        }

        if (!hasRejections) revert RejectionThresholdNotMet();

        dealMilestones[_dealId][disputedIdx].status = MilestoneStatus.Disputed;
        deals[_dealId].status = DealStatus.Arbitrating;

        emit ArbitrationTriggered(_dealId, disputedIdx);
    }

    /**
     * @notice Settles arbitration, dividing remaining locked funds between freelancer and client.
     */
    function settleArbitration(
        uint256 _dealId,
        uint256 _freelancerPayout,
        uint256 _clientRefund
    ) external onlyAdmin inDealStatus(_dealId, DealStatus.Arbitrating) nonReentrant {
        VortexDeal storage deal = deals[_dealId];
        uint256 lockedFunds = deal.totalFunds - deal.fundsReleased - deal.fundsRefunded;

        if (_freelancerPayout + _clientRefund != lockedFunds) revert InsufficientFunding();

        deal.status = DealStatus.Terminated;
        deal.fundsReleased += _freelancerPayout;
        deal.fundsRefunded = _clientRefund;

        if (_freelancerPayout > 0) {
            (bool success, ) = deal.freelancer.call{value: _freelancerPayout}("");
            if (!success) revert PaymentTransferFailed();
        }

        if (_clientRefund > 0) {
            (bool success, ) = deal.client.call{value: _clientRefund}("");
            if (!success) revert PaymentTransferFailed();
        }

        emit DealSettled(_dealId, _freelancerPayout, _clientRefund);
    }

    /**
     * @notice Leaves feedback score for the other party.
     */
    function rateParticipant(
        uint256 _dealId,
        uint8 _stars
    ) external onlyParticipant(_dealId) {
        VortexDeal storage deal = deals[_dealId];
        if (deal.status != DealStatus.Completed && deal.status != DealStatus.Terminated) {
            revert InvalidDealState();
        }
        if (_stars < 1 || _stars > 5) revert RatingOutOfRange();

        address reviewee;
        if (msg.sender == deal.client) {
            if (deal.clientRated) revert AlreadyRated();
            deal.clientRated = true;
            reviewee = deal.freelancer;
        } else {
            if (deal.freelancerRated) revert AlreadyRated();
            deal.freelancerRated = true;
            reviewee = deal.client;
        }

        ReputationRecord storage rec = reputations[reviewee];
        rec.totalScore += _stars;
        rec.ratingCount += 1;

        emit ParticipantRated(_dealId, msg.sender, reviewee, _stars);
    }

    // --- EXTERNAL READ VIEW FUNCTIONS ---

    /**
     * @notice Retrieves all milestones for a deal.
     */
    function getDealMilestones(uint256 _dealId) external view returns (VortexMilestone[] memory) {
        return dealMilestones[_dealId];
    }

    /**
     * @notice Calculates aggregate reputation score scaled to 1 decimal place (e.g. 45 represents 4.5).
     */
    function getReputationScore(address _user) external view returns (uint256) {
        ReputationRecord memory rec = reputations[_user];
        if (rec.ratingCount == 0) return 0;
        return (rec.totalScore * 10) / rec.ratingCount;
    }
}
