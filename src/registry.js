// REGISTER — every external fact is one record with a state: stated | absent | unconfirmed.
// Nothing outside this file hardcodes a chain value, address, link or endpoint.

export const REGISTER = {
  brand: { name: 'Evotion', domain: 'evotionagent.xyz' },

  chain: {
    state: 'stated',
    name: 'Elysium',
    chainId: 99901,
    chainIdHex: '0x1863d',
    currency: 'HYPE',
    rpc: 'https://rpc.elysium.kinetiq.xyz',
    explorer: 'https://explorer.elysium.kinetiq.xyz',
  },

  // Contract address: absent until the team states it. Flip state + value here only.
  contract: { state: 'absent', value: null },

  // Store the URL, derive the handle (see gate.js handleFrom). No href when not stated.
  social: {
    x: { state: 'absent', url: null },
    github: { state: 'absent', url: null },
  },

  // Market feed follows this record only. Contract state never touches it.
  marketSource: {
    state: 'stated',
    url: 'https://api.geckoterminal.com/api/v2/networks/elysium/trending_pools?include=base_token',
    pollMs: 60000,
    rows: 9, // row #1 is the own token, rows 2-10 are trending (9)
  },

  // Used only when the contract record is stated.
  ownPairSource: {
    state: 'stated',
    template: 'https://api.dexscreener.com/token-pairs/v1/elysium/{CA}',
  },
};
