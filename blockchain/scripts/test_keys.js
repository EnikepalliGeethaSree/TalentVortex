const { ethers } = require("ethers");

const keys = {
  admin: "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
  client: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
  freelancer: "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a"
};

for (const [name, key] of Object.entries(keys)) {
  const wallet = new ethers.Wallet(key);
  console.log(`${name}: expected address: ${wallet.address}`);
}
