/** Lab config — Coopers Instant Win (AU) */

import {
  DEFAULT_CUSTOMER_MESSAGES,
  DEFAULT_QUALIFYING_RULES,
  PHONE_ENTRY_JOURNEY_STAGES,
  PHONE_ENTRY_TURNSTYLE_COMPONENTS,
} from './defaults';

export default {
  configId: 'coopers',
  campaignId: 'coopers-2026',
  campaignName: 'Coopers Instant Win',
  brand: 'Coopers',
  retailer: 'Coopers Alehouse',
  region: 'AU',
  deviceCode: 'PR-PUK2-001',
  phoneEntryPath: '/enter/coopers',
  accessPointType: 'puk',
  accessPointId: 'PUK-COOPERS-LAB',
  accessPoint: {
    qrId: 'PUK-COOPERS-LAB',
    storeId: 'coopers-alehouse',
    location: 'Australia',
  },
  qualifyingPurchase: 'Buy a participating Coopers beer',
  eligibleBrands: ['Coopers'],
  minSpendHint: 'Ask staff for a QR and scan to play',
  qualifyingPurchaseRules: {
    ...DEFAULT_QUALIFYING_RULES,
    defaultAllowDuplicateReceipts: true,
    showDuplicateReceipts: true,
  },
  embedCustomerPhone: true,
  branding: {
    accentColor: '#0EB251',
    accentAlt: '#111111',
    logoUrl: '/campaigns/coopers/bg.jpg',
    heroImageUrl: '/campaigns/coopers/bg.jpg',
  },
  customerMessages: {
    ...DEFAULT_CUSTOMER_MESSAGES,
    welcome: 'Scan to enter Coopers Instant Win',
    receipt: 'Enter your details and verify your mobile',
    outcomeWin: 'Congratulations — you won!',
    outcomeNoWin: 'Thanks for playing',
  },
  prizePresentation: {
    tier1: 'Green Jersey',
    tier2: 'Ochre Jersey',
    tier3: 'Cycle Cap / Cycle Socks',
    noWin: 'Thanks for playing',
  },
  journeyStages: PHONE_ENTRY_JOURNEY_STAGES,
  turnstyleComponents: PHONE_ENTRY_TURNSTYLE_COMPONENTS,
};
