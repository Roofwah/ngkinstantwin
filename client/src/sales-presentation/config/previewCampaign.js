/**
 * Sales / partner presentation artwork only.
 * Does not read or write demo_settings / device campaign APIs.
 */

export const PREVIEW_CAMPAIGNS = {
  guinness: {
    id: 'guinness-2026',
    name: 'Guinness Instant Win',
    exampleLabel: 'Guinness',
    idleVideo: '/campaigns/guinness/guinness.mp4',
    idleFallback: '/campaigns/guinness/bg.jpg',
    qrBg: '/campaigns/guinness/bg.jpg',
    qrFgColor: '#ffffff',
    qrPadBg: 'transparent',
    enterPath: '/enter/guinness',
  },
  coopers: {
    id: 'coopers-2026',
    name: 'Coopers Instant Win',
    exampleLabel: 'Coopers',
    idleVideo: '/campaigns/coopers/coopers.mp4',
    idleFallback: '/campaigns/coopers/bg.jpg',
    qrBg: '/campaigns/coopers/bg.jpg',
    qrPadBg: '#ffffff',
    enterPath: '/enter/coopers',
  },
  loves: {
    id: 'loves-2026',
    name: 'Loves Instant Win',
    exampleLabel: 'Loves',
    idleVideo: '/campaigns/loves/loves.mp4',
    idleFallback: '/campaigns/loves/bg.jpg',
    qrBg: '/campaigns/loves/bg.jpg',
    qrFgColor: '#ffffff',
    qrPadBg: 'transparent',
    enterPath: '/enter/loves',
  },
  'taco-bell': {
    id: 'taco-bell-2026',
    name: 'Taco Bell Instant Win',
    exampleLabel: 'Taco Bell',
    idleVideo: '/campaigns/taco-bell/tbell.mp4',
    idleFallback: '/campaigns/taco-bell/bg.jpg',
    qrBg: '/campaigns/taco-bell/bg.jpg',
    qrPadBg: '#ffffff',
    enterPath: '/enter/taco-bell',
  },
};

/** Opaque share tokens → campaign key. */
export const PRESENTATION_SHARE_HASHES = {
  d90d312df3e8d421fabde78ae73934a7: 'guinness',
  c35d7f2537bef0a61886e373b0c7351f: 'coopers',
  '93d2a2afff61e2dd95454cd6ba4c54ea': 'loves',
  '2385795cf01c567aac22c12a58e7cef1': 'taco-bell',
};

/** @deprecated Prefer resolvePreviewCampaign / PREVIEW_CAMPAIGNS.guinness */
export const PREVIEW_CAMPAIGN = PREVIEW_CAMPAIGNS.guinness;

/** @deprecated Prefer PRESENTATION_SHARE_HASHES */
export const PRESENTATION_SHARE_HASH = 'd90d312df3e8d421fabde78ae73934a7';

/** Campaigns shown on the Zitcha partner presentation (Explore PUK). */
export const ZITCHA_PRESENTATION_KEYS = ['loves', 'taco-bell'];

export function resolvePreviewCampaign(codeOrKey) {
  const raw = String(codeOrKey || '').toLowerCase();
  if (PREVIEW_CAMPAIGNS[raw]) return PREVIEW_CAMPAIGNS[raw];
  const key = PRESENTATION_SHARE_HASHES[raw];
  if (key && PREVIEW_CAMPAIGNS[key]) return PREVIEW_CAMPAIGNS[key];
  return null;
}

export function isPresentationCode(code) {
  return Boolean(resolvePreviewCampaign(code));
}

export function presentationCampaignsForKeys(keys) {
  return (keys || [])
    .map((key) => PREVIEW_CAMPAIGNS[key])
    .filter(Boolean);
}
