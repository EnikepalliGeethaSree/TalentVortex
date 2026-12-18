const { ethers } = require("ethers");

const mnemonic = "test test test test test test test test test test test junk";

console.log("Deriving first 10 accounts:");
for (let i = 0; i < 10; i++) {
  const wallet = ethers.HDNodeWallet.fromMnemonic(ethers.Mnemonic.fromPhrase(mnemonic), `m/44'/60'/0'/0/${i}`);
  console.log(`Account #${i}: ${wallet.address} -> ${wallet.privateKey}`);
}

