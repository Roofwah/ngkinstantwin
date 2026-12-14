export const COOPERS_CAMPAIGN_ID = 'coopers-2026';

export const COOPERS_ENTER_PATH = '/enter/coopers';

export const COOPERS_VERIFICATION_METHOD = 'coopers_instant_win';

export const COOPERS_GOLD = '#0EB251';

export const COOPERS_FORM_ART = '/campaigns/coopers/bg.jpg';

export const COOPERS_LANDING_ART = '/campaigns/coopers/bg.jpg';

export const COOPERS_DEFAULT_STORE = 'Coopers Alehouse';

export const COOPERS_DEFAULT_BRAND = 'Coopers';

export function coopersLandingArt(campaign) {
  return campaign?.config?.landingHeroUrl
    || campaign?.config?.formArtUrl
    || campaign?.config?.heroImageUrl
    || COOPERS_LANDING_ART;
}

export function coopersStoreName(campaign) {
  return campaign?.config?.defaultStoreName || COOPERS_DEFAULT_STORE;
}

export function isCoopersWin(result) {
  return Boolean(result) && result !== 'NOT_WINNER';
}

export const COOPERS_PRIZE_IMAGES = {
  'Green Jersey': '/campaigns/coopers/green.png',
  'Ochre Jersey': '/campaigns/coopers/ochre.png',
  'Cycle Socks': '/campaigns/coopers/socks.png',
  'Cycle Cap': '/campaigns/coopers/cap.png',
};

export function coopersPrizeImage(prizeName) {
  if (!prizeName) return null;
  if (COOPERS_PRIZE_IMAGES[prizeName]) return COOPERS_PRIZE_IMAGES[prizeName];
  const key = String(prizeName).toLowerCase();
  if (key.includes('green')) return COOPERS_PRIZE_IMAGES['Green Jersey'];
  if (key.includes('ochre')) return COOPERS_PRIZE_IMAGES['Ochre Jersey'];
  if (key.includes('sock')) return COOPERS_PRIZE_IMAGES['Cycle Socks'];
  if (key.includes('cap')) return COOPERS_PRIZE_IMAGES['Cycle Cap'];
  return null;
}
