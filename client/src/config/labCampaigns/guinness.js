/** Lab config — Guinness Instant Win (AU) */

import {
  DEFAULT_CUSTOMER_MESSAGES,
  DEFAULT_QUALIFYING_RULES,
  PHONE_ENTRY_JOURNEY_STAGES,
  PHONE_ENTRY_TURNSTYLE_COMPONENTS,
} from './defaults';

export default {
  configId: 'guinness',
  campaignId: 'guinness-2026',
  campaignName: 'Guinness Instant Win',
  brand: 'Guinness',
  retailer: 'Shamrock Arms',
  region: 'AU',
  deviceCode: 'PR-PUK2-001',
  phoneEntryPath: '/enter/guinness',
  accessPointType: 'puk',
  accessPointId: 'PUK-GUINNESS-LAB',
  accessPoint: {
    qrId: 'PUK-GUINNESS-LAB',
    storeId: 'shamrock-arms',
    location: 'Australia',
  },
  qualifyingPurchase: 'Buy a participating Guinness pint',
  eligibleBrands: ['Guinness'],
  minSpendHint: 'Ask staff for a QR and scan to play',
  qualifyingPurchaseRules: {
    ...DEFAULT_QUALIFYING_RULES,
    defaultAllowDuplicateReceipts: true,
    showDuplicateReceipts: true,
  },
  embedCustomerPhone: true,
  branding: {
    accentColor: '#cba135',
    accentAlt: '#111111',
    logoUrl: '/campaigns/guinness/bg.jpg',
    heroImageUrl: '/campaigns/guinness/bg.jpg',
  },
  customerMessages: {
    ...DEFAULT_CUSTOMER_MESSAGES,
    welcome: 'Scan to enter Guinness Instant Win',
    receipt: 'Enter your details and verify your mobile',
    outcomeWin: 'Congratulations — you won!',
    outcomeNoWin: 'Thanks for playing',
  },
  prizePresentation: {
    tier1: 'Guinness Bag',
    tier2: 'Guinness Umbrella',
    tier3: 'Guinness Beanie / Cap / Scarf',
    noWin: 'Thanks for playing',
  },
  journeyStages: PHONE_ENTRY_JOURNEY_STAGES,
  turnstyleComponents: PHONE_ENTRY_TURNSTYLE_COMPONENTS,
};
