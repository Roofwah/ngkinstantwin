import niterraRepco from './niterra-repco';
import fordDisplayLab from './ford-display-lab';
import hankook from './hankook';
import tacoBell from './taco-bell';
import monster from './monster';
import guinness from './guinness';
import coopers from './coopers';
import polaris from './polaris';

/** Registry of lab presenter configs — add one file per promotional program. */
const LAB_CAMPAIGNS = {
  'niterra-repco': niterraRepco,
  'ford-display-lab': fordDisplayLab,
  hankook,
  'taco-bell': tacoBell,
  monster,
  guinness,
  coopers,
  polaris,
};

const DEFAULT_CONFIG_ID = 'niterra-repco';

export function getLabCampaign(configId) {
  if (!configId) return null;
  return LAB_CAMPAIGNS[configId] || null;
}

export function listLabCampaigns() {
  return Object.values(LAB_CAMPAIGNS);
}

export function listLabCampaignIds() {
  return Object.keys(LAB_CAMPAIGNS);
}

export function getDefaultLabCampaign() {
  return LAB_CAMPAIGNS[DEFAULT_CONFIG_ID] || listLabCampaigns()[0] || null;
}

/** Resolve presenter config from session metadata (display / resume). */
export function resolveLabCampaign({ configId, campaignId } = {}) {
  if (configId && LAB_CAMPAIGNS[configId]) {
    return LAB_CAMPAIGNS[configId];
  }
  if (campaignId) {
    const match = listLabCampaigns().find((c) => c.campaignId === campaignId);
    if (match) return match;
  }
  return getDefaultLabCampaign();
}

export { niterraRepco, hankook, tacoBell, polaris };
