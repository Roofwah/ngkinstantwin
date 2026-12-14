const COOPERS_CAMPAIGN_ID = 'coopers-2026';
const COOPERS_VERIFICATION_METHOD = 'coopers_instant_win';
const COOPERS_DEFAULT_BRAND = 'Coopers';
const COOPERS_DEFAULT_STORE = 'Coopers Alehouse';
const COOPERS_DEFAULT_STORE_CODE = 'coopers-alehouse';

/** Demo prizes — merch pool (Niterra / Hoka shape), not cashback. */
const COOPERS_DEFAULT_PRIZES = [
  { name: 'Green Jersey', value: 80, qty: 40, image: '/campaigns/coopers/green.png' },
  { name: 'Ochre Jersey', value: 80, qty: 40, image: '/campaigns/coopers/ochre.png' },
  { name: 'Cycle Socks', value: 25, qty: 40, image: '/campaigns/coopers/socks.png' },
  { name: 'Cycle Cap', value: 35, qty: 40, image: '/campaigns/coopers/cap.png' },
];

function coopersDemoPrizes() {
  return COOPERS_DEFAULT_PRIZES.map((p) => ({ ...p }));
}

function isCoopersVerificationMethod(method) {
  return method === COOPERS_VERIFICATION_METHOD;
}

function coopersStoreName(campaign, deviceRow) {
  // Venue is campaign-owned (Coopers Alehouse) — do not inherit Cotswold/other device labels
  return campaign?.config?.defaultStoreName || COOPERS_DEFAULT_STORE || deviceRow?.storeName;
}

/**
 * Coopers Alehouse — name + mobile only.
 * No receipt digits or product picker; brand/receipt are filled server-side.
 */
function validateCoopersEntryPayload(body, campaign, deviceRow) {
  const errors = [];
  const today = new Date().toISOString().slice(0, 10);
  const storeCode = deviceRow?.storeCode || campaign?.config?.defaultStoreCode || COOPERS_DEFAULT_STORE_CODE;
  const brand = COOPERS_DEFAULT_BRAND;
  // Unique synthetic receipt so duplicate-invoice checks don't block pub plays
  const invoiceNumber = `COOP-${Date.now().toString(36).toUpperCase()}`;

  return {
    errors,
    invoiceNumber,
    purchaseDate: today,
    purchaseTime: null,
    storeCode,
    storeName: coopersStoreName(campaign, deviceRow),
    productDescription: brand,
    selectedBrand: brand,
    spendAmount: 0,
    receiptSource: 'not_required',
    verificationMethod: COOPERS_VERIFICATION_METHOD,
    receiptValidationStatus: 'not_required',
  };
}

module.exports = {
  COOPERS_CAMPAIGN_ID,
  COOPERS_VERIFICATION_METHOD,
  COOPERS_DEFAULT_PRIZES,
  COOPERS_DEFAULT_BRAND,
  COOPERS_DEFAULT_STORE,
  coopersDemoPrizes,
  isCoopersVerificationMethod,
  validateCoopersEntryPayload,
};
