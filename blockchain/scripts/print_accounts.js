const hre = require("hardhat");

async function main() {
  const signers = await hre.ethers.getSigners();
  console.log("Local Hardhat Accounts:");
  for (let i = 0; i < 5; i++) {
    console.log(`Account #${i}: ${signers[i].address}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
