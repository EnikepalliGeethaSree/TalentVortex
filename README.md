# TalentVortex

A decentralized freelance marketplace where payments are held in a smart contract and released milestone by milestone.

The client locks the full project budget in an Ethereum escrow contract when hiring. Each approved milestone pays the freelancer directly, with no platform commission. If the two sides disagree, an admin settles how the remaining funds are split.

> This is an academic project built to run on a local Hardhat blockchain with test ETH. The contract has not been audited.

## Features

- **Milestone escrow:** up to 20 milestones per deal, with payment percentages that must total 100%.
- **Automatic payouts:** approving a milestone sends its share of the ETH straight to the freelancer's wallet.
- **Dispute handling:** a second rejection of the same milestone freezes the deal for arbitration. Either side can also request arbitration after one rejection.
- **On-chain reputation:** both sides can leave a 1–5 star rating once a deal ends.
- **Gas-free browsing:** posting gigs and applying happen off-chain, so they cost nothing.
- **Role-based dashboards:** separate views for clients, freelancers and the admin.
- **Two wallet modes:** MetaMask, or a simulation mode that signs with Hardhat test accounts.

## How it works

1. A client posts a gig with a budget, deadline and milestones.
2. Freelancers apply with a cover letter.
3. The client hires one, which locks the budget in the `VortexEscrow` contract.
4. The freelancer submits a deliverable reference (an IPFS CID) for a milestone. The app does not upload files; its "Generate IPFS CID" button creates a placeholder for demos.
5. The client approves it, which releases the payment, or rejects it with a reason.
6. When every milestone is approved, the deal completes and both sides can rate each other.

## Tech stack

| Layer | Technology |
| :--- | :--- |
| Smart contract | Solidity 0.8.20, Hardhat, OpenZeppelin |
| Frontend | React 19, Vite, React Router, Ethers.js 6, Axios |
| Backend | Node.js, Express, JWT, bcrypt |
| Storage | JSON file (`backend/db.json`) for users, gigs and notifications |

## Project structure

```
blockchain/   VortexEscrow contract, deploy and demo-reset scripts, tests
backend/      Express REST API and JSON database
frontend/     React web app
```

## Getting started

You need [Node.js](https://nodejs.org) 22.12 or later. [MetaMask](https://metamask.io/download/) is optional.

**1. Clone the repo and install dependencies**

```bash
git clone https://github.com/EnikepalliGeethaSree/TalentVortex.git
cd TalentVortex
npm install --prefix blockchain
npm install --prefix backend
npm install --prefix frontend
```

**2. Start the local blockchain** (terminal 1, leave it running)

```bash
cd blockchain
npx hardhat node
```

**3. Deploy the contract and start the API** (terminal 2)

```bash
cd blockchain
npx hardhat run scripts/deploy.js --network localhost
npm run reset-demo
cd ../backend
npm start
```

`reset-demo` reopens saved gigs whose deals don't exist on the new blockchain. Run it again whenever you restart the Hardhat node.

**4. Start the frontend** (terminal 3)

```bash
cd frontend
npm run dev
```

Open http://localhost:5173.

For MetaMask setup, a full demo walkthrough and troubleshooting, see [HOW_TO_RUN.md](HOW_TO_RUN.md).

## Demo accounts

All three use the password `password123`.

| Role | Email |
| :--- | :--- |
| Client | `client@gmail.com` |
| Freelancer | `freelancer@gmail.com` |
| Admin | `admin@gmail.com` |

## Configuration

The backend runs without configuration for local use. To change its settings, copy `backend/.env.example` to `backend/.env`.

| Variable | Purpose | Default |
| :--- | :--- | :--- |
| `JWT_SECRET` | Signs login tokens | An insecure development value |
| `PORT` | API port | `5001` |

## Running the tests

```bash
cd blockchain
npm test
```

The tests cover the deal lifecycle, payouts, arbitration, access control and ratings.

## Security note

The wallet private keys in this repo are Hardhat's public test keys. Never send real funds to those addresses.
