import { useMemo, useEffect, useState, useCallback, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import { issueToken, pollTokenStatus } from '../../api';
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

const DEMO_DEVICE_CODE = 'PR-DEMO-001';
const QRBUILD_SRC = '/dev/puk/qrbuild.mp4';
const QRBUILD_MS = 1600;
const DISPLAY_MS = 60 * 1000;

const STATE = {
  IDLE: 'IDLE',
  GENERATING: 'GENERATING',
  READY: 'READY',
  SCANNED: 'SCANNED',
  REDEEMED: 'REDEEMED',
  ERROR: 'ERROR',
};

function formatTime(ms) {
  if (ms === null) return '--:--';
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Isolated 3D PUK sales presentation with Explore typography.
 * - /demo/:code → single campaign from opaque hash
 * - allowedCampaignKeys → partner switcher (Zitcha Loves + Taco Bell)
 * Screen tap issues a live demo QR (same token API as the device simulator).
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

  const [deviceState, setDeviceState] = useState(STATE.IDLE);
  const [tokenData, setTokenData] = useState(null);
  const [timeLeft, setTimeLeft] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [qrCanvasTick, setQrCanvasTick] = useState(0);

  const stateRef = useRef(deviceState);
  const pollRef = useRef(null);
  const timerRef = useRef(null);
  const qrCanvasRef = useRef(null);
  const lcdCompositeRef = useRef(null);
  const qrBgImageRef = useRef(null);
  const lastStageTapRef = useRef(0);
  const stagePointerRef = useRef(null);
  stateRef.current = deviceState;

  const campaign = useMemo(() => {
    if (isSwitcher) {
      return switcherCampaigns.find((c) => c.id === campaignKey) || switcherCampaigns[0] || null;
    }
    return hashedCampaign;
  }, [isSwitcher, switcherCampaigns, campaignKey, hashedCampaign]);

  const stopAll = useCallback(() => {
    clearInterval(pollRef.current);
    clearInterval(timerRef.current);
    pollRef.current = null;
    timerRef.current = null;
  }, []);

  useEffect(() => () => stopAll(), [stopAll]);

  const resetQr = useCallback(() => {
    if (stateRef.current === STATE.GENERATING) return;
    stopAll();
    setDeviceState(STATE.IDLE);
    setTokenData(null);
    setTimeLeft(null);
    setErrorMsg('');
  }, [stopAll]);

  useEffect(() => {
    if (!isSwitcher || !switcherCampaigns.length) return;
    if (!switcherCampaigns.some((c) => c.id === campaignKey)) {
      setCampaignKey(switcherCampaigns[0].id);
    }
  }, [isSwitcher, switcherCampaigns, campaignKey]);

  // Campaign change (switcher) → drop any active QR
  useEffect(() => {
    stopAll();
    setDeviceState(STATE.IDLE);
    setTokenData(null);
    setTimeLeft(null);
    setErrorMsg('');
  }, [campaign?.id, stopAll]);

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

  function getLcdComposite() {
    if (!lcdCompositeRef.current) {
      const c = document.createElement('canvas');
      c.width = 320;
      c.height = 480;
      lcdCompositeRef.current = c;
    }
    return lcdCompositeRef.current;
  }

  const handleGenerate = useCallback(async () => {
    if (!campaign?.id || stateRef.current === STATE.GENERATING) return;
    stopAll();
    setTokenData(null);
    setTimeLeft(null);
    setErrorMsg('');
    setDeviceState(STATE.GENERATING);
    const generateStarted = Date.now();

    try {
      const data = await issueToken(DEMO_DEVICE_CODE, campaign.id);
      const holdMs = Math.max(0, QRBUILD_MS - (Date.now() - generateStarted));
      if (holdMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, holdMs));
      }
      if (stateRef.current !== STATE.GENERATING) return;
      setTokenData(data);
      setDeviceState(STATE.READY);

      const displayEnd = Date.now() + DISPLAY_MS;
      setTimeLeft(DISPLAY_MS);
      timerRef.current = setInterval(() => {
        const rem = Math.max(0, displayEnd - Date.now());
        setTimeLeft(rem);
        if (rem === 0) {
          clearInterval(timerRef.current);
          if (stateRef.current === STATE.READY || stateRef.current === STATE.SCANNED) {
            stopAll();
            setDeviceState(STATE.IDLE);
            setTokenData(null);
            setTimeLeft(null);
          }
        }
      }, 1000);

      pollRef.current = setInterval(async () => {
        const s = stateRef.current;
        if (s !== STATE.READY && s !== STATE.SCANNED) {
          clearInterval(pollRef.current);
          return;
        }
        try {
          const { status } = await pollTokenStatus(data.token);
          if (status === 'scanned' && stateRef.current === STATE.READY) {
            setDeviceState(STATE.SCANNED);
          } else if (status === 'redeemed') {
            setDeviceState(STATE.REDEEMED);
            stopAll();
          } else if (status === 'expired') {
            stopAll();
            setDeviceState(STATE.IDLE);
            setTokenData(null);
            setTimeLeft(null);
          }
        } catch { /* retry */ }
      }, 3000);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to generate token');
      setDeviceState(STATE.ERROR);
    }
  }, [campaign?.id, stopAll]);

  const toggleQrFromTap = useCallback(() => {
    if (stateRef.current === STATE.IDLE) {
      handleGenerate();
      return;
    }
    if (stateRef.current === STATE.READY || stateRef.current === STATE.SCANNED
      || stateRef.current === STATE.REDEEMED || stateRef.current === STATE.ERROR) {
      resetQr();
    }
  }, [handleGenerate, resetQr]);

  /** Double-tap the stage (firmware-style) — works even when orbit has turned the LCD away. */
  const handleStagePointerDown = useCallback((e) => {
    if (exploreActive) return;
    stagePointerRef.current = {
      x: e.clientX,
      y: e.clientY,
      t: Date.now(),
    };
  }, [exploreActive]);

  const handleStagePointerUp = useCallback((e) => {
    if (exploreActive) return;
    if (e.target?.closest?.('button, a')) return;
    const start = stagePointerRef.current;
    stagePointerRef.current = null;
    if (!start) return;
    const dx = Math.abs(e.clientX - start.x);
    const dy = Math.abs(e.clientY - start.y);
    const dt = Date.now() - start.t;
    if (dx > 12 || dy > 12 || dt > 400) return;

    const now = Date.now();
    if (now - lastStageTapRef.current < 380) {
      lastStageTapRef.current = 0;
      toggleQrFromTap();
      return;
    }
    lastStageTapRef.current = now;
  }, [exploreActive, toggleQrFromTap]);

  const tokenUrl = tokenData
    ? (tokenData.url || `${window.location.origin}/t/${tokenData.token}`)
    : '';

  useEffect(() => {
    if (!tokenUrl) return undefined;
    const id = requestAnimationFrame(() => setQrCanvasTick((n) => n + 1));
    return () => cancelAnimationFrame(id);
  }, [tokenUrl, deviceState]);

  useEffect(() => {
    qrBgImageRef.current = null;
    if (!campaign?.qrBg) return undefined;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      qrBgImageRef.current = img;
      setQrCanvasTick((n) => n + 1);
    };
    img.src = campaign.qrBg;
    return undefined;
  }, [campaign?.qrBg]);

  const paintLcdComposite = useCallback(() => {
    const canvas = getLcdComposite();
    if (!canvas || !campaign) return false;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    const W = canvas.width;
    const H = canvas.height;
    const isScanned = deviceState === STATE.SCANNED;
    const qrSize = Math.round(W * 0.7);
    const timerLabel = formatTime(timeLeft);
    const timerColor = (timeLeft !== null && timeLeft < 90000)
      ? '#ff5252'
      : (isScanned ? '#ffab00' : (campaign.qrBg ? '#ffffff' : '#0EB251'));

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);

    if (deviceState === STATE.READY || deviceState === STATE.SCANNED) {
      const bgImg = qrBgImageRef.current;
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        ctx.drawImage(bgImg, 0, 0, W, H);
      }

      const qrEl = qrCanvasRef.current;
      const qx = Math.round((W - qrSize) / 2);
      const qy = campaign.qrBg ? Math.round(H * 0.28) : Math.round((H - qrSize) / 2 - 20);
      if (qrEl && qrEl.width > 0) {
        const padBg = campaign.qrPadBg;
        if (padBg && padBg !== 'transparent') {
          const pad = 10;
          const rx = qx - pad;
          const ry = qy - pad;
          const rw = qrSize + pad * 2;
          const rh = qrSize + pad * 2;
          const r = 14;
          ctx.fillStyle = padBg;
          ctx.beginPath();
          ctx.moveTo(rx + r, ry);
          ctx.arcTo(rx + rw, ry, rx + rw, ry + rh, r);
          ctx.arcTo(rx + rw, ry + rh, rx, ry + rh, r);
          ctx.arcTo(rx, ry + rh, rx, ry, r);
          ctx.arcTo(rx, ry, rx + rw, ry, r);
          ctx.closePath();
          ctx.fill();
        }
        ctx.drawImage(qrEl, qx, qy, qrSize, qrSize);
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 26px monospace';
      ctx.fillStyle = timerColor;
      if (campaign.qrBg) {
        ctx.shadowColor = 'rgba(0,0,0,0.8)';
        ctx.shadowBlur = 8;
      }
      ctx.fillText(timerLabel, W / 2, H - 48);
      ctx.shadowBlur = 0;
      return true;
    }

    if (deviceState === STATE.REDEEMED) {
      ctx.fillStyle = '#00c853';
      ctx.font = '700 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('COMPLETE', W / 2, H / 2);
      return true;
    }
    if (deviceState === STATE.ERROR) {
      ctx.fillStyle = '#ff5252';
      ctx.font = '700 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('ERROR', W / 2, H / 2 - 12);
      ctx.fillStyle = '#666';
      ctx.font = '10px monospace';
      ctx.fillText(String(errorMsg || '').slice(0, 36), W / 2, H / 2 + 12);
      return true;
    }
    return false;
  }, [deviceState, timeLeft, campaign, errorMsg]);

  useEffect(() => {
    if (deviceState === STATE.READY || deviceState === STATE.SCANNED
      || deviceState === STATE.REDEEMED || deviceState === STATE.ERROR) {
      const id = requestAnimationFrame(() => paintLcdComposite());
      return () => cancelAnimationFrame(id);
    }
    return undefined;
  }, [paintLcdComposite, qrCanvasTick, deviceState]);

  const screenMedia = useMemo(() => {
    if (!campaign) return { type: 'color', color: 0x050505, key: 'empty' };
    if (deviceState === STATE.GENERATING) {
      return { type: 'video', src: QRBUILD_SRC, key: 'qrbuild' };
    }
    if (deviceState === STATE.READY || deviceState === STATE.SCANNED
      || deviceState === STATE.REDEEMED || deviceState === STATE.ERROR) {
      return {
        type: 'canvas',
        canvas: getLcdComposite(),
        live: true,
        key: `lcd-${deviceState}-${tokenUrl || 'x'}-${qrCanvasTick > 0 ? 'ready' : 'wait'}`,
      };
    }
    if (campaign.idleVideo) {
      return { type: 'video', src: campaign.idleVideo, key: campaign.idleVideo };
    }
    if (campaign.idleFallback) {
      return { type: 'image', src: campaign.idleFallback, key: campaign.idleFallback };
    }
    return { type: 'color', color: 0x050505, key: 'empty' };
  }, [campaign, deviceState, tokenUrl, qrCanvasTick]);

  if (!isSwitcher && !hashedCampaign) {
    return <PresentationUnavailable />;
  }

  if (!campaign) {
    return <PresentationUnavailable />;
  }

  const qrBgColor = campaign.qrPadBg && campaign.qrPadBg !== 'transparent'
    ? campaign.qrPadBg
    : (campaign.qrBg ? '#000000' : '#ffffff');

  return (
    <div className={`sp-root${exploreActive ? ' is-explore' : ''}`}>
      {tokenUrl && (
        <div
          aria-hidden
          style={{ position: 'absolute', left: -9999, top: 0, width: 256, height: 256, overflow: 'hidden' }}
        >
          <QRCodeCanvas
            value={tokenUrl}
            size={256}
            bgColor={qrBgColor}
            fgColor={campaign.qrFgColor || '#000000'}
            level="M"
            includeMargin={false}
            ref={qrCanvasRef}
          />
        </div>
      )}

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

          <div
            className="sp-stage"
            role="main"
            onPointerDown={handleStagePointerDown}
            onPointerUp={handleStagePointerUp}
          >
            <div className="sp-stage__inner">
              <PukModelViewer
                active
                screenMedia={screenMedia}
              />
            </div>
          </div>

          {!exploreActive && (
            <div className="sp-explore-wrap">
              {deviceState === STATE.IDLE || deviceState === STATE.GENERATING ? (
                <button
                  type="button"
                  className="sp-explore-btn"
                  disabled={deviceState === STATE.GENERATING}
                  onClick={handleGenerate}
                >
                  {deviceState === STATE.GENERATING ? 'Issuing QR…' : 'Show entry QR'}
                </button>
              ) : (
                <button type="button" className="sp-explore-btn" onClick={resetQr}>
                  Back to idle
                </button>
              )}
              <button type="button" className="sp-explore-btn sp-explore-btn--ghost" onClick={startExplore}>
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
