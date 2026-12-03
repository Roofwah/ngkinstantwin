const MONSTER_CAMPAIGN_ID = 'monster-2026';
const MONSTER_VERIFICATION_METHOD = 'monster_instant_win';

const MONSTER_DEFAULT_PRIZES = [
  { name: 'Free Monster Energy', value: 5, qty: 200 },
  { name: 'Monster Merchandise', value: 25, qty: 80 },
];

function monsterDemoPrizes() {
  return MONSTER_DEFAULT_PRIZES.map((p) => ({ ...p }));
}

function isMonsterVerificationMethod(method) {
  return method === MONSTER_VERIFICATION_METHOD;
}

function monsterStoreName(campaign, deviceRow) {
  return campaign?.config?.defaultStoreName || deviceRow?.storeName || 'Monster Energy Australia';
}

function normaliseReceiptTail(raw) {
  return String(raw || '').trim();
}

function validateMonsterEntryPayload(body, campaign, deviceRow, allowedItems) {
  const errors = [];
  const invoiceNumber = normaliseReceiptTail(body.invoiceNumber || body.contractNumber);

  if (!/^\d{4}$/.test(invoiceNumber)) {
    errors.push('Enter the last 4 digits of your receipt');
  }

  if (!body.selectedBrand) {
    errors.push('Select the product you purchased');
  } else if (allowedItems?.length && !allowedItems.includes(body.selectedBrand)) {
    errors.push('Invalid product for this campaign');
  }

  const today = new Date().toISOString().slice(0, 10);
  const storeCode = deviceRow?.storeCode || campaign?.config?.defaultStoreCode || 'monster-australia';

  return {
    errors,
    invoiceNumber,
    purchaseDate: today,
    purchaseTime: null,
    storeCode,
    storeName: monsterStoreName(campaign, deviceRow),
    productDescription: body.selectedBrand || null,
    selectedBrand: body.selectedBrand,
    spendAmount: 0,
    receiptSource: 'manual',
    verificationMethod: MONSTER_VERIFICATION_METHOD,
    receiptValidationStatus: 'not_required',
  };
}

module.exports = {
  MONSTER_CAMPAIGN_ID,
  MONSTER_VERIFICATION_METHOD,
  monsterDemoPrizes,
  isMonsterVerificationMethod,
  validateMonsterEntryPayload,
};
