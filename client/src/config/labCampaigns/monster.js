/** Lab config — Monster Instant Win (AU) */

import {
  DEFAULT_CUSTOMER_MESSAGES,
  DEFAULT_QUALIFYING_RULES,
  PHONE_ENTRY_JOURNEY_STAGES,
  PHONE_ENTRY_TURNSTYLE_COMPONENTS,
} from './defaults';

export default {
  configId: 'monster',
  campaignId: 'monster-2026',
  campaignName: 'Monster Instant Win',
  brand: 'Monster',
  retailer: 'Monster Energy',
  region: 'AU',
  deviceCode: 'PR-DEMO-001',
  phoneEntryPath: '/enter/monster',
  accessPointType: 'puk',
  accessPointId: 'PUK-MONSTER-LAB',
  accessPoint: {
    qrId: 'PUK-MONSTER-LAB',
    storeId: 'monster-australia',
    location: 'Australia',
  },
  qualifyingPurchase: 'Buy a participating Monster product',
  eligibleBrands: [
    'Monster Energy',
    'Monster Ultra',
    'Monster Zero Sugar',
    'Monster Juice',
    'Monster Rehab',
  ],
  minSpendHint: 'Participating Monster product',
  qualifyingPurchaseRules: {
    ...DEFAULT_QUALIFYING_RULES,
    defaultAllowDuplicateReceipts: true,
    showDuplicateReceipts: true,
  },
  embedCustomerPhone: true,
  branding: {
    accentColor: '#95D600',
    accentAlt: '#111111',
    logoUrl: '/campaigns/monster/bg.jpg',
    heroImageUrl: '/campaigns/monster/bg.jpg',
  },
  customerMessages: {
    ...DEFAULT_CUSTOMER_MESSAGES,
    welcome: 'Scan to enter Monster Instant Win — Australia',
    receipt: 'Select your product and verify your Australian mobile',
    outcomeWin: 'Congratulations — you won!',
    outcomeNoWin: 'Thanks for playing',
  },
  prizePresentation: {
    tier1: 'Free Monster Energy',
    tier2: 'Monster Merchandise',
    tier3: 'Free Monster Energy',
    noWin: 'Thanks for playing',
  },
  journeyStages: PHONE_ENTRY_JOURNEY_STAGES,
  turnstyleComponents: PHONE_ENTRY_TURNSTYLE_COMPONENTS,
};
