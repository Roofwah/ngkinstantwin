import { useMemo, useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import PukModelViewer from '../puk3d/PukModelViewer';
import {
  isPresentationCode,
  presentationCampaignsForKeys,
  resolvePreviewCampaign,
  ZITCHA_PRESENTATION_KEYS,
} from '../config/previewCampaign';
import PresentationUnavailable from './PresentationUnavailable';
import ValuePropositionCycle from '../components/ValuePropositionCycle';
import '../styles/presentation.css';
import '../puk3d/pukModelViewer.css';

/**
 * Isolated 3D PUK sales presentation with Explore typography.
 * - /demo/:code → single campaign from opaque hash
 * - allowedCampaignKeys → partner switcher (Zitcha Loves + Taco Bell)
 */
export default function PresentationPlayer({
  allowedCampaignKeys = null,
} = {}) {
  const { code } = useParams();
  const switcherCampaigns = useMemo(
    () => (allowedCampaignKeys?.length
      ? presentationCampaignsForKeys(allowedCampaignKeys)
      : []),
    [allowedCampaignKeys],
  );
  const isSwitcher = switcherCampaigns.length > 0;
  const hashedCampaign = !isSwitcher && isPresentationCode(code)
    ? resolvePreviewCampaign(code)
    : null;

  const [campaignKey, setCampaignKey] = useState(
    () => switcherCampaigns[0]?.id || hashedCampaign?.id || null,
  );
  const [exploreActive, setExploreActive] = useState(false);

  const campaign = useMemo(() => {
    if (isSwitcher) {
      return switcherCampaigns.find((c) => c.id === campaignKey) || switcherCampaigns[0] || null;
    }
    return hashedCampaign;
  }, [isSwitcher, switcherCampaigns, campaignKey, hashedCampaign]);

  useEffect(() => {
    if (!isSwitcher || !switcherCampaigns.length) return;
    if (!switcherCampaigns.some((c) => c.id === campaignKey)) {
      setCampaignKey(switcherCampaigns[0].id);
    }
  }, [isSwitcher, switcherCampaigns, campaignKey]);

  useEffect(() => {
    const prev = document.title;
    document.title = 'PUK — Purchase-Linked Instant Win Promotions';
    let robots = document.querySelector('meta[name="robots"]');
    const created = !robots;
    if (!robots) {
      robots = document.createElement('meta');
      robots.setAttribute('name', 'robots');
      document.head.appendChild(robots);
    }
    const prevRobots = robots.getAttribute('content');
    robots.setAttribute('content', 'noindex, nofollow');
    return () => {
      document.title = prev;
      if (created && robots.parentNode) robots.parentNode.removeChild(robots);
      else if (prevRobots != null) robots.setAttribute('content', prevRobots);
    };
  }, []);

  useEffect(() => {
    if (!exploreActive) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setExploreActive(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [exploreActive]);

  const startExplore = useCallback(() => setExploreActive(true), []);
  const stopExplore = useCallback(() => setExploreActive(false), []);

  const selectCampaign = useCallback((next) => {
    if (!next?.id) return;
    setCampaignKey(next.id);
    setExploreActive(false);
  }, []);

  const screenMedia = useMemo(() => {
    if (!campaign) return { type: 'color', color: 0x050505, key: 'empty' };
    if (campaign.idleVideo) {
      return { type: 'video', src: campaign.idleVideo, key: campaign.idleVideo };
    }
    if (campaign.idleFallback) {
      return { type: 'image', src: campaign.idleFallback, key: campaign.idleFallback };
    }
    return { type: 'color', color: 0x050505, key: 'empty' };
  }, [campaign]);

  if (!isSwitcher && !hashedCampaign) {
    return <PresentationUnavailable />;
  }

  if (!campaign) {
    return <PresentationUnavailable />;
  }

  return (
    <div className={`sp-root${exploreActive ? ' is-explore' : ''}`}>
      <div className="sp-shell">
        <div className="sp-hero">
          <header className="sp-header">
            <img
              className="sp-header__logo"
              src="/puk/puk-logo.svg"
              alt="PUK"
            />
            {isSwitcher ? (
              <div className="sp-header__switcher" role="tablist" aria-label="Demo campaign">
                {switcherCampaigns.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={item.id === campaign.id}
                    className={`sp-header__chip${item.id === campaign.id ? ' is-active' : ''}`}
                    onClick={() => selectCampaign(item)}
                  >
                    {item.exampleLabel}
                  </button>
                ))}
              </div>
            ) : (
              <p className="sp-header__example">
                Demo: <span>{campaign.exampleLabel}</span>
              </p>
            )}
          </header>

          <div className="sp-stage" role="main">
            <div className="sp-stage__inner">
              <PukModelViewer
                active
                screenMedia={screenMedia}
              />
            </div>
          </div>

          {!exploreActive && (
            <div className="sp-explore-wrap">
              <button type="button" className="sp-explore-btn" onClick={startExplore}>
                Explore PUK +
              </button>
            </div>
          )}

          {!exploreActive && (
            <footer className="sp-footer">
              © {new Date().getFullYear()} Flow MKTG Pty Ltd / Flow MKTG LLC
            </footer>
          )}
        </div>

        <ValuePropositionCycle
          active={exploreActive}
          onClose={stopExplore}
        />
      </div>
    </div>
  );
}

export function ZitchaPresentationPlayer() {
  return <PresentationPlayer allowedCampaignKeys={ZITCHA_PRESENTATION_KEYS} />;
}
