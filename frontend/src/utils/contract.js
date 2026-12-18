export const CONTRACT_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";

export const CONTRACT_ABI = [
  {
    "inputs": [],
    "stateMutability": "nonpayable",
    "type": "constructor"
  },
  {
    "inputs": [],
    "name": "AlreadyRated",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "InsufficientFunding",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "InvalidDealState",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "InvalidFreelancer",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "InvalidMilestoneIndex",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "InvalidMilestoneState",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "NotAdmin",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "NotClient",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "NotFreelancer",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "NotParticipant",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "PaymentTransferFailed",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "PercentagesMustSumTo100",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "RatingOutOfRange",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "ReentrancyGuardReentrantCall",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "RejectionThresholdNotMet",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "TooManyMilestones",
    "type": "error"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "dealId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "uint8",
        "name": "milestoneIdx",
        "type": "uint8"
      }
    ],
    "name": "ArbitrationTriggered",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "dealId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "client",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "freelancer",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "totalFunds",
        "type": "uint256"
      }
    ],
    "name": "DealInitiated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "dealId",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "freelancerPayout",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "clientRefund",
        "type": "uint256"
      }
    ],
    "name": "DealSettled",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "dealId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "uint8",
        "name": "milestoneIdx",
        "type": "uint8"
      },
      {
        "indexed": false,
        "internalType": "string",
        "name": "ipfsCID",
        "type": "string"
      }
    ],
    "name": "DeliverableReported",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "dealId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "uint8",
        "name": "milestoneIdx",
        "type": "uint8"
      },
      {
        "indexed": false,
        "internalType": "string",
        "name": "reason",
        "type": "string"
      },
      {
        "indexed": false,
        "internalType": "uint8",
        "name": "rejectionCount",
        "type": "uint8"
      }
    ],
    "name": "MilestoneDeclined",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "dealId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "uint8",
        "name": "milestoneIdx",
        "type": "uint8"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "payoutAmount",
        "type": "uint256"
      }
    ],
    "name": "MilestoneValidated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "dealId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "reviewer",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "reviewee",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint8",
        "name": "stars",
        "type": "uint8"
      }
    ],
    "name": "ParticipantRated",
    "type": "event"
  },
  {
    "inputs": [],
    "name": "MAX_MILESTONES",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "admin",
    "outputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "dealCount",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "name": "dealMilestones",
    "outputs": [
      {
        "internalType": "string",
        "name": "description",
        "type": "string"
      },
      {
        "internalType": "uint8",
        "name": "percentOfBudget",
        "type": "uint8"
      },
      {
        "internalType": "string",
        "name": "ipfsDeliverableCID",
        "type": "string"
      },
      {
        "internalType": "string",
        "name": "rejectionMessage",
        "type": "string"
      },
      {
        "internalType": "uint8",
        "name": "rejectionsReceived",
        "type": "uint8"
      },
      {
        "internalType": "enum VortexEscrow.MilestoneStatus",
        "name": "status",
        "type": "uint8"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "name": "deals",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "dealId",
        "type": "uint256"
      },
      {
        "internalType": "address payable",
        "name": "client",
        "type": "address"
      },
      {
        "internalType": "address payable",
        "name": "freelancer",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "totalFunds",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "fundsReleased",
        "type": "uint256"
      },
      {
        "internalType": "uint8",
        "name": "milestoneCount",
        "type": "uint8"
      },
      {
        "internalType": "enum VortexEscrow.DealStatus",
        "name": "status",
        "type": "uint8"
      },
      {
        "internalType": "bool",
        "name": "clientRated",
        "type": "bool"
      },
      {
        "internalType": "bool",
        "name": "freelancerRated",
        "type": "bool"
      },
      {
        "internalType": "uint256",
        "name": "fundsRefunded",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "_dealId",
        "type": "uint256"
      },
      {
        "internalType": "uint8",
        "name": "_milestoneIdx",
        "type": "uint8"
      },
      {
        "internalType": "string",
        "name": "_reason",
        "type": "string"
      }
    ],
    "name": "declineMilestone",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "_dealId",
        "type": "uint256"
      }
    ],
    "name": "getDealMilestones",
    "outputs": [
      {
        "components": [
          {
            "internalType": "string",
            "name": "description",
            "type": "string"
          },
          {
            "internalType": "uint8",
            "name": "percentOfBudget",
            "type": "uint8"
          },
          {
            "internalType": "string",
            "name": "ipfsDeliverableCID",
            "type": "string"
          },
          {
            "internalType": "string",
            "name": "rejectionMessage",
            "type": "string"
          },
          {
            "internalType": "uint8",
            "name": "rejectionsReceived",
            "type": "uint8"
          },
          {
            "internalType": "enum VortexEscrow.MilestoneStatus",
            "name": "status",
            "type": "uint8"
          }
        ],
        "internalType": "struct VortexEscrow.VortexMilestone[]",
        "name": "",
        "type": "tuple[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "_user",
        "type": "address"
      }
    ],
    "name": "getReputationScore",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address payable",
        "name": "_freelancer",
        "type": "address"
      },
      {
        "internalType": "string[]",
        "name": "_descriptions",
        "type": "string[]"
      },
      {
        "internalType": "uint8[]",
        "name": "_percentages",
        "type": "uint8[]"
      }
    ],
    "name": "initiateDeal",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "payable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "_dealId",
        "type": "uint256"
      }
    ],
    "name": "raiseArbitration",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "_dealId",
        "type": "uint256"
      },
      {
        "internalType": "uint8",
        "name": "_stars",
        "type": "uint8"
      }
    ],
    "name": "rateParticipant",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "_dealId",
        "type": "uint256"
      },
      {
        "internalType": "uint8",
        "name": "_milestoneIdx",
        "type": "uint8"
      },
      {
        "internalType": "string",
        "name": "_ipfsCID",
        "type": "string"
      }
    ],
    "name": "reportDeliverable",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "name": "reputations",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "totalScore",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "ratingCount",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "_dealId",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "_freelancerPayout",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "_clientRefund",
        "type": "uint256"
      }
    ],
    "name": "settleArbitration",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "_dealId",
        "type": "uint256"
      },
      {
        "internalType": "uint8",
        "name": "_milestoneIdx",
        "type": "uint8"
      }
    ],
    "name": "validateMilestone",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  }
];
