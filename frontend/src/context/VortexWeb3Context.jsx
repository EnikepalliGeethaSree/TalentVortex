/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { ethers } from 'ethers';
import { CONTRACT_ADDRESS, CONTRACT_ABI } from '../utils/contract';
import { decodeContractError } from '../utils/errors';

const VortexWeb3Context = createContext(null);

const RPC_URL = 'http://127.0.0.1:8545';
const HARDHAT_CHAIN_ID = 31337;

// Deterministic Hardhat Private Keys for Simulation Mode
const SIMULATED_ACCOUNTS = {
  admin: {
    address: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFB92266",
    privateKey: "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"
  },
  client: {
    address: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
    privateKey: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d"
  },
  freelancer: {
    address: "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
    privateKey: "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a"
  },
  // Extra Hardhat accounts for newly registered users (keyed by slot name)
  account3: {
    address: "0x90F79bf6EB2c4f870365E785982E1f101E93b906",
    privateKey: "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6"
  },
  account4: {
    address: "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65",
    privateKey: "0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a"
  }
};

const sameAddr = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

export const VortexWeb3Provider = ({ children }) => {
  const [account, setAccount] = useState('');
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [contract, setContract] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [error, setError] = useState('');
  const [isSimulated, setIsSimulated] = useState(false);
  const [simulatedRole, setSimulatedRole] = useState('');
  // Always-available read-only contract (works with no wallet connected)
  const [readContract] = useState(() => new ethers.Contract(
    CONTRACT_ADDRESS,
    CONTRACT_ABI,
    new ethers.JsonRpcProvider(RPC_URL)
  ));

  const isMetaMaskAvailable = typeof window !== 'undefined' && typeof window.ethereum !== 'undefined';

  const storedWallet = localStorage.getItem('vortex_wallet');
  const walletMismatch = !isSimulated && !!account && !!storedWallet && !sameAddr(account, storedWallet);

  // Ask MetaMask to switch to the local Hardhat chain (adding it if it's unknown).
  // Failures are non-fatal: applyMetaMaskAccount still shows the wrong-network warning.
  const ensureHardhatChain = async () => {
    const current = await window.ethereum.request({ method: 'eth_chainId' });
    if (parseInt(current, 16) === HARDHAT_CHAIN_ID) return;
    const chainId = '0x' + HARDHAT_CHAIN_ID.toString(16);
    try {
      await window.ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId }] });
    } catch (err) {
      if (err?.code === 4902 || err?.data?.originalError?.code === 4902) {
        try {
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [{ chainId, chainName: 'Hardhat Local', rpcUrls: [RPC_URL], nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 } }],
          });
        } catch (addErr) {
          console.warn('Could not add Hardhat network to MetaMask:', addErr);
        }
      } else {
        console.warn('Could not switch MetaMask to Hardhat network:', err);
      }
    }
  };

  // Build signer/contract from MetaMask for a given account (no popup)
  const applyMetaMaskAccount = useCallback(async (address) => {
    const browserProvider = new ethers.BrowserProvider(window.ethereum);
    const activeSigner = await browserProvider.getSigner(address);
    const network = await browserProvider.getNetwork();
    const currentChainId = Number(network.chainId);

    setIsSimulated(false);
    setSimulatedRole('');
    setProvider(browserProvider);
    setAccount(address);
    setSigner(activeSigner);
    setChainId(currentChainId);
    setContract(new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, activeSigner));
    if (currentChainId !== 31337 && currentChainId !== 1337) {
      setError('Warning: You are not connected to the Hardhat Local Node (Chain ID 31337). Transactions will fail.');
    } else {
      setError('');
    }
    return address;
  }, []);

  const activateSimulationMode = useCallback((role, preferredAddress) => {
    try {
      setError('');
      const byAddress = preferredAddress
        ? Object.values(SIMULATED_ACCOUNTS).find((a) => sameAddr(a.address, preferredAddress))
        : null;
      const accountDetails = byAddress || SIMULATED_ACCOUNTS[role] || SIMULATED_ACCOUNTS.client;
      const effectiveRole = SIMULATED_ACCOUNTS[role] ? role : 'client';

      // Real connection to local Hardhat node, using programmatic keys instead of extension popups
      const jsonProvider = new ethers.JsonRpcProvider(RPC_URL);
      const localWallet = new ethers.Wallet(accountDetails.privateKey, jsonProvider);

      setIsSimulated(true);
      setSimulatedRole(effectiveRole);
      setProvider(jsonProvider);
      setAccount(accountDetails.address);
      setSigner(localWallet);
      setChainId(31337);
      setContract(new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, localWallet));

      console.log(`[VortexEngine] Programmatic Simulator active. Role: ${effectiveRole}, Address: ${accountDetails.address}`);
      return accountDetails.address;
    } catch (err) {
      console.error('Simulation activation failure:', err);
      setError(decodeContractError(err, 'Failed to initialize local network provider on port 8545.'));
      return false;
    }
  }, []);

  const connectWallet = useCallback(async () => {
    if (typeof window.ethereum === 'undefined') {
      setError('MetaMask not detected. Activating Automated Simulation Engine...');
      return activateSimulationMode(localStorage.getItem('vortex_role') || 'client', localStorage.getItem('vortex_wallet'));
    }
    try {
      setError('');
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      await ensureHardhatChain();
      const wallet = localStorage.getItem('vortex_wallet');
      const chosen = accounts.find((a) => sameAddr(a, wallet)) || accounts[0];
      return await applyMetaMaskAccount(chosen);
    } catch (err) {
      console.error('MetaMask connection error:', err);
      setError(decodeContractError(err, 'Failed to connect to MetaMask.'));
      return false;
    }
  }, [activateSimulationMode, applyMetaMaskAccount]);

  const syncWalletForRole = useCallback(async (role, registeredWallet) => {
    if (typeof window.ethereum !== 'undefined') {
      try {
        const accounts = await window.ethereum.request({ method: 'eth_accounts' });
        if (accounts && accounts.length > 0) {
          const chosen = accounts.find((a) => sameAddr(a, registeredWallet)) || accounts[0];
          return await applyMetaMaskAccount(chosen);
        }
      } catch (err) {
        console.error('MetaMask sync failed, using simulation:', err);
      }
    }
    return activateSimulationMode(role, registeredWallet);
  }, [activateSimulationMode, applyMetaMaskAccount]);

  const resetWallet = useCallback(() => {
    setAccount('');
    setProvider(null);
    setSigner(null);
    setContract(null);
    setChainId(null);
    setIsSimulated(false);
    setSimulatedRole('');
    setError('');
  }, []);

  // Single place for the initial decision on page load
  useEffect(() => {
    const storedRole = localStorage.getItem('vortex_role');
    if (storedRole && localStorage.getItem('vortex_token')) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time mount initialisation of wallet state from storage
      syncWalletForRole(storedRole, localStorage.getItem('vortex_wallet'));
    }
  }, [syncWalletForRole]);

  // Subscribe to MetaMask events (never auto-connects)
  useEffect(() => {
    if (typeof window.ethereum === 'undefined' || isSimulated) return undefined;

    const handleAccountsChanged = async (accounts) => {
      if (accounts && accounts.length > 0) {
        try {
          await applyMetaMaskAccount(accounts[0]);
        } catch (err) {
          setError(decodeContractError(err, 'Failed to switch MetaMask account.'));
        }
      } else {
        const storedRole = localStorage.getItem('vortex_role');
        if (storedRole && localStorage.getItem('vortex_token')) {
          activateSimulationMode(storedRole, localStorage.getItem('vortex_wallet'));
        } else {
          resetWallet();
        }
      }
    };
    const handleChainChanged = () => {
      window.location.reload();
    };

    window.ethereum.on('accountsChanged', handleAccountsChanged);
    window.ethereum.on('chainChanged', handleChainChanged);
    return () => {
      window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
      window.ethereum.removeListener('chainChanged', handleChainChanged);
    };
  }, [isSimulated, applyMetaMaskAccount, activateSimulationMode, resetWallet]);

  return (
    <VortexWeb3Context.Provider value={{
      account,
      provider,
      signer,
      contract,
      readContract,
      chainId,
      error,
      isSimulated,
      simulatedRole,
      connectWallet,
      activateSimulationMode,
      syncWalletForRole,
      resetWallet,
      walletMismatch,
      isMetaMaskAvailable
    }}>
      {children}
    </VortexWeb3Context.Provider>
  );
};

export const useVortexWeb3 = () => useContext(VortexWeb3Context);
export { SIMULATED_ACCOUNTS };
