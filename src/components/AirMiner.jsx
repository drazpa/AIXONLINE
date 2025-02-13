import React, { useState, useEffect, useRef } from 'react';
import { Client } from 'xrpl';
import toast from 'react-hot-toast';

// Mining rate: 0.000001 tokens per MBPS per second
const MINING_RATE = 0.000001;

// Known tokens that can be mined
const MINABLE_TOKENS = [
  { symbol: 'MINT', name: 'MINT Token', issuer: 'rwCsCz93A1svS6Yv8hFqUeKLdTLhBpvqGD' },
  { symbol: 'MAGIC', name: 'MAGIC Token', issuer: 'rwCsCz93A1svS6Yv8hFqUeKLdTLhBpvqGD' },
  { symbol: 'MAGICIAN', name: 'MAGICIAN Token', issuer: 'rPmSrav91WZYRaPYjsDndvBfTWNrmSqqXv' }
];

export function AirMiner({ wallet, network }) {
  const [networkSpeed, setNetworkSpeed] = useState(0);
  const [isMining, setIsMining] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [selectedToken, setSelectedToken] = useState(MINABLE_TOKENS[0]);
  const [minedAmount, setMinedAmount] = useState(0);
  const [lastSpeedTest, setLastSpeedTest] = useState(null);
  const [loading, setLoading] = useState(false);
  const miningInterval = useRef(null);
  const startTime = useRef(null);

  // Function to measure network speed
  const measureNetworkSpeed = async () => {
    try {
      const startTime = performance.now();
      const response = await fetch('https://www.cloudflare.com/cdn-cgi/trace', {
        cache: 'no-store'
      });
      const data = await response.text();
      const endTime = performance.now();
      const duration = endTime - startTime;
      const size = new Blob([data]).size;
      const speedMbps = (size * 8) / (duration / 1000) / 1000000; // Convert to Mbps
      setNetworkSpeed(speedMbps);
      setLastSpeedTest(new Date());
    } catch (error) {
      console.error('Error measuring network speed:', error);
      toast.error('Error measuring network speed');
    }
  };

  // Start mining
  const startMining = () => {
    if (!wallet) {
      toast.error('Please connect your wallet first');
      return;
    }

    setIsMining(true);
    setIsPaused(false);
    startTime.current = Date.now();

    // Start periodic network speed measurements
    measureNetworkSpeed();
    const speedTestInterval = setInterval(measureNetworkSpeed, 10000); // Every 10 seconds

    // Start mining calculations
    miningInterval.current = setInterval(() => {
      if (!isPaused) {
        setMinedAmount(prev => prev + (networkSpeed * MINING_RATE));
      }
    }, 1000);

    return () => {
      clearInterval(speedTestInterval);
      clearInterval(miningInterval.current);
    };
  };

  // Pause mining
  const pauseMining = () => {
    setIsPaused(true);
  };

  // Resume mining
  const resumeMining = () => {
    setIsPaused(false);
  };

  // Stop mining
  const stopMining = () => {
    setIsMining(false);
    setIsPaused(false);
    if (miningInterval.current) {
      clearInterval(miningInterval.current);
    }
    startTime.current = null;
  };

  // Claim mined tokens
  const claimTokens = async () => {
    if (!wallet || minedAmount <= 0) return;

    try {
      setLoading(true);
      const client = new Client(
        network === 'mainnet' 
          ? "wss://xrplcluster.com" 
          : "wss://s.altnet.rippletest.net:51233"
      );
      await client.connect();

      // Create trustline if it doesn't exist
      const trustSet = {
        TransactionType: "TrustSet",
        Account: wallet.address,
        LimitAmount: {
          currency: selectedToken.symbol,
          issuer: selectedToken.issuer,
          value: minedAmount.toString()
        }
      };

      const preparedTrust = await client.autofill(trustSet);
      const signedTrust = wallet.sign(preparedTrust);
      await client.submitAndWait(signedTrust.tx_blob);

      // Issue tokens
      const payment = {
        TransactionType: "Payment",
        Account: selectedToken.issuer,
        Destination: wallet.address,
        Amount: {
          currency: selectedToken.symbol,
          issuer: selectedToken.issuer,
          value: minedAmount.toString()
        }
      };

      const prepared = await client.autofill(payment);
      const signed = wallet.sign(prepared);
      const result = await client.submitAndWait(signed.tx_blob);

      if (result.result.meta.TransactionResult === "tesSUCCESS") {
        toast.success(`Successfully claimed ${minedAmount.toFixed(6)} ${selectedToken.symbol}`);
        setMinedAmount(0);
        stopMining();
      }

      await client.disconnect();
    } catch (error) {
      toast.error('Error claiming tokens: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (miningInterval.current) {
        clearInterval(miningInterval.current);
      }
    };
  }, []);

  return (
    <div className="bg-gray-900/50 backdrop-blur-lg rounded-lg border border-gray-700/50 p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-white">Air Miner</h2>
        <div className="flex items-center gap-4">
          <select
            value={selectedToken.symbol}
            onChange={(e) => setSelectedToken(MINABLE_TOKENS.find(t => t.symbol === e.target.value))}
            className="bg-gray-800/50 border border-gray-700/50 rounded-lg px-3 py-2 text-white"
          >
            {MINABLE_TOKENS.map(token => (
              <option key={token.symbol} value={token.symbol}>
                {token.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Network Speed Display */}
      <div className="mb-6 p-4 bg-gray-800/50 rounded-lg border border-gray-700/50">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-medium text-white">Network Speed</h3>
            <p className="text-gray-400 text-sm">
              Last updated: {lastSpeedTest ? new Date(lastSpeedTest).toLocaleTimeString() : 'Never'}
            </p>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-green-400">
              {networkSpeed.toFixed(2)} <span className="text-sm">Mbps</span>
            </div>
            <div className="text-sm text-gray-400">
              Mining Rate: {(networkSpeed * MINING_RATE).toFixed(6)} tokens/sec
            </div>
          </div>
        </div>
      </div>

      {/* Mining Progress */}
      <div className="mb-6 p-4 bg-gray-800/50 rounded-lg border border-gray-700/50">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-medium text-white">Mining Progress</h3>
          {startTime.current && (
            <p className="text-sm text-gray-400">
              Mining time: {formatDuration(Date.now() - startTime.current)}
            </p>
          )}
        </div>
        <div className="text-center">
          <div className="text-3xl font-bold text-green-400 mb-2">
            {minedAmount.toFixed(6)}
          </div>
          <div className="text-sm text-gray-400">
            {selectedToken.symbol} Tokens Mined
          </div>
        </div>
      </div>

      {/* Control Buttons */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-4">
          {!isMining ? (
            <button
              onClick={startMining}
              disabled={loading}
              className="w-full bg-green-600 text-white py-3 px-4 rounded-lg hover:bg-green-700 disabled:opacity-50"
            >
              Start Mining
            </button>
          ) : (
            <>
              {isPaused ? (
                <button
                  onClick={resumeMining}
                  disabled={loading}
                  className="w-full bg-yellow-600 text-white py-3 px-4 rounded-lg hover:bg-yellow-700 disabled:opacity-50"
                >
                  Resume Mining
                </button>
              ) : (
                <button
                  onClick={pauseMining}
                  disabled={loading}
                  className="w-full bg-yellow-600 text-white py-3 px-4 rounded-lg hover:bg-yellow-700 disabled:opacity-50"
                >
                  Pause Mining
                </button>
              )}
              <button
                onClick={stopMining}
                disabled={loading}
                className="w-full bg-red-600 text-white py-3 px-4 rounded-lg hover:bg-red-700 disabled:opacity-50"
              >
                Stop Mining
              </button>
            </>
          )}
        </div>
        <button
          onClick={claimTokens}
          disabled={loading || minedAmount <= 0}
          className="w-full bg-gradient-to-r from-green-600 to-green-500 text-white py-3 px-4 rounded-lg hover:from-green-500 hover:to-green-400 disabled:opacity-50 shadow-lg shadow-green-500/20"
        >
          {loading ? 'Claiming...' : `Claim ${minedAmount.toFixed(6)} Tokens`}
        </button>
      </div>
    </div>
  );
}

function formatDuration(ms) {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  
  const pad = (n) => n.toString().padStart(2, '0');
  
  return `${pad(hours)}:${pad(minutes % 60)}:${pad(seconds % 60)}`;
}