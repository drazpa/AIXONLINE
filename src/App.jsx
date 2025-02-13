import React, { useState, useEffect } from 'react';
import { Client, Wallet, xrpToDrops } from 'xrpl';
import toast from 'react-hot-toast';
import { Buffer } from 'buffer';

// Import components
import { XRPScanLink } from './components/XRPScanLink';
import { ProgressModal } from './components/ProgressModal';
import { Modal } from './components/Modal';
import { NetworkSelector } from './components/NetworkSelector';
import { WalletManager } from './components/WalletManager';
import { WalletAssets } from './components/WalletAssets';
import { TrustlineSetup } from './components/TrustlineSetup';
import { SendXRP } from './components/SendXRP';
import { ActivityLog } from './components/ActivityLog';
import { Navigation } from './components/Navigation';
import { NFT } from './components/NFT';
import { MobileMenu } from './components/MobileMenu';
import { PriceTicker } from './components/PriceTicker';
import { MagicAI } from './components/MagicAI';
import { ConnectionManager } from './components/ConnectionManager';
import { AirMiner } from './components/AirMiner';

// Known tokens that should always be shown
const KNOWN_TOKENS = [
  {
    currency: 'MINT',
    currencyHex: '4D494E5400000000000000000000000000000000',
    issuer: 'rwCsCz93A1svS6Yv8hFqUeKLdTLhBpvqGD',
    name: 'MINT Token'
  },
  {
    currency: 'MAGIC',
    currencyHex: '4D41474943000000000000000000000000000000',
    issuer: 'rwCsCz93A1svS6Yv8hFqUeKLdTLhBpvqGD',
    name: 'MAGIC Token'
  }
];

