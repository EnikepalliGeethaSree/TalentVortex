# TalentVortex — Complete Step-by-Step Setup & Demo Guide

This guide walks you through running **TalentVortex** from scratch on a brand-new laptop, setting up **MetaMask** without any headaches, and walking through a complete live demo showing **real test ETH moving out of the Client's wallet, into the Smart Contract Escrow, and into the Freelancer's wallet**.

---

## Before You Start (Prerequisites)

1. **Node.js (v18 or higher)** — Download the **LTS** version from [https://nodejs.org](https://nodejs.org) and install it.
   - To verify installation, open a terminal (Command Prompt, PowerShell, or VS Code Terminal) and run:
     ```bash
     node -v
     npm -v
     ```
2. **Google Chrome** (or Brave/Edge) with the **MetaMask** browser extension installed from [https://metamask.io/download/](https://metamask.io/download/).
   - When setting up MetaMask for the first time, just click **"Create a new wallet"** and set any local password. You do **NOT** need real money or a real crypto account.

---

## Step 1: Unzip the Project & Install Dependencies (One-Time Setup)

1. Extract `TalentVortex_Project.zip` to a simple folder (for example, `Desktop/talentvortex`).
2. Open a terminal inside the extracted `talentvortex` folder.
3. Run `npm install` in all three subfolders:

```bash
cd blockchain
npm install

cd ../backend
npm install

cd ../frontend
npm install
```

*(Wait for each `npm install` to finish before running the next one. You only ever need to do this once.)*

---

## Step 2: Start the 3 Servers (Every Time You Run the App)

You will need **3 separate terminal windows** open at the same time (in VS Code, you can click the `+` icon in the Terminal panel to open 3 terminals).

### Terminal 1 — Start the Local Ethereum Blockchain (Hardhat)
```bash
cd blockchain
npx hardhat node
```
- **Leave this terminal running!** Do not close it.
- You will see `Started HTTP and WebSocket JSON-RPC server at http://127.0.0.1:8545/` followed by 20 test accounts, each loaded with **10,000 fake ETH**.

### Terminal 2 — Deploy the Smart Contract & Start the Backend API
First, deploy `VortexEscrow.sol` onto the running local blockchain:
```bash
cd blockchain
npx hardhat run scripts/deploy.js --network localhost
```
- You should see:
  - `VortexEscrow successfully deployed to: 0x5FbDB2315678afecb367f032d93F642f64180aa3`
  - `Automatically updated CONTRACT_ADDRESS in frontend/src/utils/contract.js`
- *(The deploy script automatically wires the new contract address into the frontend for you!)*

> **Restarted the Hardhat node?** All old deals are wiped from the chain, but `backend/db.json` still links gigs to them. Run this once instead of (or after) the deploy command:
> ```bash
> npm run reset-demo        # redeploys if needed + reopens gigs whose deal is gone (applicants kept)
> npm run reset-demo:all    # optional: reopen ALL gigs and clear applicants/notifications for a clean demo
> ```
> A backup of `db.json` is saved in `backend/backups/` every time.

Now, in the same **Terminal 2**, start the Node.js/Express backend server:
```bash
cd ../backend
npm start
```
- Leave this running. You should see the backend listening on **port `5001`** (`http://localhost:5001`).

### Terminal 3 — Start the React Frontend
```bash
cd frontend
npm run dev
```
- Leave this running. Open the link shown in the terminal (usually **`http://localhost:5173`**) in Chrome.

---

## Step 3: Set Up MetaMask (Do This Once — Zero Frustration!)

Hardhat uses the **exact same 20 test wallets** on every computer. We will connect MetaMask to your local Hardhat blockchain and import the 3 role accounts (Admin, Client, Freelancer) so you can **visually see ETH moving in and out of wallets**.

### 3A. Add the Hardhat Local Network in MetaMask
1. Open the **MetaMask** extension in Chrome.
2. Click the **network dropdown** in the top-left corner of MetaMask.
3. Click **"Add a custom network"** (or **Settings → Networks → Add a network manually**).
4. Fill in these exact values:
   - **Network name:** `Hardhat Local`
   - **Default RPC URL:** `http://127.0.0.1:8545`
   - **Chain ID:** `31337`
   - **Currency symbol:** `ETH`
5. Click **Save**, and make sure **Hardhat Local** is selected as your active network.

### 3B. Import the 3 Demo Wallets into MetaMask
In MetaMask, click the **Account dropdown** at the top center → **Add account or hardware wallet** → **Import account** → paste the Private Key below → click **Import**. Rename each account inside MetaMask so you never get confused!

| Role | Name It in MetaMask | Wallet Address | Private Key to Paste |
| :--- | :--- | :--- | :--- |
| **Client** | `Client (Hardhat #1)` | `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` | `0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d` |
| **Freelancer** | `Freelancer (Hardhat #2)` | `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` | `0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a` |
| **Admin** | `Admin (Hardhat #0)` | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFB92266` | `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80` |

> **Check:** Once imported on the `Hardhat Local` network, each account should immediately display **`10000 ETH`**!

### 3C. THE GOLDEN RULE OF METAMASK + HARDHAT (Read This!)
Whenever you **stop and restart `npx hardhat node`**, the blockchain resets back to block `0`, but MetaMask still remembers the old transaction count (nonce). If you don't clear it, MetaMask will fail with a `Nonce too high` error.

**Fix (takes 3 seconds):** Whenever you restart `npx hardhat node`, open MetaMask → click the **three dots (⋮)** top right → **Settings → Advanced → Clear activity tab data** (do this for whichever imported account you are using).

---

## Step 4: Demo Login Accounts (Pre-Loaded in Database)

The database (`backend/db.json`) comes pre-loaded with 3 clean accounts that already match the 3 Hardhat wallet addresses above. The password for all three is **`password123`**:

| Role | Email | Password | Matching MetaMask Account |
| :--- | :--- | :--- | :--- |
| **Client** | `client@gmail.com` | `password123` | `Client (Hardhat #1)` (`0x7099...79C8`) |
| **Freelancer** | `freelancer@gmail.com` | `password123` | `Freelancer (Hardhat #2)` (`0x3C44...93BC`) |
| **Admin** | `admin@gmail.com` | `password123` | `Admin (Hardhat #0)` (`0xf39F...2266`) |

---

## Step 5: Full End-to-End Live Demo Script (Proving ETH Moves!)

Follow this exact flow to demonstrate the entire project cleanly to your faculty/examiners:

> **Important Navbar Tip:**
> - Look at the top-right wallet button in TalentVortex's navbar.
> - If it shows a green **`Simulate: CLIENT`** button and you want **MetaMask popups**, simply **click that green `Simulate:` button once** — it will immediately switch to MetaMask and display your connected wallet address (e.g., `0x7099...79C8`).
> - Whenever you switch logins (e.g., Client → Freelancer), **also switch the active account inside MetaMask** to match!

### Part 1: Client Posts a Gig (Off-Chain — Zero Gas Fees!)
1. Open `http://localhost:5173` and click **Login / Join**.
2. Log in as **Client**: `client@gmail.com` / `password123`.
3. Switch MetaMask to **`Client (Hardhat #1)`** (`0x7099...`) and make sure the navbar shows your connected MetaMask wallet (click the green `Simulate:` button if it says Simulate).
4. Note the Client's starting MetaMask balance: **`10000 ETH`**.
5. Click **Post a Gig**, fill in a title (e.g., `"Build Web3 Landing Page"`), budget **`2`** ETH, deadline, and milestones totaling **100%** (e.g., `40%` and `60%`).
6. Submit! Notice **no MetaMask popup appears** — because posting a gig is off-chain to save gas fees.

### Part 2: Freelancer Applies (Off-Chain — Zero Gas Fees!)
1. Click the **Logout** icon in the top-right navbar.
2. Log in as **Freelancer**: `freelancer@gmail.com` / `password123`.
3. Switch MetaMask to **`Freelancer (Hardhat #2)`** (`0x3C44...`). Note the starting balance: **`10000 ETH`**.
4. Click **Discover Gigs**, find `"Build Web3 Landing Page"`, write a short cover letter, and click **Apply**.
5. Again, no gas fees are spent!

### Part 3: Client Hires & Locks ETH into Smart Contract Escrow (MONEY LEAVES CLIENT WALLET!)
1. Log out and log back in as **Client** (`client@gmail.com` / `password123`).
2. Switch MetaMask back to **`Client (Hardhat #1)`** (`0x7099...`). Make sure MetaMask is connected (not Simulation Mode).
3. Go to **Client Workspace**, expand the applicants under your gig, and click **Hire & Lock Escrow**.
4. **MetaMask pops up!** Click **Confirm** to lock `2 ETH` into `VortexEscrow.sol`.
5. **PROOF FOR EXAMINERS:** Open MetaMask on **`Client (Hardhat #1)`** — the balance has dropped from **`10000 ETH`** to **`~9998 ETH`**! Check **`Freelancer (Hardhat #2)`** — still **`10000 ETH`** because the 2 ETH is safely locked inside the Smart Contract Escrow!

### Part 4: Freelancer Submits IPFS Deliverable
1. Log out and log back in as **Freelancer** (`freelancer@gmail.com` / `password123`).
2. Switch MetaMask to **`Freelancer (Hardhat #2)`** (`0x3C44...`).
3. Go to **Freelance Portal** → click **Open Workspace** on the hired gig.
4. On Milestone 1, click **Generate IPFS CID** (or paste any CID) and click **Submit Deliverable**.
5. Confirm the **MetaMask popup**. Milestone 1 status turns to **`Submitted`**.

### Part 5: Client Approves Milestone (MONEY ENTERS FREELANCER WALLET!)
1. Log out and log back in as **Client** (`client@gmail.com` / `password123`).
2. Switch MetaMask to **`Client (Hardhat #1)`** (`0x7099...`).
3. Go to **Client Workspace** → open the active project → on Milestone 1 (`40%`), click **Approve & Release Funds**.
4. Confirm the **MetaMask popup**.
5. **PROOF FOR EXAMINERS:** Open MetaMask and switch to **`Freelancer (Hardhat #2)`** — the balance jumped from **`10000 ETH`** to **`~10000.8 ETH`** (`40%` of `2 ETH` paid straight from the smart contract, with 0% platform commission)!
6. Switch to the **Freelancer** login → **Freelance Portal**: the **Total Earned** / **Still in Escrow** cards and the progress bar on the gig show the payout read straight from the contract. The **Client Portal** shows matching **Total Paid / Locked in Escrow / Refunded** cards.

### Part 6 (Optional): Demo Double-Rejection Arbitration & On-Chain Reputation
- **To demo Arbitration:** On Milestone 2, have the Freelancer submit work → Client clicks **Reject** (Strike 1) → Freelancer re-submits → Client clicks **Reject** again (Strike 2) → Deal automatically freezes as **`Disputed`**! Log in as **Admin** (`admin@gmail.com` / `password123`), switch MetaMask to **`Admin (Hardhat #0)`**, open **Admin Panel**, and settle the ETH split.
- **To demo Reputation:** Once all milestones are approved (Deal `Completed`), both Client and Freelancer can submit a 1–5 star rating in the workspace. The permanent on-chain star rating badge (e.g., `★ 5.0`) appears in the navbar and applicant cards!

---

## Backup Plan: Simulation Mode (If MetaMask Ever Acts Up Live!)

If MetaMask ever freezes or refuses to pop up during a live presentation, **don't panic!**
1. In the top-right navbar, click the tiny **`Client`**, **`Freelance`**, or **`Admin`** button to match your logged-in user.
2. Every smart contract action will now sign automatically using Hardhat's local RPC without needing MetaMask popups.
3. **Best part:** Because it still runs on the **real local Hardhat blockchain**, if you open MetaMask on the side, **you will STILL see the exact same ETH balances going down for the Client and up for the Freelancer in real time!**

---

## Troubleshooting Cheat Sheet

| Problem / Error | Exact Fix |
| :--- | :--- |
| **`Nonce too high` / transaction stuck in MetaMask** | You restarted `npx hardhat node`. Open MetaMask → **⋮ → Settings → Advanced → Clear activity tab data**. |
| **`Unauthorized` / `onlyClient` / `onlyFreelancer` error** | Your active MetaMask account doesn't match who you logged in as. Switch MetaMask to `Client (#1)`, `Freelancer (#2)`, or `Admin (#0)` to match your login. |
| **MetaMask says `0 ETH` instead of `10000 ETH`** | Make sure MetaMask is switched to the **`Hardhat Local` (Chain ID `31337`)** network AND that Terminal 1 (`npx hardhat node`) is running. |
| **Refreshed the page and it switched to `Simulate:` mode** | That's normal auto-fallback on refresh. Click the green **`Simulate:`** button in the top navbar once to switch right back to MetaMask. |
| **Contract call fails / returns empty data** | Re-run `npx hardhat run scripts/deploy.js --network localhost` in `blockchain/` (it auto-updates `frontend/src/utils/contract.js`), then refresh the browser. |
| **Old gigs show "Failed to load on-chain deal data" or hiring says `dealId is already linked`** | The Hardhat node was restarted. In `blockchain/` run `npm run reset-demo`, then refresh the browser. |
| **Port `5001` or `8545` already in use** | Close any old terminal running `node server.js` or `npx hardhat node`, then start them again. |
