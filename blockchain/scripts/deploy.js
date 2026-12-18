const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

/**
 * Returns contract.js source with CONTRACT_ADDRESS and CONTRACT_ABI replaced.
 * Function replacers are used so "$" sequences in the data are never interpreted.
 */
function syncFrontendContract(content, address, abi) {
  const addrRe = /export const CONTRACT_ADDRESS = "0x[a-fA-F0-9]+";/;
  const abiRe = /export const CONTRACT_ABI = \[[\s\S]*?\r?\n\];/;
  if (!addrRe.test(content)) throw new Error("CONTRACT_ADDRESS line not found in contract.js");
  if (!abiRe.test(content)) throw new Error("CONTRACT_ABI block not found in contract.js");
  return content
    .replace(addrRe, () => `export const CONTRACT_ADDRESS = "${address}";`)
    .replace(abiRe, () => `export const CONTRACT_ABI = ${JSON.stringify(abi, null, 2)};`);
}

async function main() {
  console.log("Starting deployment of VortexEscrow smart contract...");

  const VortexEscrow = await hre.ethers.getContractFactory("VortexEscrow");
  const escrow = await VortexEscrow.deploy();

  await escrow.waitForDeployment();
  const address = await escrow.getAddress();

  console.log(`VortexEscrow successfully deployed to: ${address}`);

  // Write address to a txt file in blockchain and frontend folders for easy reference
  const deployInfoDir = path.join(__dirname, "../build");
  if (!fs.existsSync(deployInfoDir)) {
    fs.mkdirSync(deployInfoDir, { recursive: true });
  }
  
  fs.writeFileSync(
    path.join(deployInfoDir, "deployed_address.txt"),
    address
  );
  
  console.log("Saved deployed contract address to build/deployed_address.txt");

  // Automatically sync CONTRACT_ADDRESS and CONTRACT_ABI into frontend/src/utils/contract.js
  const frontendContractPath = path.join(__dirname, "../../frontend/src/utils/contract.js");
  if (fs.existsSync(frontendContractPath)) {
    const artifactPath = path.join(__dirname, "../artifacts/contracts/VortexEscrow.sol/VortexEscrow.json");
    const abi = JSON.parse(fs.readFileSync(artifactPath, "utf8")).abi;
    const content = fs.readFileSync(frontendContractPath, "utf8");
    fs.writeFileSync(frontendContractPath, syncFrontendContract(content, address, abi), "utf8");
    console.log("Automatically updated CONTRACT_ADDRESS and CONTRACT_ABI in frontend/src/utils/contract.js");
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
