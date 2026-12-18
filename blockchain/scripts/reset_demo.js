/**
 * Reset / repair the demo after the Hardhat node restarts.
 *
 *   npm run reset-demo            -> redeploy if needed, unlink gigs whose on-chain deal is gone
 *   npm run reset-demo:all        -> also reopen EVERY gig and clear applicants + notifications
 *
 * The Hardhat node keeps all chain state in memory, so a restart wipes every deal while
 * backend/db.json still points gigs at the old deal IDs. This script fixes that mismatch.
 * A backup of db.json is saved in backend/backups/ before any change.
 */
// Run with plain node: talk to the running localhost node, not an in-process chain.
process.env.HARDHAT_NETWORK = process.env.HARDHAT_NETWORK || "localhost";
const hre = require("hardhat");
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const DB_PATH = path.join(ROOT, "../backend/db.json");
const CONTRACT_JS = path.join(ROOT, "../frontend/src/utils/contract.js");
const RESET_ALL = process.argv.includes("--all") || process.env.RESET_ALL === "1";

function readContractAddress() {
  const src = fs.readFileSync(CONTRACT_JS, "utf8");
  const m = src.match(/export const CONTRACT_ADDRESS = "(0x[a-fA-F0-9]{40})";/);
  if (!m) throw new Error("CONTRACT_ADDRESS not found in frontend/src/utils/contract.js");
  return m[1];
}

function reopen(gig, clearApplicants) {
  gig.status = "open";
  gig.dealId = null;
  gig.hiredFreelancerId = null;
  delete gig.hiredFreelancerWallet;
  if (clearApplicants) gig.applicants = [];
}

async function main() {
  const provider = hre.ethers.provider;
  try {
    await provider.getBlockNumber();
  } catch {
    throw new Error("Cannot reach the Hardhat node on http://127.0.0.1:8545. Start it first: npx hardhat node");
  }

  // 1. Make sure the contract exists on the current chain.
  let address = readContractAddress();
  if ((await provider.getCode(address)) === "0x") {
    console.log(`No contract at ${address} (node was restarted). Redeploying...`);
    execSync("npx hardhat run scripts/deploy.js --network localhost", { cwd: ROOT, stdio: "inherit" });
    address = readContractAddress();
  } else {
    console.log(`Contract found at ${address}.`);
  }
  const escrow = await hre.ethers.getContractAt("VortexEscrow", address);

  // 2. Repair db.json.
  const db = JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
  const backupDir = path.join(path.dirname(DB_PATH), "backups");
  fs.mkdirSync(backupDir, { recursive: true });
  const backup = path.join(backupDir, `db.backup-${Date.now()}.json`);
  fs.writeFileSync(backup, JSON.stringify(db, null, 2), "utf8");

  const walletOf = (userId) =>
    ((db.users || []).find((u) => u.id === userId)?.walletAddress || "").toLowerCase();

  let unlinked = 0;
  for (const gig of db.gigs || []) {
    if (RESET_ALL) {
      reopen(gig, true);
      continue;
    }
    if (gig.dealId === null || gig.dealId === undefined || gig.dealId === "") continue;

    let valid = false;
    try {
      const deal = await escrow.deals(gig.dealId);
      // The deal must exist AND belong to this gig's client and hired freelancer.
      valid =
        deal.freelancer !== hre.ethers.ZeroAddress &&
        deal.client.toLowerCase() === walletOf(gig.clientId) &&
        (!gig.hiredFreelancerWallet || deal.freelancer.toLowerCase() === gig.hiredFreelancerWallet.toLowerCase());
    } catch {
      valid = false;
    }
    if (!valid) {
      console.log(`  - "${gig.title}": deal #${gig.dealId} not on chain -> reopened (applicants kept)`);
      reopen(gig, false);
      unlinked++;
    }
  }
  if (RESET_ALL) db.notifications = [];

  const tmp = DB_PATH + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmp, DB_PATH);

  console.log(`Backup saved: ${path.basename(backup)}`);
  if (RESET_ALL) {
    console.log(`Full reset: ${(db.gigs || []).length} gig(s) reopened, applicants and notifications cleared.`);
  } else {
    console.log(unlinked ? `Repaired ${unlinked} gig(s).` : "All gig/deal links are valid. Nothing to repair.");
  }
  console.log("Done. Refresh the browser (log out and back in if a page still shows an error).");
}

main().catch((err) => {
  console.error(err.message || err);
  process.exitCode = 1;
});