export default function App() {
  const [loading, setLoading] = useState(false);
  const [wallet, setWallet] = useState(null);
  const [savedWallets, setSavedWallets] = useState([]);
  const [balance, setBalance] = useState(null);
  const [network, setNetwork] = useState('testnet');
  const [tokenBalances, setTokenBalances] = useState([]);
  const [trustlines, setTrustlines] = useState([]);
  const [showActivityModal, setShowActivityModal] = useState(false);
  const [activityLog, setActivityLog] = useState([]);
  const [showProgressModal, setShowProgressModal] = useState(false);
  const [progressSteps, setProgressSteps] = useState([]);
  const [activeTab, setActiveTab] = useState('wallet');
  const [showConnectionManager, setShowConnectionManager] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem('xrpl_wallets');
    if (stored) {
      setSavedWallets(JSON.parse(stored));
    }
    const storedActivity = localStorage.getItem('xrpl_activity');
    if (storedActivity) {
      setActivityLog(JSON.parse(storedActivity));
    }
  }, []);

  useEffect(() => {
    if (wallet) {
      fetchBalancesAndTrustlines();
    }
  }, [wallet]);

  const logActivity = (activity) => {
    const newActivity = {
      id: Date.now(),
      timestamp: new Date().toISOString(),
      ...activity
    };
    setActivityLog(prev => {
      const updated = [newActivity, ...prev];
      localStorage.setItem('xrpl_activity', JSON.stringify(updated));
      return updated;
    });
  };

  const getServerUrl = () => {
    return network === 'mainnet' 
      ? "wss://xrplcluster.com" 
      : "wss://s.altnet.rippletest.net:51233";
  };

  const connectToXRPL = async () => {
    const client = new Client(getServerUrl());
    await client.connect();
    return client;
  };

  const fetchBalancesAndTrustlines = async () => {
    if (!wallet) return;

    try {
      setLoading(true);
      const client = await connectToXRPL();

      const accountInfo = await client.request({
        command: "account_lines",
        account: wallet.address,
      });

      const balances = await client.request({
        command: "account_objects",
        account: wallet.address,
        type: "state",
        deletion_blockers_only: false,
      });

      const xrpBalance = await client.getXrpBalance(wallet.address);
      setBalance(xrpBalance);

      const lines = accountInfo.result.lines.map(line => ({
        currency: line.currency,
        currencyHex: Buffer.from(line.currency, 'ascii').toString('hex').toUpperCase(),
        issuer: line.account,
        limit: line.limit,
        balance: line.balance,
      }));
      setTrustlines(lines);

      const tokens = accountInfo.result.lines
        .filter(line => parseFloat(line.balance) !== 0)
        .map(line => ({
          currency: line.currency,
          currencyHex: Buffer.from(line.currency, 'ascii').toString('hex').toUpperCase(),
          issuer: line.account,
          balance: line.balance,
        }));
      setTokenBalances(tokens);

      await client.disconnect();
      logActivity({
        type: 'BALANCE_CHECK',
        message: 'Balances and trustlines updated'
      });
    } catch (error) {
      toast.error('Error fetching balances: ' + error.message);
      logActivity({
        type: 'ERROR',
        message: 'Failed to fetch balances',
        error: error.message
      });
    } finally {
      setLoading(false);
    }
  };

  const saveWallet = (walletData) => {
    const newWallets = [...savedWallets, {
      ...walletData,
      network,
      timestamp: new Date().toISOString()
    }];
    setSavedWallets(newWallets);
    localStorage.setItem('xrpl_wallets', JSON.stringify(newWallets));
    logActivity({
      type: 'WALLET_SAVED',
      message: `Wallet saved: ${walletData.address}`,
      address: walletData.address
    });
  };

  const loadWallet = async (savedWallet) => {
    try {
      setLoading(true);
      setNetwork(savedWallet.network);
      
      const client = new Client(
        savedWallet.network === 'mainnet' 
          ? "wss://xrplcluster.com" 
          : "wss://s.altnet.rippletest.net:51233"
      );
      
      await client.connect();
      const loadedWallet = Wallet.fromSeed(savedWallet.seed);
      setWallet(loadedWallet);

      try {
        const accountInfo = await client.request({
          command: 'account_info',
          account: loadedWallet.address,
          ledger_index: 'validated'
        });
        
        const xrpBalance = (parseInt(accountInfo.result.account_data.Balance) / 1000000).toString();
        setBalance(xrpBalance);
        
        const accountLines = await client.request({
          command: "account_lines",
          account: loadedWallet.address,
        });

        const lines = accountLines.result.lines.map(line => ({
          currency: line.currency,
          currencyHex: Buffer.from(line.currency, 'ascii').toString('hex').toUpperCase().padEnd(40, '0'),
          issuer: line.account,
          limit: line.limit,
          balance: line.balance,
        }));

        const existingLines = new Map(
          lines.map(line => [`${line.currencyHex}-${line.issuer}`, line])
        );

        const mergedTrustlines = KNOWN_TOKENS.map(knownToken => {
          const key = `${knownToken.currencyHex}-${knownToken.issuer}`;
          const existingLine = existingLines.get(key);
          
          if (existingLine) {
            return {
              ...existingLine,
              currencyHex: knownToken.currencyHex,
              name: knownToken.name
            };
          }

          return {
            currency: knownToken.currency,
            currencyHex: knownToken.currencyHex,
            issuer: knownToken.issuer,
            name: knownToken.name,
            balance: '0',
            limit: '0'
          };
        });

        lines.forEach(line => {
          const isKnownToken = KNOWN_TOKENS.some(
            known => known.currencyHex === line.currencyHex && known.issuer === line.issuer
          );
          if (!isKnownToken) {
            mergedTrustlines.push(line);
          }
        });

        setTrustlines(mergedTrustlines);
        setTokenBalances(mergedTrustlines.filter(line => parseFloat(line.balance) !== 0));

      } catch (error) {
        if (error.data?.error === 'actNotFound') {
          setBalance('0');
          toast.warning('Account not activated. Send XRP to activate.');
          
          const defaultTokens = KNOWN_TOKENS.map(token => ({
            ...token,
            balance: '0',
            limit: '0'
          }));
          setTrustlines(defaultTokens);
          setTokenBalances(defaultTokens);
        } else {
          throw error;
        }
      }

      if (!savedWallets.some(w => w.address === loadedWallet.address)) {
        saveWallet({
          seed: savedWallet.seed,
          address: loadedWallet.address,
          network: savedWallet.network
        });
      }

      await client.disconnect();
      toast.success('Wallet loaded successfully!');
      
      logActivity({
        type: 'WALLET_LOADED',
        message: `Wallet loaded: ${loadedWallet.address}`,
        address: loadedWallet.address
      });
      
    } catch (error) {
      console.error('Error loading wallet:', error);
      toast.error('Error loading wallet: ' + error.message);
      setWallet(null);
      setBalance(null);
      setTrustlines([]);
      setTokenBalances([]);
      
      logActivity({
        type: 'ERROR',
        message: 'Failed to load wallet',
        error: error.message
      });
    } finally {
      setLoading(false);
    }
  };

  const deleteWallet = (address) => {
    const newWallets = savedWallets.filter(w => w.address !== address);
    setSavedWallets(newWallets);
    localStorage.setItem('xrpl_wallets', JSON.stringify(newWallets));
    if (wallet && wallet.address === address) {
      setWallet(null);
      setBalance(null);
    }
    toast.success('Wallet deleted successfully!');
    logActivity({
      type: 'WALLET_DELETED',
      message: `Wallet deleted: ${address}`,
      address: address
    });
  };

  const generateWallet = async () => {
    try {
      setLoading(true);
      setProgressSteps([
        { message: 'Connecting to XRPL...', status: 'pending' }
      ]);
      setShowProgressModal(true);
      
      const client = await connectToXRPL();
      
      setProgressSteps(prev => [
        { message: 'Connected to XRPL', status: 'complete' },
        { message: 'Generating new wallet...', status: 'pending' }
      ]);
      
      const newWallet = Wallet.generate();
      
      if (network === 'testnet') {
        setProgressSteps(prev => [
          ...prev.slice(0, -1),
          { message: 'Wallet generated', status: 'complete' },
          { message: 'Funding wallet with test XRP...', status: 'pending' }
        ]);
        
        const fundingResult = await client.fundWallet(newWallet);
        setBalance(fundingResult.balance);
        toast.success('Wallet generated and funded successfully!');
      } else {
        setBalance('0');
        toast.success('Wallet generated! Please fund it with XRP to activate.');
      }
      
      setWallet(newWallet);
      saveWallet({
        address: newWallet.address,
        seed: newWallet.seed,
        balance: balance
      });
      
      setProgressSteps(prev => [
        ...prev.slice(0, -1),
        { message: 'Wallet setup complete', status: 'complete' }
      ]);
      
      logActivity({
        type: 'WALLET_GENERATED',
        message: `New wallet generated: ${newWallet.address}`,
        address: newWallet.address
      });
      
      await client.disconnect();
    } catch (error) {
      setProgressSteps(prev => [
        ...prev,
        { message: 'Error: ' + error.message, status: 'error' }
      ]);
      toast.error('Error generating wallet: ' + error.message);
      logActivity({
        type: 'ERROR',
        message: 'Failed to generate wallet',
        error: error.message
      });
    } finally {
      setLoading(false);
      setTimeout(() => setShowProgressModal(false), 2000);
    }
  };

  const setupTrustline = async (trustlineData) => {
    if (!wallet) {
      toast.error('Please generate a wallet first');
      return;
    }

    if (!trustlineData.currency || !trustlineData.issuer || !trustlineData.value) {
      toast.error('Please fill in all trustline fields');
      return;
    }

    try {
      setLoading(true);
      setProgressSteps([
        { message: 'Connecting to XRPL...', status: 'pending' }
      ]);
      setShowProgressModal(true);
      
      const client = await connectToXRPL();

      setProgressSteps(prev => [
        { message: 'Connected to XRPL', status: 'complete' },
        { message: 'Preparing trustline transaction...', status: 'pending' }
      ]);

      const trustlineTx = {
        TransactionType: "TrustSet",
        Account: wallet.address,
        LimitAmount: {
          currency: trustlineData.currency.toUpperCase(),
          issuer: trustlineData.issuer,
          value: trustlineData.value,
        },
      };

      const preparedTx = await client.autofill(trustlineTx);
      const signedTx = wallet.sign(preparedTx);

      setProgressSteps(prev => [
        ...prev.slice(0, -1),
        { message: 'Transaction prepared', status: 'complete' },
        { message: 'Submitting transaction...', status: 'pending' }
      ]);

      const result = await client.submitAndWait(signedTx.tx_blob);

      if (result.result.meta.TransactionResult === "tesSUCCESS") {
        toast.success('Trustline established successfully!');
        setProgressSteps(prev => [
          ...prev.slice(0, -1),
          { message: 'Trustline established', status: 'complete' }
        ]);
        logActivity({
          type: 'TRUSTLINE_CREATED',
          message: `Trustline created for ${trustlineData.currency}`,
          hash: result.result.hash,
          currency: trustlineData.currency,
          issuer: trustlineData.issuer
        });
        await fetchBalancesAndTrustlines();
      } else {
        throw new Error(result.result.meta.TransactionResult);
      }

      await client.disconnect();
    } catch (error) {
      setProgressSteps(prev => [
        ...prev,
        { message: 'Error: ' + error.message, status: 'error' }
      ]);
      toast.error('Error setting up trustline: ' + error.message);
      logActivity({
        type: 'ERROR',
        message: 'Failed to setup trustline',
        error: error.message
      });
    } finally {
      setLoading(false);
      setTimeout(() => setShowProgressModal(false), 2000);
    }
  };

  const sendTransaction = async (destinationAddress, amount) => {
    if (!wallet || !destinationAddress || !amount) {
      toast.error('Please fill in all fields');
      return;
    }

    try {
      setLoading(true);
      setProgressSteps([
        { message: 'Connecting to XRPL...', status: 'pending' }
      ]);
      setShowProgressModal(true);
      
      const client = await connectToXRPL();

      setProgressSteps(prev => [
        { message: 'Connected to XRPL', status: 'complete' },
        { message: 'Preparing transaction...', status: 'pending' }
      ]);

      const transaction = {
        TransactionType: "Payment",
        Account: wallet.address,
        Destination: destinationAddress,
        Amount: xrpToDrops(amount),
      };

      const preparedTx = await client.autofill(transaction);
      const signedTx = wallet.sign(preparedTx);

      setProgressSteps(prev => [
        ...prev.slice(0, -1),
        { message: 'Transaction prepared', status: 'complete' },
        { message: 'Submitting transaction...', status: 'pending' }
      ]);

      const result = await client.submitAndWait(signedTx.tx_blob);

      if (result.result.meta.TransactionResult === "tesSUCCESS") {
        const newBalance = await client.getXrpBalance(wallet.address);
        setBalance(newBalance);
        toast.success('Transaction completed successfully!');
        setProgressSteps(prev => [
          ...prev.slice(0, -1),
          { message: 'Transaction complete', status: 'complete' }
        ]);
        logActivity({
          type: 'PAYMENT_SENT',
          message: `Sent ${amount} XRP to ${destinationAddress}`,
          hash: result.result.hash,
          amount: amount,
          destination: destinationAddress
        });
      } else {
        throw new Error(result.result.meta.TransactionResult);
      }

      await client.disconnect();
    } catch (error) {
      setProgressSteps(prev => [
        ...prev,
        { message: 'Error: ' + error.message, status: 'error' }
      ]);
      toast.error('Error sending transaction: ' + error.message);
      logActivity({
        type: 'ERROR',
        message: 'Failed to send transaction',
        error: error.message
      });
    } finally {
      setLoading(false);
      setTimeout(() => setShowProgressModal(false), 2000);
    }
  };

  return (
    <div className="min-h-screen p-4">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-gray-900/50 backdrop-blur-lg rounded-lg border border-gray-700/50 p-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            {/* Mobile Layout */}
            <div className="flex flex-col items-center w-full md:hidden">
              {/* Logo */}
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-green-500 to-green-600 flex items-center justify-center shadow-lg shadow-green-500/20 mb-2">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                </svg>
              </div>
              
              {/* Title */}
              <h1 className="text-xl font-bold text-white mb-2">MagicMint Wallet</h1>
              
              {/* Price Ticker */}
              <PriceTicker />

              {/* Mobile Menu - Absolute positioned in top right */}
              <div className="absolute top-4 right-4">
                <MobileMenu
                  activeTab={activeTab}
                  setActiveTab={setActiveTab}
                  network={network}
                  setNetwork={setNetwork}
                  onActivityLog={() => setShowActivityModal(true)}
                  onScanQR={() => setShowConnectionManager(true)}
                />
              </div>
            </div>

            {/* Desktop Layout */}
            <div className="hidden md:flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-green-500 to-green-600 flex items-center justify-center shadow-lg shadow-green-500/20">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                </svg>
              </div>
              <div className="flex items-center gap-4">
                <h1 className="text-xl font-bold text-white">MagicMint Wallet</h1>
                <PriceTicker />
              </div>
            </div>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center gap-4">
              <button
                onClick={() => setShowConnectionManager(true)}
                className="p-2 text-gray-400 hover:text-gray-300 hover:bg-gray-700/50 rounded-md transition-all duration-200"
                title="Scan QR Code"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v1m6 11h2m-6 0h-2v4m0 0h4m-4-8h4m-4 4h4m6-4v1m-4-1v1m-4-1v1m-4-1v1m2-4h12a2 2 0 012 2v8a2 2 0 01-2 2H6a2 2 0 01-2-2v-8a2 2 0 012-2h2m4 0h2" />
                </svg>
              </button>

              <div className="flex gap-2">
                <button
                  onClick={() => setActiveTab('wallet')}
                  className={`px-3 py-1 rounded-md transition-all duration-200 ${
                    activeTab === 'wallet'
                      ? 'bg-gradient-to-r from-green-600 to-green-500 text-white shadow-lg shadow-green-500/20'
                      : 'text-gray-400 hover:text-gray-300 hover:bg-gray-700/50'
                  }`}
                >
                  Wallet
                </button>
                <button
                  onClick={() => setActiveTab('nft')}
                  className={`px-3 py-1 rounded-md transition-all duration-200 ${
                    activeTab === 'nft'
                      ? 'bg-gradient-to-r from-green-600 to-green-500 text-white shadow-lg shadow-green-500/20'
                      : 'text-gray-400 hover:text-gray-300 hover:bg-gray-700/50'
                  }`}
                >
                  NFTs
                </button>
                <button
                  onClick={() => setActiveTab('air-miner')}
                  className={`px-3 py-1 rounded-md transition-all duration-200 ${
                    activeTab === 'air-miner'
                      ? 'bg-gradient-to-r from-green-600 to-green-500 text-white shadow-lg shadow-green-500/20'
                      : 'text-gray-400 hover:text-gray-300 hover:bg-gray-700/50'
                  }`}
                >
                  Air Miner
                </button>
                <button
                  onClick={() => setActiveTab('magic-ai')}
                  className={`px-3 py-1 rounded-md transition-all duration-200 ${
                    activeTab === 'magic-ai'
                      ? 'bg-gradient-to-r from-green-600 to-green-500 text-white shadow-lg shadow-green-500/20'
                      : 'text-gray-400 hover:text-gray-300 hover:bg-gray-700/50'
                  }`}
                >
                  Magic AI
                </button>
              </div>

              <NetworkSelector network={network} setNetwork={setNetwork} />

              <button
                onClick={() => setShowActivityModal(true)}
                className="p-2 text-gray-400 hover:text-gray-300 hover:bg-gray-700/50 rounded-md transition-all duration-200"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {activeTab === 'wallet' && (
          <div className="space-y-6">
            {/* Chart and Token Balances */}
            {wallet && (
              <WalletAssets
                balance={balance}
                tokenBalances={tokenBalances}
                trustlines={trustlines}
                loading={loading}
                fetchBalancesAndTrustlines={fetchBalancesAndTrustlines}
                network={network}
                wallet={wallet}
              />
            )}

            <WalletManager
              loading={loading}
              generateWallet={generateWallet}
              wallet={wallet}
              balance={balance}
              savedWallets={savedWallets}
              loadWallet={loadWallet}
              deleteWallet={deleteWallet}
              network={network}
              fetchBalancesAndTrustlines={fetchBalancesAndTrustlines}
            />

            {wallet && (
              <>
                <TrustlineSetup 
                  loading={loading} 
                  setupTrustline={setupTrustline} 
                  wallet={wallet}
                  network={network}
                  trustlines={trustlines}
                  fetchBalancesAndTrustlines={fetchBalancesAndTrustlines}
                />
                <SendXRP 
                  loading={loading} 
                  sendTransaction={sendTransaction} 
                  wallet={wallet}
                  tokenBalances={tokenBalances}
                  network={network}
                />
              </>
            )}
          </div>
        )}

        {activeTab === 'nft' && wallet && (
          <NFT wallet={wallet} network={network} />
        )}

        {activeTab === 'air-miner' && wallet && (
          <AirMiner wallet={wallet} network={network} />
        )}

        {activeTab === 'magic-ai' && wallet && (
          <MagicAI wallet={wallet} network={network} />
        )}

        <Modal
          isOpen={showActivityModal}
          onClose={() => setShowActivityModal(false)}
          title="Activity Log"
        >
          <ActivityLog activities={activityLog} network={network} />
        </Modal>

        {/* Connection Manager Modal */}
        <Modal
          isOpen={showConnectionManager}
          onClose={() => setShowConnectionManager(false)}
          title="Connect Apps"
        >
          <ConnectionManager wallet={wallet} />
        </Modal>

        <ProgressModal isOpen={showProgressModal} steps={progressSteps} />
      </div>
    </div>
  );
}