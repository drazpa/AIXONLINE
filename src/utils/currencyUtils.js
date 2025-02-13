// Currency utilities for XRPL tokens

// Known currency codes mapping with extensive token information
const KNOWN_CURRENCIES = {
  // MINT Token
  '4D494E5400000000000000000000000000000000': {
    name: 'MINT',
    provider: 'MagicMint',
    twitter: 'MagicMintXRPL',
    domain: 'magicmint.co',
    description: 'MagicMint Token',
    issuer: 'rwCsCz93A1svS6Yv8hFqUeKLdTLhBpvqGD',
    supply: '499987082.62860745'
  },
  // MAGIC Token
  '4D41474943000000000000000000000000000000': {
    name: 'MAGIC',
    provider: 'Magic Protocol',
    description: 'Magic Protocol Token',
    issuer: 'rwCsCz93A1svS6Yv8hFqUeKLdTLhBpvqGD',
    supply: '49998343.235757105'
  },
  // MAGICIAN Token
  '4D4147494349414E000000000000000000000000': {
    name: 'MAGICIAN',
    provider: 'MAGICIAN Protocol',
    description: 'MAGICIAN Token',
    issuer: 'rPmSrav91WZYRaPYjsDndvBfTWNrmSqqXv',
    supply: '93741121.81641501'
  },
  // WIZARD Token
  '57495A4152440000000000000000000000000000': {
    name: 'WIZARD',
    provider: 'WIZARD Protocol',
    description: 'WIZARD Token',
    issuer: 'rMJszVPMxcUP9j3oU6M88jcyYajBmHJTB3',
    supply: '44927249.41177718'
  },
  // SHAMAN Token
  '5348414D414E0000000000000000000000000000': {
    name: 'SHAMAN',
    provider: 'SHAMAN Protocol',
    description: 'SHAMAN Token',
    issuer: 'rLaG4CMBnechoGkhhc6RApvytdeHCv67av',
    supply: '21511862.153694924'
  },
  // USDM Token
  '5553444D00000000000000000000000000000000': {
    name: 'USDM',
    provider: 'USDM Protocol',
    description: 'USDM Token',
    issuer: 'rpa92tGWP4bEAC8NPDMQxTydwn8Nshvdtd',
    supply: '99999861.58884008'
  },
  // RLUSD Token
  '524C555344000000000000000000000000000000': {
    name: 'RLUSD',
    provider: 'Ripple Labs',
    description: 'Ripple Labs USD Token',
    issuer: 'rMxCKbEDwqr76QuheSUMdEGf4B9xJ8m5De'
  },
  // XRP Token
  '5852500000000000000000000000000000000000': {
    name: 'XRP',
    provider: 'Ripple',
    description: 'XRP Token'
  }
};

// Map of known issuers to their details
const KNOWN_ISSUERS = {
  'rwCsCz93A1svS6Yv8hFqUeKLdTLhBpvqGD': {
    name: 'MagicMint',
    domain: 'magicmint.co',
    defaultCurrency: 'MINT'
  },
  'rPmSrav91WZYRaPYjsDndvBfTWNrmSqqXv': {
    name: 'MAGICIAN Protocol',
    defaultCurrency: 'MAGICIAN'
  },
  'rMJszVPMxcUP9j3oU6M88jcyYajBmHJTB3': {
    name: 'WIZARD Protocol',
    defaultCurrency: 'WIZARD'
  },
  'rLaG4CMBnechoGkhhc6RApvytdeHCv67av': {
    name: 'SHAMAN Protocol',
    defaultCurrency: 'SHAMAN'
  },
  'rpa92tGWP4bEAC8NPDMQxTydwn8Nshvdtd': {
    name: 'USDM Protocol',
    defaultCurrency: 'USDM'
  },
  'rMxCKbEDwqr76QuheSUMdEGf4B9xJ8m5De': {
    name: 'Ripple Labs',
    defaultCurrency: 'RLUSD'
  }
};

export function getCurrencyInfo(hex, issuer = '') {
  // If hex is not a string or empty, return basic info
  if (typeof hex !== 'string' || !hex) {
    return {
      name: 'Custom Token',
      currencyHex: hex || '',
      description: 'Custom Token',
      provider: 'Custom Protocol'
    };
  }

  // First check if it's a known currency
  if (KNOWN_CURRENCIES[hex]) {
    return {
      ...KNOWN_CURRENCIES[hex],
      currencyHex: hex
    };
  }

  // If we have a known issuer, use that information
  const isKnownIssuer = KNOWN_ISSUERS[issuer];
  if (isKnownIssuer) {
    return {
      name: isKnownIssuer.defaultCurrency,
      currencyHex: hex,
      provider: isKnownIssuer.name,
      domain: isKnownIssuer.domain,
      description: `${isKnownIssuer.name} Token`
    };
  }

  // Default case for custom tokens
  return {
    name: 'Custom Token',
    currencyHex: hex,
    provider: 'Custom Protocol',
    description: 'Custom Token'
  };
}

export function formatCurrencyDisplay(currencyHex, issuer = '') {
  const info = getCurrencyInfo(currencyHex, issuer);
  return info.name;
}

export function getTokenSymbol(currencyHex, issuer = '') {
  const info = getCurrencyInfo(currencyHex, issuer);
  return info.name;
}

export function getTokenName(currencyHex, issuer = '') {
  const info = getCurrencyInfo(currencyHex, issuer);
  return info.description;
}

export function getTokenProvider(currencyHex, issuer = '') {
  const info = getCurrencyInfo(currencyHex, issuer);
  return info.provider;
}

export function formatBalance(balance, decimals = 6) {
  if (!balance) return '0.00';
  return parseFloat(balance).toFixed(decimals);
}