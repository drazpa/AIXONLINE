import React, { useState } from 'react';
import { Client, Wallet, xrpToDrops } from 'xrpl';
import toast from 'react-hot-toast';
import { Buffer } from 'buffer';

const MINT_FEE = "10"; // 10 XRP per mint
const MINT_RECEIVER = "rJYBHCzX2vsLZHNm2cU4nytWQ6ndgdEUQb";

export function Mint({ wallet, network, savedWallets }) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [issuerWallet, setIssuerWallet] = useState(null);
  const [receiverWallet, setReceiverWallet] = useState(null);
  const [tokenConfig, setTokenConfig] = useState({
    currency: '',
    value: '',
    flags: {
      rippling: false,
      requireAuth: true,
      freezeEnabled: true,
      transferFeeEnabled: false
    },
    transferFee: 0
  });

  const generateWallet = async () => {
    try {
      setLoading(true);
      const client = new Client(
        network === 'mainnet' 
          ? "wss://xrplcluster.com" 
          : "wss://s.altnet.rippletest.net:51233"
      );
      await client.connect();

      const newWallet = Wallet.generate();
      
      if (network === 'testnet') {
        await client.fundWallet(newWallet);
      }

      await client.disconnect();
      return newWallet;
    } catch (error) {
      toast.error('Error generating wallet: ' + error.message);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const payMintFee = async () => {
    if (!wallet) {
      toast.error('Please connect your wallet first');
      return false;
    }

    try {
      setLoading(true);
      const client = new Client(
        network === 'mainnet' 
          ? "wss://xrplcluster.com" 
          : "wss://s.altnet.rippletest.net:51233"
      );
      await client.connect();

      // Check balance
      const balance = await client.getXrpBalance(wallet.address);
      if (parseFloat(balance) < parseFloat(MINT_FEE) + 0.000012) {
        toast.error(`Insufficient balance. You need at least ${MINT_FEE} XRP to mint`);
        return false;
      }

      // Send mint fee payment
      const payment = {
        TransactionType: "Payment",
        Account: wallet.address,
        Destination: MINT_RECEIVER,
        Amount: xrpToDrops(MINT_FEE)
      };

      const prepared = await client.autofill(payment);
      const signed = wallet.sign(prepared);
      const result = await client.submitAndWait(signed.tx_blob);

      if (result.result.meta.TransactionResult === "tesSUCCESS") {
        toast.success(`Mint fee payment of ${MINT_FEE} XRP successful!`);
        await client.disconnect();
        return true;
      } else {
        throw new Error(result.result.meta.TransactionResult);
      }
    } catch (error) {
      toast.error('Error paying mint fee: ' + error.message);
      return false;
    } finally {
      setLoading(false);
    }
  };

  const setupTrustline = async () => {
    // First pay the mint fee
    const feePaymentSuccess = await payMintFee();
    if (!feePaymentSuccess) {
      return;
    }

    if (!receiverWallet || !issuerWallet) {
      toast.error('Please select both issuer and receiver wallets');
      return;
    }

    try {
      setLoading(true);
      const client = new Client(
        network === 'mainnet' 
          ? "wss://xrplcluster.com" 
          : "wss://s.altnet.rippletest.net:51233"
      );
      await client.connect();

      const trustSet = {
        TransactionType: "TrustSet",
        Account: receiverWallet.address,
        LimitAmount: {
          currency: tokenConfig.currency,
          issuer: issuerWallet.address,
          value: tokenConfig.value
        }
      };

      const prepared = await client.autofill(trustSet);
      const signed = receiverWallet.sign(prepared);
      const result = await client.submitAndWait(signed.tx_blob);

      if (result.result.meta.TransactionResult === "tesSUCCESS") {
        toast.success('Trustline established successfully!');
        setStep(5);
      } else {
        throw new Error(result.result.meta.TransactionResult);
      }

      await client.disconnect();
    } catch (error) {
      toast.error('Error setting up trustline: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const issueToken = async () => {
    if (!issuerWallet || !receiverWallet) {
      toast.error('Please complete all previous steps first');
      return;
    }

    try {
      setLoading(true);
      const client = new Client(
        network === 'mainnet' 
          ? "wss://xrplcluster.com" 
          : "wss://s.altnet.rippletest.net:51233"
      );
      await client.connect();

      const payment = {
        TransactionType: "Payment",
        Account: issuerWallet.address,
        Destination: receiverWallet.address,
        Amount: {
          currency: tokenConfig.currency,
          value: tokenConfig.value,
          issuer: issuerWallet.address
        }
      };

      const prepared = await client.autofill(payment);
      const signed = issuerWallet.sign(prepared);
      const result = await client.submitAndWait(signed.tx_blob);

      if (result.result.meta.TransactionResult === "tesSUCCESS") {
        toast.success('Token issued successfully!');
        setStep(6);
      } else {
        throw new Error(result.result.meta.TransactionResult);
      }

      await client.disconnect();
    } catch (error) {
      toast.error('Error issuing token: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-gray-900/50 backdrop-blur-lg rounded-lg border border-gray-700/50 p-6">
        <h2 className="text-2xl font-bold text-white mb-6">Custom Token Minting</h2>
        
        {/* Add mint fee notice */}
        <div className="mb-6 p-4 bg-gray-800/50 rounded-lg border border-gray-700/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-green-500/20 to-green-600/20 flex items-center justify-center">
              <svg className="w-5 h-5 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <div>
              <h3 className="text-white font-medium">Mint Fee Required</h3>
              <p className="text-gray-400 text-sm">
                A fee of {MINT_FEE} XRP is required to mint tokens. This will be charged when setting up the trustline.
              </p>
            </div>
          </div>
        </div>

        {/* Step 1: Select Issuer Wallet */}
        <div className={"space-y-4" + (step !== 1 ? " hidden" : "")}>
          <h3 className="text-lg font-semibold text-white">Step 1: Select Issuer Wallet</h3>
          <div className="space-y-4">
            {savedWallets.map((saved) => (
              <button
                key={saved.address}
                onClick={() => {
                  const wallet = Wallet.fromSeed(saved.seed);
                  setIssuerWallet(wallet);
                  setStep(2);
                }}
                className="w-full p-4 bg-gray-800/50 rounded-lg border border-gray-700/50 text-left hover:bg-gray-700/50 transition-all"
              >
                <div className="text-white font-medium">{saved.address}</div>
                <div className="text-gray-400 text-sm">Network: {saved.network}</div>
              </button>
            ))}
            <button
              onClick={async () => {
                const newWallet = await generateWallet();
                setIssuerWallet(newWallet);
                setStep(2);
              }}
              disabled={loading}
              className="w-full bg-green-600 text-white py-3 px-4 rounded-lg hover:bg-green-700 disabled:opacity-50"
            >
              {loading ? 'Generating...' : 'Generate New Wallet'}
            </button>
          </div>
        </div>

        {/* Step 2: Select Receiver Wallet */}
        <div className={"space-y-4" + (step !== 2 ? " hidden" : "")}>
          <h3 className="text-lg font-semibold text-white">Step 2: Select Receiver Wallet</h3>
          <div className="space-y-4">
            {savedWallets
              .filter(saved => saved.address !== issuerWallet?.address)
              .map((saved) => (
                <button
                  key={saved.address}
                  onClick={() => {
                    const wallet = Wallet.fromSeed(saved.seed);
                    setReceiverWallet(wallet);
                    setStep(3);
                  }}
                  className="w-full p-4 bg-gray-800/50 rounded-lg border border-gray-700/50 text-left hover:bg-gray-700/50 transition-all"
                >
                  <div className="text-white font-medium">{saved.address}</div>
                  <div className="text-gray-400 text-sm">Network: {saved.network}</div>
                </button>
            ))}
            <button
              onClick={async () => {
                const newWallet = await generateWallet();
                setReceiverWallet(newWallet);
                setStep(3);
              }}
              disabled={loading}
              className="w-full bg-green-600 text-white py-3 px-4 rounded-lg hover:bg-green-700 disabled:opacity-50"
            >
              {loading ? 'Generating...' : 'Generate New Wallet'}
            </button>
          </div>
        </div>

        {/* Step 3: Configure Token */}
        <div className={"space-y-4" + (step !== 3 ? " hidden" : "")}>
          <h3 className="text-lg font-semibold text-white">Step 3: Configure Token</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Currency Code</label>
              <input
                type="text"
                value={tokenConfig.currency}
                onChange={(e) => setTokenConfig({ ...tokenConfig, currency: e.target.value.toUpperCase() })}
                className="w-full bg-gray-800/50 border border-gray-700/50 rounded-lg px-4 py-2 text-white"
                placeholder="Enter currency code (e.g., FOO)"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Amount to Issue</label>
              <input
                type="text"
                value={tokenConfig.value}
                onChange={(e) => setTokenConfig({ ...tokenConfig, value: e.target.value })}
                className="w-full bg-gray-800/50 border border-gray-700/50 rounded-lg px-4 py-2 text-white"
                placeholder="Enter amount to issue"
              />
            </div>
            <button
              onClick={() => setStep(4)}
              disabled={!tokenConfig.currency || !tokenConfig.value}
              className="w-full bg-green-600 text-white py-3 px-4 rounded-lg hover:bg-green-700 disabled:opacity-50"
            >
              Continue
            </button>
          </div>
        </div>

        {/* Step 4: Setup Trustline */}
        <div className={"space-y-4" + (step !== 4 ? " hidden" : "")}>
          <h3 className="text-lg font-semibold text-white">Step 4: Setup Trustline</h3>
          <p className="text-gray-400">
            Set up a trustline from the receiver wallet to the issuer wallet for the token:
          </p>
          <div className="space-y-2">
            <div className="text-gray-300">Currency: {tokenConfig.currency}</div>
            <div className="text-gray-300">Amount: {tokenConfig.value}</div>
            <div className="text-gray-300">Issuer: {issuerWallet?.address}</div>
          </div>
          <button
            onClick={setupTrustline}
            disabled={loading}
            className="w-full bg-green-600 text-white py-3 px-4 rounded-lg hover:bg-green-700 disabled:opacity-50"
          >
            {loading ? 'Setting up...' : 'Setup Trustline'}
          </button>
        </div>

        {/* Step 5: Issue Token */}
        <div className={"space-y-4" + (step !== 5 ? " hidden" : "")}>
          <h3 className="text-lg font-semibold text-white">Step 5: Issue Token</h3>
          <p className="text-gray-400">
            Issue the token from the issuer wallet to the receiver wallet:
          </p>
          <div className="space-y-2">
            <div className="text-gray-300">Currency: {tokenConfig.currency}</div>
            <div className="text-gray-300">Amount: {tokenConfig.value}</div>
            <div className="text-gray-300">From: {issuerWallet?.address}</div>
            <div className="text-gray-300">To: {receiverWallet?.address}</div>
          </div>
          <button
            onClick={issueToken}
            disabled={loading}
            className="w-full bg-green-600 text-white py-3 px-4 rounded-lg hover:bg-green-700 disabled:opacity-50"
          >
            {loading ? 'Issuing...' : 'Issue Token'}
          </button>
        </div>

        {/* Step 6: Complete */}
        <div className={"space-y-4" + (step !== 6 ? " hidden" : "")}>
          <h3 className="text-lg font-semibold text-white">Token Issuance Complete!</h3>
          <div className="p-4 bg-gray-800/50 rounded-lg border border-gray-700/50">
            <div className="space-y-2">
              <div className="text-gray-300">Currency: {tokenConfig.currency}</div>
              <div className="text-gray-300">Amount: {tokenConfig.value}</div>
              <div className="text-gray-300">Issuer: {issuerWallet?.address}</div>
              <div className="text-gray-300">Receiver: {receiverWallet?.address}</div>
            </div>
          </div>
          <button
            onClick={() => {
              setStep(1);
              setIssuerWallet(null);
              setReceiverWallet(null);
              setTokenConfig({
                currency: '',
                value: '',
                flags: {
                  rippling: false,
                  requireAuth: true,
                  freezeEnabled: true,
                  transferFeeEnabled: false
                },
                transferFee: 0
              });
            }}
            className="w-full bg-green-600 text-white py-3 px-4 rounded-lg hover:bg-green-700"
          >
            Start New Token Issuance
          </button>
        </div>
      </div>
    </div>
  );
}