import React, { useState } from 'react';

export function NFT({ wallet, network }) {
  const [showPopup, setShowPopup] = useState(true);

  if (!showPopup) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/75 backdrop-blur-sm"
        onClick={() => setShowPopup(false)}
      />
      
      {/* Modal */}
      <div className="relative bg-gray-900/90 rounded-lg border border-gray-700/50 p-8 max-w-md mx-4 text-center backdrop-blur-xl">
        {/* Close button */}
        <button
          onClick={() => setShowPopup(false)}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-300 transition-colors"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <div className="w-16 h-16 rounded-full bg-gradient-to-br from-yellow-500/20 to-yellow-600/20 flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-yellow-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        
        <h2 className="text-2xl font-bold text-white mb-2">Under Development</h2>
        <p className="text-gray-300 mb-6">
          The NFT functionality is currently under development and will be available soon. Stay tuned for updates!
        </p>
        
        <div className="text-sm text-gray-400 mb-6">
          Expected features:
          <ul className="mt-2 space-y-1">
            <li>• NFT Minting</li>
            <li>• NFT Trading</li>
            <li>• Collection Management</li>
            <li>• NFT Marketplace Integration</li>
          </ul>
        </div>

        <button
          onClick={() => setShowPopup(false)}
          className="bg-gradient-to-r from-green-600 to-green-500 text-white px-6 py-2 rounded-lg hover:from-green-500 hover:to-green-400 transition-all duration-300 shadow-lg shadow-green-500/20"
        >
          Go Back
        </button>
      </div>
    </div>
  );
}