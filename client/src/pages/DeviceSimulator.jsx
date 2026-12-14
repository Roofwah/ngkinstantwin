import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { QRCodeSVG, QRCodeCanvas } from 'qrcode.react';
import { issueToken, pollTokenStatus, getDeviceConfig, setDemoCampaign } from '../api';
import { getPukHardware, listPukHardware } from '../config/pukHardware';
import PukModelViewer from '../components/puk3d/PukModelViewer';
import '../components/puk3d/pukModelViewer.css';

const PROD_BASE = 'https://pure-random-instant-win-production.up.railway.app';

/** Same wait art as firmware `/spiffs/qrbuild.mjpeg` (web MP4 remux). */
const QRBUILD_SRC = '/dev/puk/qrbuild.mp4';
const QRBUILD_MS = 1600;

const CAMPAIGN_ENTER_PATH = {
  'niterra-ngk-2026': '/enter/repco',
  'hoka-2026': '/enter/hoka',
  'audi-2026': '/enter/audi-instant-win',
  'ford-2026': '/enter/ford',
  'castrol-2026': '/enter/castrol',
  'hankook-2026': '/enter/hankook',
  'taco-bell-2026': '/enter/taco-bell',
  'monster-2026': '/enter/monster',
  'guinness-2026': '/enter/guinness',
  'coopers-2026': '/enter/coopers',
  'loves-2026': '/enter/loves',
  'polaris-2026': '/enter/polaris',
};

function campaignEnterPath(campaignId) {
  return CAMPAIGN_ENTER_PATH[campaignId] || '/enter/repco';
}

function resolvePhoneEnterUrl(campaignId = 'niterra-ngk-2026') {
  const path = campaignEnterPath(campaignId);
  if (typeof window === 'undefined') return null;
  const { hostname, origin } = window.location;
  if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
    return `${origin}${path}`;
  }
  return null;
}

// ─── Device states ────────────────────────────────────────────────
const STATE = {
  IDLE:       'IDLE',
  GENERATING: 'GENERATING',
  READY:      'READY',
  SCANNED:    'SCANNED',
  REDEEMED:   'REDEEMED',
  EXPIRED:    'EXPIRED',
  ERROR:      'ERROR',
};

// Slideshow / FAQ presentation keyed by backend campaign id
const CAMPAIGN_UI = {
  'niterra-ngk-2026': {
    sub: 'NGK / NTK / KYB',
    color: '#e86600',
    idleVideo: '/campaigns/niterra/ngk.mp4',
    idleFallback: '/campaigns/niterra/scan.jpg',
    qrBg: '/campaigns/niterra/scan.jpg',
    slides: [],
    faq: [
      { q: 'Campaign', a: 'Niterra Instant Win — NGK, NTK & KYB products at participating stores.' },
      { q: 'Start date', a: '1 July 2026' },
      { q: 'End date', a: '31 August 2026' },
      { q: 'How to enter', a: 'Purchase any eligible NGK, NTK or KYB product from a participating store. Ask staff to issue a QR code on this device, then scan with your phone.' },
      { q: 'Prizes', a: 'Instant win: NGK Racing Cap or KYB Workshop Cap. All other valid entries receive a weekly draw entry.' },
      { q: 'On device', a: 'Idle loops the Niterra video. Double tap for QR to /enter/repco.' },
    ],
  },
  'ford-2026': {
    sub: 'Ford Display Lab',
    color: '#003478',
    idleVideo: '/campaigns/ford/ford.mp4',
    idleFallback: '/campaigns/ford/landing.jpg',
    slides: [],
    qrBg: '/campaigns/ford/scan.jpg',
    qrPadBg: '#ffffff',
    faq: [
      { q: 'Campaign', a: 'Ford Display Lab instant win — enter after a qualifying vehicle purchase.' },
      { q: 'How to enter', a: 'Scan the QR code, select your purchased vehicle, enter the last 4 digits of your sales contract, and verify your mobile.' },
      { q: 'Prizes', a: 'Every entry wins a Ford service or accessories voucher — values from $500 up to $800.' },
      { q: 'On device', a: 'Idle video loops on the panel. Double tap to issue QR to /enter/ford.' },
    ],
  },
  'audi-2026': {
    sub: 'Audi Instant Win',
    color: '#bb0a30',
    idleVideo: '/campaigns/audi/audi.mp4',
    idleFallback: '/campaigns/audi/iwbg.png',
    slides: [],
    qrBg: '/campaigns/audi/scan.jpg',
    qrPadBg: '#ffffff',
    qrPadRadius: 10,
    faq: [
      { q: 'Campaign', a: 'Audi Instant Win — enter after a qualifying purchase at participating Audi dealers.' },
      { q: 'How to enter', a: 'Scan the QR code on this device, enter your purchased vehicle, 10-digit invoice number, and verify your mobile. No receipt upload required.' },
      { q: 'Prizes', a: 'Every entry wins an Audi service or accessories voucher — values from $500 up to $800.' },
    ],
  },
  'cocacola-2026': {
    sub: 'Refresh & Win',
    color: '#E8112D',
    slides: [
      { headline: 'REFRESH & WIN', sub: 'Coca-Cola Promotion', src: '/campaigns/coke/slide1.jpg' },
      { headline: 'SCAN TO PLAY', sub: 'Instant prizes await', src: '/campaigns/coke/slide2.jpg' },
      { headline: 'WIN DAILY', sub: 'New prizes every day', src: '/campaigns/coke/slide3.jpg' },
      { headline: 'BUY & SCAN', sub: 'Every Coke counts', src: '/campaigns/coke/slide4.jpg' },
      { headline: 'REFRESH & WIN', sub: 'Coca-Cola Promotion', src: '/campaigns/coke/slide5.jpg' },
    ],
    faq: [
      { q: 'Campaign', a: 'Coca-Cola Refresh & Win — participating convenience and grocery stores.' },
      { q: 'How to enter', a: 'Purchase any participating Coca-Cola product and ask staff for an instant win QR code.' },
    ],
  },
  'castrol-2026': {
    sub: 'Power Up & Win',
    color: '#00a84a',
    qrBg: '/campaigns/castrol/bg.jpg',
    slides: [],
    faq: [
      { q: 'Campaign', a: 'Castrol Instant Win — every valid entry wins a prize.' },
      { q: 'How to enter', a: 'Scan the QR code, select your Castrol product, enter the last 4 digits of your receipt, and verify your mobile.' },
      { q: 'Prizes', a: 'Castrol EDGE 5L pack, workshop cap, or fuel voucher (demo pool).' },
      { q: 'On device', a: 'Video idle on the panel. Double tap for QR to /enter/castrol.' },
    ],
  },
  'vb-2026': {
    sub: 'Hard Earned Wins',
    color: '#C9A84C',
    slides: [
      { headline: 'HARD EARNED', sub: 'Victoria Bitter' },
      { headline: 'WIN PRIZES', sub: 'A reward for effort' },
      { headline: 'SCAN & WIN', sub: 'Every purchase counts' },
      { headline: 'COLD & GOLDEN', sub: 'Just like your prize' },
    ],
    faq: [
      { q: 'Campaign', a: 'VB Hard Earned Wins — participating bottle shops and venues nationally.' },
      { q: 'How to enter', a: 'Purchase participating VB products and receive your instant win scan at the counter. Must be 18+.' },
    ],
  },
  'redbull-2026': {
    sub: 'Gives You Wings',
    color: '#003087',
    slides: [
      { headline: 'WINGS', sub: 'Red Bull Instant Win' },
      { headline: 'SCAN TO PLAY', sub: 'Instant prizes await' },
      { headline: 'FUEL UP', sub: 'Every can counts' },
      { headline: 'WIN NOW', sub: 'Your moment starts here' },
    ],
    faq: [
      { q: 'Campaign', a: 'Red Bull Instant Win — participating convenience and grocery stores.' },
      { q: 'How to enter', a: 'Purchase participating Red Bull products and ask staff for your QR code.' },
    ],
  },
  'hankook-2026': {
    sub: 'Driving Emotion',
    color: '#db5200',
    qrBg: '/campaigns/hankook/bg.jpg',
    idleFallback: '/campaigns/hankook/bg.jpg',
    slides: [
      { headline: 'DRIVING EMOTION', sub: 'Hankook Instant Win', src: '/campaigns/hankook/bg.jpg' },
      { headline: 'BUY 4 TIRES', sub: 'iON · Ventus · Dynapro · Weatherflex · Kinergy', src: '/campaigns/hankook/bg.jpg' },
      { headline: '$200 CASHBACK', sub: 'Every valid entry wins', src: '/campaigns/hankook/bg.jpg' },
    ],
    faq: [
      { q: 'Campaign', a: 'Hankook Instant Win — Driving Emotion. Buy 4 qualifying Hankook tires.' },
      { q: 'Start date', a: '3 November 2026' },
      { q: 'End date', a: '31 December 2026' },
      { q: 'How to enter', a: 'Ask staff to issue a QR on this PUK, scan with your phone, select your tire line, and verify your mobile.' },
      { q: 'Prizes', a: 'Every valid entry wins $200 cashback.' },
      { q: 'On device', a: 'Idle shows Hankook art. Double tap for QR to /enter/hankook.' },
    ],
  },
  'monster-2026': {
    sub: 'Monster Instant Win · AU',
    color: '#95D600',
    idleVideo: '/campaigns/monster/monster.mp4',
    idleFallback: '/campaigns/monster/bg.jpg',
    qrBg: '/campaigns/monster/bg.jpg',
    slides: [],
    faq: [
      { q: 'Campaign', a: 'Monster Instant Win — Australia. Buy a participating Monster product.' },
      { q: 'How to enter', a: 'Scan the PUK QR, enter an Australian mobile for OTP, select your product, and reveal.' },
      { q: 'Prizes', a: 'Free Monster Energy or Monster merchandise.' },
      { q: 'On device', a: 'Idle loops the Monster video. Double tap for QR to /enter/monster.' },
    ],
  },
  'taco-bell-2026': {
    sub: 'Live Más · US',
    color: '#702382',
    idleVideo: '/campaigns/taco-bell/tbell.mp4',
    idleFallback: '/campaigns/taco-bell/bg.jpg',
    qrBg: '/campaigns/taco-bell/bg.jpg',
    slides: [],
    faq: [
      { q: 'Campaign', a: 'Taco Bell Instant Win at Newport Beach CA — US market. Buy a participating menu item.' },
      { q: 'Start date', a: '10 November 2026' },
      { q: 'End date', a: '31 December 2026' },
      { q: 'How to enter', a: 'Scan the PUK QR, enter a US mobile for OTP (same as Loves), select your menu item, and reveal.' },
      { q: 'Prizes', a: 'Free Crunchwrap Supreme or $5 Taco Bell Credit.' },
      { q: 'On device', a: 'Idle loops Taco Bell video. Double tap for QR to /enter/taco-bell.' },
    ],
  },
  'hoka-2026': {
    sub: 'Cotswold Outdoor × HOKA',
    color: '#dfff00',
    idleVideo: '/campaigns/hoka/hoka.mp4',
    qrBg: '/campaigns/hoka/scan.jpg',
    slides: [
      { headline: 'WIN YOUR PURCHASE BACK', sub: 'HOKA Instant Win', src: '/campaigns/hoka/slide1.jpg' },
      { headline: 'SCAN TO PLAY', sub: 'Spend $50 on HOKA', src: '/campaigns/hoka/slide2.jpg' },
      { headline: 'INSTANT PRIZES', sub: 'Up to $200 back', src: '/campaigns/hoka/slide3.jpg' },
      { headline: 'COTSWOLD BIRMINGHAM', sub: 'Ask staff for a scan', src: '/campaigns/hoka/slide5.jpg' },
    ],
    faq: [
      { q: 'Campaign', a: 'HOKA Scan to Win at Cotswold Outdoor — spend $50 or more on qualifying HOKA products in one transaction.' },
      { q: 'Start date', a: '1 August 2026' },
      { q: 'End date', a: '31 August 2026' },
      { q: 'How to enter', a: 'Ask staff to issue a QR on this PUK, scan with your phone, verify your mobile, and instantly see what you won.' },
      { q: 'Prizes', a: 'Qualifying HOKA spend back, up to $200, plus instant prizes.' },
    ],
  },
  'guinness-2026': {
    sub: 'Guinness Instant Win',
    color: '#cba135',
    idleVideo: '/campaigns/guinness/guinness.mp4',
    qrBg: '/campaigns/guinness/bg.jpg',
    qrFgColor: '#ffffff',
    qrPadBg: 'transparent',
    slides: [
      { headline: 'GUINNESS', sub: 'Instant Win', src: '/campaigns/guinness/bg.jpg' },
    ],
    faq: [
      { q: 'Campaign', a: 'Guinness Instant Win at Shamrock Arms — ask staff for a QR and scan to play.' },
      { q: 'How to enter', a: 'Scan the PUK QR, enter your name and mobile, verify, and reveal.' },
      { q: 'Prizes', a: 'Guinness Bag, Beanie, Cap, Scarf, or Umbrella.' },
      { q: 'On device', a: 'Idle loops Guinness art. Double tap for QR to /enter/guinness.' },
    ],
  },
  'coopers-2026': {
    sub: 'Coopers Instant Win',
    color: '#0EB251',
    idleVideo: '/campaigns/coopers/coopers.mp4',
    idleFallback: '/campaigns/coopers/bg.jpg',
    idleVideoFit: 'contain',
    idleVideoPosition: 'center top',
    qrBg: '/campaigns/coopers/bg.jpg',
    qrPadBg: '#ffffff',
    slides: [],
    faq: [
      { q: 'Campaign', a: 'Coopers Instant Win at Coopers Alehouse — ask staff for a QR and scan to play.' },
      { q: 'How to enter', a: 'Scan the PUK QR, enter your name and mobile, verify, and reveal.' },
      { q: 'Prizes', a: 'Coopers Cap, Hat, or Socks.' },
      { q: 'On device', a: 'Idle loops Coopers video. Double tap for QR to /enter/coopers.' },
    ],
  },
  'loves-2026': {
    sub: 'Loves Instant Win',
    color: '#ed2224',
    idleVideo: '/campaigns/loves/loves.mp4',
    qrBg: '/campaigns/loves/bg.jpg',
    qrFgColor: '#ffffff',
    qrPadBg: 'transparent',
    slides: [
      { headline: 'LOVES', sub: 'Instant Win', src: '/campaigns/loves/bg.jpg' },
    ],
    faq: [
      { q: 'Campaign', a: 'Loves Instant Win at Loves Travel Stop Rock Falls IL — ask staff for a QR and scan to play.' },
      { q: 'How to enter', a: 'Scan the PUK QR, enter your name and mobile, verify, and reveal.' },
      { q: 'Prizes', a: 'Cooler, Cap, Car, Card, Powerbank, or Sunglasses.' },
      { q: 'On device', a: 'Idle loops Loves art. Double tap for QR to /enter/loves.' },
    ],
  },
  'polaris-2026': {
    sub: 'Polaris Instant Win',
    color: '#2842c2',
    idleVideo: '/campaigns/polaris/polaris.mp4',
    idleFallback: '/campaigns/polaris/bg.jpg',
    slides: [],
    qrBg: '/campaigns/polaris/bg.jpg',
    qrPadBg: '#ffffff',
    faq: [
      { q: 'Campaign', a: 'Polaris Instant Win at AGPower Lilydale — enter after a qualifying Polaris purchase.' },
      { q: 'How to enter', a: 'Scan the QR code, select your purchased model, enter the last 4 digits of your invoice, and verify your mobile.' },
      { q: 'Prizes', a: 'Every entry wins Polaris cashback — values from $100 up to $1000.' },
      { q: 'On device', a: 'Idle video loops on the panel. Double tap for QR to /enter/polaris.' },
    ],
  },
};

function mergeCampaign(apiCampaign) {
  const ui = CAMPAIGN_UI[apiCampaign.id] || {};
  return {
    id: apiCampaign.id,
    name: apiCampaign.name,
    sub: apiCampaign.brand || ui.sub || '',
    color: apiCampaign.config?.themeColor || ui.color || '#888',
    slides: ui.slides || [{ headline: apiCampaign.name, sub: apiCampaign.tagline || '' }],
    idleVideo: ui.idleVideo || apiCampaign.config?.idleVideoUrl || null,
    idleVideoStart: ui.idleVideoStart ?? apiCampaign.config?.idleVideoStart ?? 0,
    idleVideoFit: ui.idleVideoFit || apiCampaign.config?.idleVideoFit || 'cover',
    idleVideoPosition: ui.idleVideoPosition || apiCampaign.config?.idleVideoPosition || 'center',
    idleFallback: ui.idleFallback || apiCampaign.config?.idleFallbackUrl || null,
    qrBg: ui.qrBg || apiCampaign.config?.qrBgUrl || null,
    qrFgColor: ui.qrFgColor || apiCampaign.config?.qrFgColor || null,
    qrPadBg: ui.qrPadBg || apiCampaign.config?.qrPadBg || null,
    qrPadRadius: ui.qrPadRadius ?? apiCampaign.config?.qrPadRadius ?? 0,
    faq: ui.faq || [{ q: 'Campaign', a: apiCampaign.mechanic || apiCampaign.tagline || '' }],
  };
}

const DEFAULT_CAMPAIGN = mergeCampaign({
  id: 'niterra-ngk-2026',
  name: 'Niterra',
  brand: 'NGK / NTK / KYB',
  tagline: '',
  config: { themeColor: '#e86600' },
});

const ZITCHA_CAMPAIGN_SEED = {
  'loves-2026': {
    id: 'loves-2026',
    name: 'Loves Instant Win',
    brand: 'Loves',
    config: { themeColor: '#ed2224' },
  },
  'taco-bell-2026': {
    id: 'taco-bell-2026',
    name: 'Taco Bell Instant Win',
    brand: 'Taco Bell',
    config: { themeColor: '#702382', region: 'US' },
  },
};

export default function DeviceSimulator({
  lockedCampaignId = null,
  allowedCampaignIds = null,
} = {}) {
  const { hwId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const hw = getPukHardware(hwId);
  const SCREEN = hw.screen;
  const DEVICE_CODE = hw.deviceCode;
  const allowedIds = useMemo(() => {
    if (Array.isArray(allowedCampaignIds) && allowedCampaignIds.length) {
      return allowedCampaignIds;
    }
    if (lockedCampaignId) return [lockedCampaignId];
    return null;
  }, [allowedCampaignIds, lockedCampaignId]);
  const campaignRestricted = Boolean(allowedIds?.length);
  const campaignLocked = Boolean(allowedIds?.length === 1);
  const demoBasePath = location.pathname.startsWith('/zitcha/demo')
    ? '/zitcha/demo'
    : '/demo/device';
  const initialCampaignId = allowedIds?.[0] || 'niterra-ngk-2026';

  const [campaign, setCampaign]       = useState(() => (
    ZITCHA_CAMPAIGN_SEED[initialCampaignId]
      ? mergeCampaign(ZITCHA_CAMPAIGN_SEED[initialCampaignId])
      : DEFAULT_CAMPAIGN
  ));
  const [campaignOptions, setCampaignOptions] = useState([]);
  const [deviceState, setDeviceState] = useState(STATE.IDLE);
  const [tokenData, setTokenData]     = useState(null);
  const [errorMsg, setErrorMsg]       = useState('');
  const [timeLeft, setTimeLeft]       = useState(null);
  const [ledColor, setLedColor]       = useState(null);
  const [menuOpen, setMenuOpen]       = useState(false);
  const [activePanel, setActivePanel] = useState(null);
  const [tapPending, setTapPending]     = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [deviceScale, setDeviceScale] = useState(1);
  const [viewMode, setViewMode] = useState('2d'); // '2d' | '3d' — default preserves existing UX
  const [showDimensions, setShowDimensions] = useState(false);
  const [threeMounted, setThreeMounted] = useState(false);
  const [qrCanvasTick, setQrCanvasTick] = useState(0);
  const [enterUrl, setEnterUrl] = useState(
    () => resolvePhoneEnterUrl(initialCampaignId) || `${PROD_BASE}${campaignEnterPath(initialCampaignId)}`,
  );

  const pollRef      = useRef(null);
  const timerRef     = useRef(null);
  const stateRef     = useRef(deviceState);
  const lastTapRef   = useRef(0);
  const tapTimerRef  = useRef(null);
  const ptrDownY     = useRef(null);
  const ptrDownTime  = useRef(null);
  const qrCanvasRef  = useRef(null);
  const lcdCompositeRef = useRef(null); // 320×480 canvas painted for 3D screen (QR + timer)
  const qrBgImageRef = useRef(null);
  stateRef.current   = deviceState;

  function getLcdComposite() {
    if (!lcdCompositeRef.current) {
      const c = document.createElement('canvas');
      c.width = 320;
      c.height = 480;
      lcdCompositeRef.current = c;
    }
    return lcdCompositeRef.current;
  }

  const stopAll = useCallback(() => {
    clearInterval(pollRef.current);
    clearInterval(timerRef.current);
  }, []);

  useEffect(() => () => stopAll(), [stopAll]);

  useEffect(() => {
    let cancelled = false;
    getDeviceConfig(DEVICE_CODE)
      .then(async (data) => {
        if (cancelled) return;
        if (campaignRestricted && allowedIds?.length) {
          const available = (data.availableCampaigns || []).map((c) => mergeCampaign(c));
          const filtered = allowedIds
            .map((id) => (
              available.find((c) => c.id === id)
              || (ZITCHA_CAMPAIGN_SEED[id] ? mergeCampaign(ZITCHA_CAMPAIGN_SEED[id]) : null)
            ))
            .filter(Boolean);
          const startId = allowedIds.includes(data.campaign?.id)
            ? data.campaign.id
            : allowedIds[0];
          try {
            const switched = await setDemoCampaign(startId);
            if (cancelled) return;
            const next = switched.config?.campaign
              ? mergeCampaign(switched.config.campaign)
              : (filtered.find((c) => c.id === startId) || filtered[0]);
            setCampaign(next);
            setCampaignOptions(filtered.length ? filtered : [next]);
            return;
          } catch (err) {
            console.warn('Restricted campaign switch failed:', err.message);
            const next = filtered.find((c) => c.id === startId) || filtered[0] || DEFAULT_CAMPAIGN;
            setCampaign(next);
            setCampaignOptions(filtered.length ? filtered : [next]);
            return;
          }
        }
        setCampaign(mergeCampaign(data.campaign));
        setCampaignOptions((data.availableCampaigns || []).map((c) => mergeCampaign(c)));
      })
      .catch((err) => console.warn('Device config load failed:', err.message));
    return () => { cancelled = true; };
  }, [DEVICE_CODE, campaignRestricted, allowedIds]);

  useEffect(() => {
    const path = campaignEnterPath(campaign.id);
    const direct = resolvePhoneEnterUrl(campaign.id);
    if (direct) {
      setEnterUrl(direct);
      return;
    }
    fetch('/api/lab/network-hint')
      .then((res) => res.json())
      .then((data) => {
        if (data?.phoneBaseUrl) {
          setEnterUrl(`${data.phoneBaseUrl}${path}`);
        } else {
          setEnterUrl(`${PROD_BASE}${path}`);
        }
      })
      .catch(() => setEnterUrl(`${PROD_BASE}${path}`));
  }, [campaign.id]);

  useEffect(() => {
    const prevTitle = document.title;
    const prevOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.title = 'PUK';

    let appTitleMeta = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    const createdMeta = !appTitleMeta;
    const prevAppTitle = appTitleMeta?.getAttribute('content') ?? '';
    if (!appTitleMeta) {
      appTitleMeta = document.createElement('meta');
      appTitleMeta.setAttribute('name', 'apple-mobile-web-app-title');
      document.head.appendChild(appTitleMeta);
    }
    appTitleMeta.setAttribute('content', 'PUK');

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.title = prevTitle;
      document.body.style.overflow = prevOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      if (createdMeta && appTitleMeta?.parentNode) {
        appTitleMeta.parentNode.removeChild(appTitleMeta);
      } else if (appTitleMeta) {
        appTitleMeta.setAttribute('content', prevAppTitle);
      }
    };
  }, []);

  useEffect(() => {
    function updateScale() {
      const headerH = 52;
      const footerH = tokenData && deviceState !== STATE.IDLE ? 36 : 0;
      const pad = 16;
      // Fixed gutters (dims left/bottom + ruler icon) — PUK scale never depends on toggle
      const availW = window.innerWidth - pad * 2 - 52;
      const availH = window.innerHeight - headerH - footerH - pad;
      const sW = (availW - 52) / (hw.bodyW + 96);
      const sH = availH / (hw.bodyH + 64);
      setDeviceScale(Math.min(1, sW, sH));
    }
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [tokenData, deviceState, hw.bodyW, hw.bodyH]);

  useEffect(() => {
    function onKey(e) {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === 'g' || e.key === 'G') handleGenerate();
      if (e.key === 'm' || e.key === 'M') handleReset();
      if (e.key === 'Escape') {
        setSettingsModalOpen(false);
        setMenuOpen(false);
        setActivePanel(null);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function blinkLed(color) {
    setLedColor(color);
    setTimeout(() => setLedColor(null), 2500);
  }

  async function handleGenerate() {
    if (deviceState === STATE.GENERATING) return;
    setMenuOpen(false);
    setActivePanel(null);
    setTapPending(false);
    stopAll();
    setTokenData(null);
    setTimeLeft(null);
    setDeviceState(STATE.GENERATING);
    setErrorMsg('');
    const generateStarted = Date.now();

    try {
      const staticPuk2Qr = hw.id === 'puk2';
      const data = staticPuk2Qr
        ? { token: DEVICE_CODE, url: enterUrl }
        : await issueToken(DEVICE_CODE);
      // Hold qrbuild for at least one full play (firmware play_retain feel)
      const holdMs = Math.max(0, QRBUILD_MS - (Date.now() - generateStarted));
      if (holdMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, holdMs));
      }
      if (stateRef.current !== STATE.GENERATING) return;
      setTokenData(data);
      setDeviceState(STATE.READY);
      blinkLed('#00e676');

      // 60-second display countdown — screen returns home when it hits 0
      // Token itself stays valid server-side for 10 minutes
      const DISPLAY_MS = 60 * 1000;
      const displayEnd = Date.now() + DISPLAY_MS;
      setTimeLeft(DISPLAY_MS);

      timerRef.current = setInterval(() => {
        const rem = Math.max(0, displayEnd - Date.now());
        setTimeLeft(rem);
        if (rem === 0) {
          clearInterval(timerRef.current);
          if (stateRef.current === STATE.READY || stateRef.current === STATE.SCANNED) {
            // Return home silently — token stays valid, customer may still scan
            stopAll();
            setDeviceState(STATE.IDLE);
            setTokenData(null);
            setTimeLeft(null);
          }
        }
      }, 1000);

      if (staticPuk2Qr) return;

      pollRef.current = setInterval(async () => {
        const s = stateRef.current;
        if (s !== STATE.READY && s !== STATE.SCANNED) { clearInterval(pollRef.current); return; }
        try {
          const { status } = await pollTokenStatus(data.token);
          if (status === 'scanned' && stateRef.current === STATE.READY) {
            setDeviceState(STATE.SCANNED);
            blinkLed('#ffab00');
          } else if (status === 'redeemed') {
            setDeviceState(STATE.REDEEMED);
            stopAll();
            blinkLed('#00e676');
          } else if (status === 'expired') {
            // Server says expired — return home quietly
            stopAll();
            setDeviceState(STATE.IDLE);
            setTokenData(null);
            setTimeLeft(null);
          }
        } catch { /* retry next tick */ }
      }, 3000);

    } catch (err) {
      setErrorMsg(err.message || 'Failed to generate token');
      setDeviceState(STATE.ERROR);
      blinkLed('#ff5252');
    }
  }

  function handleReset() {
    if (deviceState === STATE.GENERATING) return;
    stopAll();
    setTokenData(null);
    setTimeLeft(null);
    setErrorMsg('');
    setDeviceState(STATE.IDLE);
    setLedColor(null);
    setMenuOpen(false);
    setActivePanel(null);
    setTapPending(false);
    clearTimeout(tapTimerRef.current);
    lastTapRef.current = 0;
  }

  // Unified pointer handler for swipe-up and double-tap
  function handlePtrDown(e) {
    ptrDownY.current   = e.clientY ?? e.touches?.[0]?.clientY;
    ptrDownTime.current = Date.now();
  }

  function handlePtrUp(e) {
    if (ptrDownY.current === null) return;
    const endY   = e.clientY ?? e.changedTouches?.[0]?.clientY;
    const deltaY = ptrDownY.current - endY;
    const deltaT = Date.now() - ptrDownTime.current;
    ptrDownY.current = null;
    ptrDownTime.current = null;

    if (Math.abs(deltaY) > 40) {
      // Swipe gesture
      if (deltaY > 0 && !menuOpen) {
        setMenuOpen(true);
        setActivePanel(null);
      } else if (deltaY < 0 && menuOpen) {
        setMenuOpen(false);
        setActivePanel(null);
      }
      return;
    }

    // Short tap
    if (deltaT < 400 && Math.abs(deltaY) < 12) {
      if (menuOpen || activePanel) return;

      if (deviceState === STATE.IDLE) {
        // Double-tap to generate
        const now = Date.now();
        if (now - lastTapRef.current < 380) {
          clearTimeout(tapTimerRef.current);
          setTapPending(false);
          lastTapRef.current = 0;
          handleGenerate();
        } else {
          lastTapRef.current = now;
          setTapPending(true);
          tapTimerRef.current = setTimeout(() => setTapPending(false), 450);
        }
      } else if (deviceState === STATE.READY || deviceState === STATE.SCANNED) {
        // Single tap → return home; token stays valid server-side
        handleReset();
      } else if (deviceState === STATE.REDEEMED || deviceState === STATE.EXPIRED || deviceState === STATE.ERROR) {
        // Token is done — go straight back
        handleReset();
      }
    }
  }

  function formatTime(ms) {
    if (ms === null) return '--:--';
    const s = Math.floor(ms / 1000);
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  const tokenUrl   = tokenData
    ? (tokenData.url || `${window.location.origin}/t/${tokenData.token}`)
    : '';
  const isExpiring = timeLeft !== null && timeLeft < 90000;

  useEffect(() => {
    if (!tokenUrl) return undefined;
    const id = requestAnimationFrame(() => setQrCanvasTick((n) => n + 1));
    return () => cancelAnimationFrame(id);
  }, [tokenUrl, deviceState]);

  // Preload campaign QR background for 3D LCD composite
  useEffect(() => {
    qrBgImageRef.current = null;
    if (!campaign.qrBg) return undefined;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      qrBgImageRef.current = img;
      setQrCanvasTick((n) => n + 1);
    };
    img.src = campaign.qrBg;
    return undefined;
  }, [campaign.qrBg]);

  /** Paint the same READY UI the 2D screen shows (bg + QR + countdown) for the 3D texture. */
  const paintLcdComposite = useCallback(() => {
    const canvas = getLcdComposite();
    if (!canvas) return false;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    const W = canvas.width;
    const H = canvas.height;
    const isScanned = deviceState === STATE.SCANNED;
    const qrScale = hw.qrScale || 0.7;
    const qrSize = Math.round(W * qrScale);
    const timerLabel = formatTime(timeLeft);
    const timerColor = (timeLeft !== null && timeLeft < 90000)
      ? '#ff5252'
      : (isScanned ? '#ffab00' : (campaign.qrBg ? '#ffffff' : campaign.color));

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);

    if (deviceState === STATE.READY || deviceState === STATE.SCANNED) {
      const bgImg = qrBgImageRef.current;
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        ctx.drawImage(bgImg, 0, 0, W, H);
      } else if (!campaign.qrBg) {
        // Header chip when no scan art
        ctx.fillStyle = isScanned ? '#ffab00' : campaign.color;
        ctx.beginPath();
        ctx.arc(W / 2 - 52, 28, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '700 11px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(isScanned ? 'SCANNED' : 'SCAN TO PLAY', W / 2 - 42, 28);
      }

      const qrEl = qrCanvasRef.current;
      const qx = Math.round((W - qrSize) / 2);
      const qy = campaign.qrBg ? Math.round(H * 0.28) : Math.round((H - qrSize) / 2 - 20);
      if (qrEl && qrEl.width > 0) {
        if (!campaign.qrBg) {
          // White pad behind QR
          const pad = 10;
          const rx = qx - pad;
          const ry = qy - pad;
          const rw = qrSize + pad * 2;
          const rh = qrSize + pad * 2;
          const r = 14;
          ctx.fillStyle = isScanned ? '#040d04' : '#ffffff';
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
    if (deviceState === STATE.EXPIRED) {
      ctx.fillStyle = '#ff5252';
      ctx.font = '700 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('EXPIRED', W / 2, H / 2);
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
  }, [deviceState, timeLeft, campaign, hw.qrScale, errorMsg]);

  useEffect(() => {
    if (deviceState === STATE.READY || deviceState === STATE.SCANNED
      || deviceState === STATE.REDEEMED || deviceState === STATE.EXPIRED
      || deviceState === STATE.ERROR) {
      // Keep LCD composite in sync (timer + QR mount); 3D texture reads this canvas live
      const id = requestAnimationFrame(() => paintLcdComposite());
      return () => cancelAnimationFrame(id);
    }
    return undefined;
  }, [paintLcdComposite, qrCanvasTick]);

  const screenMedia3d = useMemo(() => {
    if (deviceState === STATE.GENERATING) {
      return { type: 'video', src: QRBUILD_SRC, key: 'qrbuild' };
    }
    if (deviceState === STATE.READY || deviceState === STATE.SCANNED
      || deviceState === STATE.REDEEMED || deviceState === STATE.EXPIRED
      || deviceState === STATE.ERROR) {
      return {
        type: 'canvas',
        canvas: getLcdComposite(),
        live: true,
        key: `lcd-${deviceState}-${tokenUrl || 'x'}-${qrCanvasTick > 0 ? 'ready' : 'wait'}`,
      };
    }
    if (deviceState === STATE.IDLE) {
      if (campaign.idleVideo) {
        return { type: 'video', src: campaign.idleVideo, key: campaign.idleVideo };
      }
      if (campaign.idleFallback) {
        return { type: 'image', src: campaign.idleFallback, key: campaign.idleFallback };
      }
      const slide = campaign.slides?.[0]?.src;
      if (slide) return { type: 'image', src: slide, key: slide };
    }
    return { type: 'color', color: 0x050505, key: deviceState };
  }, [deviceState, campaign, tokenUrl, qrCanvasTick]);

  function handleScreenActivateFrom3d() {
    // Mirror 2D screen tap behaviour without resetting campaign / view mode
    if (deviceState === STATE.IDLE) {
      handleGenerate();
      return;
    }
    if (deviceState === STATE.READY || deviceState === STATE.SCANNED
      || deviceState === STATE.REDEEMED || deviceState === STATE.EXPIRED
      || deviceState === STATE.ERROR) {
      handleReset();
    }
  }

  async function selectCampaign(c) {
    if (campaignLocked) {
      setSettingsModalOpen(false);
      return;
    }
    if (allowedIds?.length && !allowedIds.includes(c.id)) {
      setSettingsModalOpen(false);
      return;
    }
    try {
      const data = await setDemoCampaign(c.id);
      const next = data.config?.campaign ? mergeCampaign(data.config.campaign) : c;
      setCampaign(next);
      setSettingsModalOpen(false);
      handleReset();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to switch campaign');
      setDeviceState(STATE.ERROR);
    }
  }

  function hardwareDemoPath(nextHwId) {
    const next = getPukHardware(nextHwId);
    if (next.id === 'puk2') return demoBasePath;
    return `${demoBasePath}/${next.id}`;
  }

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      height: '100dvh',
      maxHeight: '100dvh',
      overflow: 'hidden',
      touchAction: 'none',
      background: 'radial-gradient(ellipse 120% 80% at 50% 40%, #b8b8be 0%, #9e9ea6 55%, #8a8a92 100%)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      fontFamily: 'var(--font-body)',
    }}>

      {/* Header */}
      <header style={{
        flexShrink: 0,
        width: '100%',
        padding: '12px 16px',
        boxSizing: 'border-box',
      }}>
        <p style={{
          fontFamily: 'var(--font-display)',
          fontSize: '0.95rem',
          fontWeight: 700,
          color: '#2e2e34',
          margin: 0,
          letterSpacing: '0.04em',
        }}>
          PureRandom PUK Simulator
        </p>
        <p style={{ fontSize: '0.62rem', color: '#4a4a52', letterSpacing: '0.08em', margin: '2px 0 0' }}>
          {hw.shortLabel} &middot; {DEVICE_CODE} &middot; {campaign.name}
        </p>
      </header>

      {/* Offscreen QR canvas for 3D screen texture (shared token state) */}
      {tokenUrl && (
        <div
          aria-hidden
          style={{ position: 'absolute', left: -9999, top: 0, width: 256, height: 256, overflow: 'hidden' }}
        >
          <QRCodeCanvas
            value={tokenUrl}
            size={256}
            bgColor={campaign.qrPadBg && campaign.qrPadBg !== 'transparent' ? campaign.qrPadBg : (campaign.qrBg ? '#000000' : '#ffffff')}
            fgColor={campaign.qrFgColor || '#000000'}
            level="M"
            includeMargin={false}
            ref={qrCanvasRef}
          />
        </div>
      )}

      {/* Device — scaled to fit viewport (2D). PUK size is stable; dims draw outside. */}
      <div style={{
        flex: 1,
        minHeight: 0,
        display: viewMode === '2d' ? 'flex' : 'none',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        overflow: 'hidden',
        position: 'relative',
      }}>
      {(() => {
        const s = deviceScale;
        // Fixed gutters so toggling dims never resizes/moves the PUK
        const gutL = 96 * s;
        const gutB = 64 * s;
        const gutR = 52;
        return (
      <div style={{
        position: 'relative',
        width: gutL + hw.bodyW * s + gutR,
        height: hw.bodyH * s + gutB,
        flexShrink: 0,
      }}>
        <div style={{
          position: 'absolute',
          top: 0,
          left: gutL,
          width: hw.bodyW,
          height: hw.bodyH,
          transform: `scale(${s})`,
          transformOrigin: 'top left',
          filter: 'drop-shadow(0 8px 20px rgba(0,0,0,0.35))',
        }}>

          {/* Layer 1: CSS chassis when no body PNG */}
          {!hw.bodySrc && (
            <PanelChassis hw={hw} />
          )}

          {/* Layer 2: Live screen */}
          <div
            style={{
              position: 'absolute',
              top: SCREEN.top, left: SCREEN.left,
              width: SCREEN.width, height: SCREEN.height,
              borderRadius: SCREEN.radius,
              background: '#000',
              overflow: 'hidden',
              zIndex: 1,
              cursor: 'pointer',
              userSelect: 'none',
            }}
            onMouseDown={handlePtrDown}
            onMouseUp={handlePtrUp}
            onTouchStart={handlePtrDown}
            onTouchEnd={handlePtrUp}
          >
            <ScreenContent
              state={deviceState}
              campaign={campaign}
              tokenData={tokenData}
              tokenUrl={tokenUrl}
              timeLeft={timeLeft}
              errorMsg={errorMsg}
              formatTime={formatTime}
              isExpiring={isExpiring}
              screenW={SCREEN.width}
              screenH={SCREEN.height}
              qrScale={hw.qrScale}
              tapPending={tapPending}
              menuOpen={menuOpen}
              activePanel={activePanel}
              onOpenMenu={() => { setMenuOpen(true); setActivePanel(null); }}
              onCloseMenu={() => { setMenuOpen(false); setActivePanel(null); }}
              onOpenPanel={p => setActivePanel(p)}
              onClosePanel={() => setActivePanel(null)}
            />
            {/* Screen glass sheen */}
            <div style={{
              position: 'absolute', top: 0, left: 0, right: 0,
              height: '30%',
              background: 'linear-gradient(180deg, rgba(255,255,255,0.04) 0%, transparent 100%)',
              borderRadius: `${SCREEN.radius}px ${SCREEN.radius}px 0 0`,
              pointerEvents: 'none',
            }} />
          </div>

          {/* Layer 3: Body PNG */}
          {hw.bodySrc && (
            <img
              src={hw.bodySrc}
              width={hw.bodyW} height={hw.bodyH}
              draggable={false} alt=""
              style={{
                position: 'absolute', inset: 0, zIndex: 2,
                width: '100%', height: '100%',
                display: 'block',
                userSelect: 'none', pointerEvents: 'none',
                filter: 'brightness(0.40) contrast(1.1)',
              }}
            />
          )}

          {/* Layer 4: Glass overlay */}
          {hw.glassSrc && (
            <img
              src={hw.glassSrc}
              width={hw.bodyW} height={hw.bodyH}
              draggable={false} alt=""
              style={{
                position: 'absolute', inset: 0, zIndex: 3,
                width: '100%', height: '100%',
                display: 'block',
                pointerEvents: 'none', userSelect: 'none',
                opacity: 0.5,
              }}
            />
          )}

          {/* LED */}
          {hw.hasLed && (
            <div style={{
              position: 'absolute', zIndex: 4,
              top: 17, left: '50%',
              transform: 'translateX(-50%)',
              width: 6, height: 6, borderRadius: '50%',
              background: ledColor || 'transparent',
              boxShadow: ledColor ? `0 0 6px ${ledColor}, 0 0 16px ${ledColor}80` : 'none',
              transition: 'background 0.2s ease, box-shadow 0.2s ease',
              pointerEvents: 'none',
            }} />
          )}

          {/* PWR button hit area */}
          {hw.btnPwr && (
            <div
              title="PWR — generate token"
              onMouseDown={() => { if (deviceState !== STATE.GENERATING) handleGenerate(); }}
              onTouchEnd={e => { e.preventDefault(); if (deviceState !== STATE.GENERATING) handleGenerate(); }}
              style={{
                position: 'absolute', zIndex: 5,
                top: SCREEN.top + hw.btnPwr.topOffset, right: hw.btnPwr.right,
                width: hw.btnPwr.w, height: hw.btnPwr.h,
                cursor: deviceState === STATE.GENERATING ? 'not-allowed' : 'pointer',
              }}
            />
          )}

          {showDimensions && hw.mm && (
            <DimensionOverlay bodyW={hw.bodyW} bodyH={hw.bodyH} mm={hw.mm} />
          )}
        </div>

        <button
          type="button"
          aria-label="Toggle dimensions"
          aria-pressed={showDimensions}
          title="Dimensions"
          onClick={() => setShowDimensions((v) => !v)}
          style={{
            position: 'absolute',
            left: gutL + hw.bodyW * s + 6,
            top: (hw.bodyH * s) / 2,
            transform: 'translateY(-50%)',
            zIndex: 6,
            appearance: 'none',
            border: 'none',
            background: 'transparent',
            color: showDimensions ? '#1a1a1e' : '#4a4a52',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 4,
            opacity: showDimensions ? 1 : 0.72,
          }}
        >
          <RulerIcon />
        </button>
      </div>
        );
      })()}
      </div>

      {/* 3D Model — same campaign / device state as 2D; mount once then keep warm */}
      {threeMounted && (
        <div
          className="puk3d-stage"
          style={{ display: viewMode === '3d' ? 'flex' : 'none' }}
          role="tabpanel"
          aria-hidden={viewMode !== '3d'}
        >
          <div className="puk3d-stage__inner">
            <PukModelViewer
              active={viewMode === '3d'}
              screenMedia={screenMedia3d}
              onScreenActivate={handleScreenActivateFrom3d}
            />
          </div>
        </div>
      )}

      {/* Customer link — fixed footer when token active */}
      {tokenData && deviceState !== STATE.IDLE && (
        <div style={{
          flexShrink: 0,
          width: '100%',
          padding: '8px 16px 12px',
          boxSizing: 'border-box',
          textAlign: 'center',
        }}>
          <a
            href={tokenUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              fontSize: '0.68rem',
              color: 'var(--green)',
              fontFamily: 'monospace',
              textDecoration: 'none',
              display: 'block',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {tokenUrl.replace(/^https?:\/\//, '')}
          </a>
        </div>
      )}

      <button
        type="button"
        aria-label="Open simulator settings"
        onClick={() => setSettingsModalOpen(true)}
        style={{
          position: 'fixed',
          bottom: tokenData && deviceState !== STATE.IDLE ? 56 : 'max(20px, env(safe-area-inset-bottom, 0px))',
          right: 'max(20px, env(safe-area-inset-right, 0px))',
          zIndex: 50,
          width: 52,
          height: 52,
          borderRadius: '50%',
          background: '#14141f',
          border: '1px solid #2e2e44',
          boxShadow: '0 6px 24px rgba(0,0,0,0.5)',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#aaa',
          transition: 'background 0.15s ease, color 0.15s ease, transform 0.15s ease',
        }}
        onMouseEnter={e => {
          e.currentTarget.style.background = '#1e1e2e';
          e.currentTarget.style.color = '#fff';
        }}
        onMouseLeave={e => {
          e.currentTarget.style.background = '#14141f';
          e.currentTarget.style.color = '#aaa';
        }}
      >
        <CogIcon />
      </button>

      {settingsModalOpen && (
        <SettingsModal
          campaign={campaign}
          campaignOptions={campaignOptions.length ? campaignOptions : [campaign]}
          onSelectCampaign={selectCampaign}
          hideCampaignPicker={campaignLocked}
          hw={hw}
          hardwareOptions={listPukHardware()}
          viewMode={viewMode}
          onSelectView={(mode) => {
            if (mode === '3d') setThreeMounted(true);
            setViewMode(mode);
            setSettingsModalOpen(false);
          }}
          onSelectHardware={(next) => {
            setSettingsModalOpen(false);
            if (next.id === hw.id) return;
            stopAll();
            setTokenData(null);
            setTimeLeft(null);
            setErrorMsg('');
            setDeviceState(STATE.IDLE);
            setLedColor(null);
            setMenuOpen(false);
            setActivePanel(null);
            navigate(hardwareDemoPath(next.id));
          }}
          onClose={() => setSettingsModalOpen(false)}
        />
      )}

    </div>
  );
}

// ─────────────────────────────────────────────────────────────────
// Settings modal — campaign + hardware
// ─────────────────────────────────────────────────────────────────
function CogIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M19.4 13.5a7.8 7.8 0 0 0 .1-3l2-1.2-2-3.5-2.3.7a7.9 7.9 0 0 0-2.6-1.5L14.5 2h-5L9.4 5.5a7.9 7.9 0 0 0-2.6 1.5l-2.3-.7-2 3.5 2 1.2a7.8 7.8 0 0 0-.1 3l-2 1.2 2 3.5 2.3-.7a7.9 7.9 0 0 0 2.6 1.5L9.5 22h5l.5-3.5a7.9 7.9 0 0 0 2.6-1.5l2.3.7 2-3.5-2-1.2Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SettingsModal({
  campaign,
  campaignOptions,
  onSelectCampaign,
  hideCampaignPicker = false,
  hw,
  hardwareOptions,
  onSelectHardware,
  viewMode,
  onSelectView,
  onClose,
}) {
  const sectionTitle = {
    margin: '0 0 10px',
    fontFamily: 'monospace',
    fontSize: '0.62rem',
    letterSpacing: '0.18em',
    textTransform: 'uppercase',
    color: '#555',
    fontWeight: 700,
  };
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Simulator settings"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        background: 'rgba(0,0,0,0.72)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        boxSizing: 'border-box',
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 380,
          maxHeight: 'min(85vh, 640px)',
          background: '#0a0a0a',
          border: '1px solid #1c1c1c',
          borderRadius: 14,
          boxShadow: '0 24px 48px rgba(0,0,0,0.5)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '18px 18px 14px',
          borderBottom: '1px solid #1a1a1a',
          flexShrink: 0,
        }}>
          <span style={{
            fontFamily: 'monospace',
            fontSize: '0.65rem',
            letterSpacing: '0.2em',
            textTransform: 'uppercase',
            color: '#666',
          }}>
            Simulator Settings
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              background: '#1a1a1a',
              border: 'none',
              borderRadius: 8,
              color: '#888',
              fontSize: 20,
              lineHeight: 1,
              width: 36,
              height: 36,
              cursor: 'pointer',
            }}
          >
            ×
          </button>
        </div>

        <div style={{ overflowY: 'auto', padding: '16px 18px 18px' }}>
          <section style={{ marginBottom: 22 }}>
            <h3 style={sectionTitle}>View</h3>
            <div className="puk-view-tabs" role="tablist" aria-label="Simulator view" style={{ width: '100%' }}>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === '2d'}
                className={`puk-view-tab${viewMode === '2d' ? ' is-active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => onSelectView('2d')}
              >
                2D Simulator
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === '3d'}
                className={`puk-view-tab${viewMode === '3d' ? ' is-active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => onSelectView('3d')}
              >
                3D Model
              </button>
            </div>
          </section>

          <section style={{ marginBottom: 22 }}>
            <h3 style={sectionTitle}>
              Campaign
            </h3>
            {hideCampaignPicker ? (
              <div
                style={{
                  padding: '12px 14px',
                  background: campaign.color || '#ed2224',
                  color: '#000',
                  border: `1px solid ${campaign.color || '#ed2224'}`,
                  borderRadius: 8,
                  fontFamily: 'monospace',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                }}
              >
                {campaign.name}
                <span style={{
                  display: 'block',
                  fontSize: '0.6rem',
                  fontWeight: 400,
                  opacity: 0.75,
                  marginTop: 2,
                  letterSpacing: '0.06em',
                }}>
                  {campaign.sub}
                </span>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {campaignOptions.map(c => {
                  const active = campaign.id === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onSelectCampaign(c)}
                      style={{
                        padding: '12px 14px',
                        background: active ? c.color : '#111',
                        color: active ? '#000' : '#aaa',
                        border: `1px solid ${active ? c.color : '#222'}`,
                        borderRadius: 8,
                        fontFamily: 'monospace',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        letterSpacing: '0.1em',
                        cursor: 'pointer',
                        textTransform: 'uppercase',
                        textAlign: 'left',
                      }}
                    >
                      {c.name}
                      <span style={{
                        display: 'block',
                        fontSize: '0.6rem',
                        fontWeight: 400,
                        opacity: 0.75,
                        marginTop: 2,
                        letterSpacing: '0.06em',
                      }}>
                        {c.sub}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <section>
            <h3 style={sectionTitle}>
              Hardware
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {hardwareOptions.map(h => {
                const active = hw.id === h.id;
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => onSelectHardware(h)}
                    style={{
                      padding: '12px 14px',
                      background: active ? '#1a1a28' : '#111',
                      color: active ? '#fff' : '#aaa',
                      border: `1px solid ${active ? '#3a3a55' : '#222'}`,
                      borderRadius: 8,
                      fontFamily: 'monospace',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      letterSpacing: '0.08em',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    {h.label}
                    <span style={{
                      display: 'block',
                      fontSize: '0.6rem',
                      fontWeight: 400,
                      opacity: 0.75,
                      marginTop: 2,
                      letterSpacing: '0.06em',
                    }}>
                      {h.display} · {h.deviceCode}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function RulerIcon() {
  return (
    <svg
      width="34"
      height="34"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      style={{ transform: 'rotate(90deg)', display: 'block' }}
    >
      <rect x="3" y="7.5" width="18" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M6.5 7.5v4M9.5 7.5v2.5M12.5 7.5v4M15.5 7.5v2.5M18.5 7.5v4"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** 2D mm callouts beside the PUK — does not affect PUK scale. Easy to remove. */
function DimensionOverlay({ bodyW, bodyH, mm }) {
  const [t, setT] = useState(0); // 0 → 1 animation progress

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const dur = 900;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - (1 - p) ** 3;
      setT(eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [mm.h, mm.w, mm.d]);

  const ink = '#2e2e34';
  const tickLen = 12;
  const rulerGap = 36; // space between chassis edge and ruler line
  const labelGap = 28; // extra space between ruler line and height text
  const hGrow = bodyH * t;
  const wGrow = bodyW * t;
  const shownH = (mm.h * t).toFixed(1);
  const shownW = (mm.w * t).toFixed(1);
  const shownD = (mm.d * t).toFixed(t >= 1 ? 0 : 1);
  const hLineX = -rulerGap;
  const wLineY = bodyH + rulerGap;

  const labelStyle = {
    position: 'absolute',
    fontFamily: 'monospace',
    fontSize: 18,
    fontWeight: 700,
    letterSpacing: '0.03em',
    color: ink,
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
    opacity: Math.min(1, t * 1.4),
  };
  const line = (extra) => ({
    position: 'absolute',
    background: ink,
    pointerEvents: 'none',
    ...extra,
  });

  return (
    <div
      aria-hidden
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 4,
        pointerEvents: 'none',
        overflow: 'visible',
      }}
    >
      {/* Height — left of chassis, expands downward */}
      <div style={line({
        left: hLineX,
        top: 0,
        width: 2,
        height: hGrow,
      })} />
      <div style={line({
        left: hLineX - tickLen / 2,
        top: 0,
        width: tickLen,
        height: 2,
        opacity: t > 0.02 ? 1 : 0,
      })} />
      <div style={line({
        left: hLineX - tickLen / 2,
        top: hGrow,
        width: tickLen,
        height: 2,
        opacity: t > 0.05 ? 1 : 0,
      })} />
      <div style={{
        ...labelStyle,
        left: hLineX - labelGap,
        top: hGrow / 2,
        transform: 'translate(-50%, -50%) rotate(-90deg)',
        transformOrigin: 'center center',
      }}>
        {shownH} mm
      </div>

      {/* Width — below chassis, expands rightward */}
      <div style={line({
        left: 0,
        top: wLineY,
        width: wGrow,
        height: 2,
      })} />
      <div style={line({
        left: 0,
        top: wLineY - tickLen / 2,
        width: 2,
        height: tickLen,
        opacity: t > 0.02 ? 1 : 0,
      })} />
      <div style={line({
        left: wGrow,
        top: wLineY - tickLen / 2,
        width: 2,
        height: tickLen,
        opacity: t > 0.05 ? 1 : 0,
      })} />
      <div style={{
        ...labelStyle,
        left: wGrow / 2,
        top: wLineY + 18,
        transform: 'translateX(-50%)',
        fontSize: 20,
      }}>
        {shownW} mm
      </div>

      {/* Thickness — top-right of chassis (away from ruler icon mid-right) */}
      <div style={{
        ...labelStyle,
        left: bodyW + 14,
        top: 4,
        fontSize: 16,
        lineHeight: 1.35,
        opacity: Math.max(0, (t - 0.35) / 0.65),
      }}>
        <div style={{ opacity: 0.55, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
          Thick
        </div>
        {shownD} mm
      </div>
    </div>
  );
}

function PanelChassis({ hw }) {
  return (
    <div style={{
      position: 'absolute', inset: 0, zIndex: 0,
      borderRadius: hw.bodyR,
      background: 'linear-gradient(165deg, #121214 0%, #050506 40%, #000000 100%)',
      // Outer edge of the PUK — thin glossy rim on the chassis perimeter
      boxShadow: [
        'inset 0 0 0 2px #0a0a0c',
        'inset 0 0 0 3px rgba(255,255,255,0.12)',
        'inset 0 1px 0 rgba(255,255,255,0.16)',
        'inset 0 -1px 0 rgba(0,0,0,0.7)',
      ].join(', '),
    }}>
      <div style={{
        position: 'absolute',
        top: 6, left: 0, right: 0,
        textAlign: 'center',
        fontFamily: 'monospace',
        fontSize: 7,
        letterSpacing: '0.18em',
        color: '#3a3a40',
        pointerEvents: 'none',
      }}>
        {hw.shortLabel.toUpperCase()}
      </div>
      <div style={{
        position: 'absolute',
        bottom: 8, left: '50%', transform: 'translateX(-50%)',
        width: 38, height: 6, borderRadius: 3,
        background: '#030303',
        boxShadow: 'inset 0 0 0 1px #1c1c20',
      }} />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────
// Screen content router
// ─────────────────────────────────────────────────────────────────
function ScreenContent({
  state, campaign, tokenData, tokenUrl, timeLeft, errorMsg,
  formatTime, isExpiring, screenW, screenH, qrScale = 0.82,
  tapPending, menuOpen, activePanel,
  onOpenMenu, onCloseMenu, onOpenPanel, onClosePanel,
}) {
  // Menu and panels render as full-screen overlays on the AMOLED
  if (menuOpen && !activePanel) {
    return <MenuOverlay campaign={campaign} onClose={onCloseMenu} onOpenPanel={onOpenPanel} />;
  }
  if (activePanel === 'about') {
    return <AboutPanel campaign={campaign} onBack={onClosePanel} />;
  }
  if (activePanel === 'data') {
    return <DataPanel campaign={campaign} onBack={onClosePanel} />;
  }
  if (activePanel === 'settings') {
    return <SettingsPanel onBack={onClosePanel} />;
  }

  const base = {
    width: '100%', height: '100%',
    background: '#000',
    display: 'flex', flexDirection: 'column',
    alignItems: 'center', justifyContent: 'center',
    position: 'relative', overflow: 'hidden',
  };

  // ── IDLE — looping campaign slideshow ─────────────────
  if (state === STATE.IDLE) {
    return <IdleSlideshow campaign={campaign} tapPending={tapPending} />;
  }

  // ── GENERATING — firmware qrbuild wait ────────────────
  if (state === STATE.GENERATING) {
    return <QrbuildWait screenW={screenW} screenH={screenH} />;
  }

  // ── READY / SCANNED ───────────────────────────────────
  if (state === STATE.READY || state === STATE.SCANNED) {
    const isScanned = state === STATE.SCANNED;
    const qrSize    = Math.round(screenW * qrScale);
    const qrBg = campaign.qrBg;
    const qrFg = campaign.qrFgColor || (isScanned ? '#00c853' : '#000000');
    const qrPadBg = campaign.qrPadBg;
    const qrPadRadius = campaign.qrPadRadius || 0;
    const qrModuleBg = qrPadBg || (qrBg ? 'transparent' : (isScanned ? '#040d04' : '#ffffff'));

    return (
      <div style={{
        ...base,
        justifyContent: 'space-between',
        padding: qrBg ? 0 : '16px 0 32px',
        position: 'relative',
        overflow: 'hidden',
        animation: state === STATE.READY ? 'pukQrSoftIn 0.45s ease-out' : undefined,
      }}>
        {qrBg && (
          <img
            src={qrBg}
            alt=""
            style={{
              position: 'absolute', inset: 0,
              width: '100%', height: '100%',
              objectFit: 'cover',
              pointerEvents: 'none',
            }}
          />
        )}

        <style>{`
          @keyframes pukQrSoftIn {
            from { opacity: 0; }
            to { opacity: 1; }
          }
        `}</style>
        <div style={{ zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', width: '100%', height: '100%', padding: qrBg ? '16px 0 32px' : undefined }}>
        {!qrBg && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <div style={{
            width: 7, height: 7, borderRadius: '50%',
            background: isScanned ? '#ffab00' : campaign.color,
            boxShadow: `0 0 10px ${isScanned ? '#ffab0080' : campaign.color + '80'}`,
          }} />
          <span style={{
            fontFamily: 'monospace', fontSize: 8.5, letterSpacing: '0.18em',
            color: isScanned ? '#ffab00' : campaign.color,
          }}>
            {isScanned ? 'SCANNED' : 'SCAN TO PLAY'}
          </span>
        </div>
        )}

        <div style={{
          background: qrPadBg || (qrBg ? 'transparent' : (isScanned ? '#040d04' : '#fff')),
          borderRadius: qrPadBg ? qrPadRadius : (qrBg ? 0 : 14),
          padding: qrPadBg ? 10 : (qrBg ? 0 : 10),
          boxShadow: qrBg ? 'none' : (isScanned
            ? '0 0 0 2px #00c85380, 0 0 24px rgba(0,200,83,0.12)'
            : '0 0 40px rgba(255,255,255,0.14)'),
          position: 'relative',
          transition: 'all 0.35s ease',
          marginTop: qrBg ? 'auto' : undefined,
        }}>
          <QRCodeSVG
            value={tokenUrl || 'https://purerandom.io'}
            size={qrSize} level="M"
            bgColor={qrModuleBg}
            fgColor={qrFg}
          />
          {isScanned && (
            <div style={{
              position: 'absolute', inset: 0, borderRadius: qrBg ? 0 : 14,
              background: 'rgba(0,6,0,0.5)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <svg width="56" height="56" viewBox="0 0 56 56">
                <circle cx="28" cy="28" r="25" stroke="#00c853" strokeWidth="2" fill="none" />
                <polyline points="16,28 24,37 40,19" stroke="#00c853" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          )}
        </div>

        <div style={{ textAlign: 'center' }}>
          {!qrBg && (
          <div style={{ fontFamily: 'monospace', fontSize: 8.5, color: '#252525', letterSpacing: '0.1em', marginBottom: 8 }}>
            {tokenData?.token}
          </div>
          )}
          <div style={{
            fontFamily: 'monospace', fontSize: 26, fontWeight: 700, letterSpacing: '0.06em',
            color: isExpiring ? '#ff5252' : (isScanned ? '#ffab00' : (qrBg ? '#fff' : campaign.color)),
            textShadow: qrBg ? '0 1px 8px rgba(0,0,0,0.8)' : `0 0 24px ${isExpiring ? 'rgba(255,82,82,0.35)' : 'rgba(232,102,0,0.25)'}`,
          }}>
            {formatTime(timeLeft)}
          </div>
          {isScanned && !qrBg && (
            <div style={{ fontFamily: 'monospace', fontSize: 7, color: '#ffab0088', letterSpacing: '0.12em', marginTop: 6 }}>
              AWAITING CUSTOMER
            </div>
          )}
        </div>
        </div>

      </div>
    );
  }

  // ── REDEEMED ──────────────────────────────────────────
  if (state === STATE.REDEEMED) {
    return (
      <div style={{ ...base }}>
        <svg width="76" height="76" viewBox="0 0 76 76" style={{ marginBottom: 18 }}>
          <circle cx="38" cy="38" r="34" stroke="#00c853" strokeWidth="2.5" fill="none" />
          <polyline points="22,38 33,49 54,27" stroke="#00c853" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div style={{ fontFamily: 'monospace', fontSize: 12, letterSpacing: '0.2em', color: '#00c853', marginBottom: 6 }}>COMPLETE</div>
        <div style={{ fontFamily: 'monospace', fontSize: 7, color: '#1a1a1a', letterSpacing: '0.1em', marginTop: 28 }}>PRESS G FOR NEW TOKEN</div>
      </div>
    );
  }

  // ── EXPIRED ───────────────────────────────────────────
  if (state === STATE.EXPIRED) {
    return (
      <div style={{ ...base }}>
        <svg width="68" height="68" viewBox="0 0 68 68" style={{ marginBottom: 16 }}>
          <circle cx="34" cy="34" r="30" stroke="#ff5252" strokeWidth="2.5" fill="none" />
          <line x1="34" y1="16" x2="34" y2="36" stroke="#ff5252" strokeWidth="3" strokeLinecap="round" />
          <line x1="34" y1="36" x2="46" y2="36" stroke="#ff5252" strokeWidth="3" strokeLinecap="round" />
          <circle cx="34" cy="52" r="2.5" fill="#ff5252" />
        </svg>
        <div style={{ fontFamily: 'monospace', fontSize: 12, letterSpacing: '0.2em', color: '#ff5252', marginBottom: 6 }}>EXPIRED</div>
        <div style={{ fontFamily: 'monospace', fontSize: 7, color: '#1a1a1a', letterSpacing: '0.1em', marginTop: 28 }}>PRESS G TO REGENERATE</div>
      </div>
    );
  }

  // ── ERROR ─────────────────────────────────────────────
  if (state === STATE.ERROR) {
    return (
      <div style={{ ...base, padding: '0 22px' }}>
        <svg width="60" height="60" viewBox="0 0 60 60" style={{ marginBottom: 14 }}>
          <circle cx="30" cy="30" r="26" stroke="#ff5252" strokeWidth="2.5" fill="none" />
          <line x1="30" y1="16" x2="30" y2="36" stroke="#ff5252" strokeWidth="3" strokeLinecap="round" />
          <circle cx="30" cy="44" r="2.5" fill="#ff5252" />
        </svg>
        <div style={{ fontFamily: 'monospace', fontSize: 10, letterSpacing: '0.16em', color: '#ff5252', marginBottom: 12 }}>ERROR</div>
        <div style={{ fontFamily: 'monospace', fontSize: 7.5, color: '#242424', textAlign: 'center', lineHeight: 1.8 }}>
          {(errorMsg || '').slice(0, 50)}
        </div>
      </div>
    );
  }

  return null;
}

// ─────────────────────────────────────────────────────────────────
// GENERATING — firmware qrbuild preload (white + black Lottie remux)
// ─────────────────────────────────────────────────────────────────
function QrbuildWait({ screenW, screenH }) {
  const videoRef = useRef(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return undefined;
    el.currentTime = 0;
    const play = el.play();
    if (play && typeof play.catch === 'function') play.catch(() => {});
    return () => {
      try { el.pause(); } catch { /* ignore */ }
    };
  }, []);

  return (
    <div style={{
      width: '100%',
      height: '100%',
      background: '#ffffff',
      position: 'relative',
      overflow: 'hidden',
    }}>
      <video
        ref={videoRef}
        src={QRBUILD_SRC}
        muted
        playsInline
        preload="auto"
        // Play once, hold last frame (firmware play_retain)
        onEnded={(e) => {
          try {
            const v = e.currentTarget;
            v.pause();
            if (v.duration && Number.isFinite(v.duration)) {
              v.currentTime = Math.max(0, v.duration - 0.04);
            }
          } catch { /* ignore */ }
        }}
        style={{
          position: 'absolute',
          inset: 0,
          width: screenW ? '100%' : '100%',
          height: screenH ? '100%' : '100%',
          objectFit: 'cover',
          background: '#ffffff',
          pointerEvents: 'none',
        }}
      />
      <style>{`
        @keyframes pukQrSoftIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
      `}</style>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────
// IDLE — looping campaign slideshow
// ─────────────────────────────────────────────────────────────────
function IdleSlideshow({ campaign, tapPending }) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [fading, setFading] = useState(false);
  const [playingVideo, setPlayingVideo] = useState(
    () => Boolean(campaign.idleVideo && campaign.slides.length === 0),
  );
  const [videoFailed, setVideoFailed] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const videoRef = useRef(null);
  const idleVideo = campaign.idleVideo;
  const idleFallback = campaign.idleFallback;
  const idleVideoStart = campaign.idleVideoStart || 0;
  const idleVideoFit = campaign.idleVideoFit || 'cover';
  const idleVideoPosition = campaign.idleVideoPosition || 'center';
  const videoOnly = campaign.slides.length === 0;
  const showIdleVideo = Boolean(idleVideo && !videoFailed && (videoOnly || playingVideo));

  useEffect(() => {
    setSlideIdx(0);
    setVideoFailed(false);
    setVideoReady(false);
    setPlayingVideo(Boolean(idleVideo && videoOnly));
  }, [campaign, idleVideo, videoOnly]);

  useEffect(() => {
    if (showIdleVideo || videoOnly) return undefined;
    const t = setInterval(() => {
      setFading(true);
      setTimeout(() => {
        setSlideIdx((i) => {
          if (idleVideo && i >= campaign.slides.length - 1) {
            setPlayingVideo(true);
            return i;
          }
          return (i + 1) % campaign.slides.length;
        });
        setFading(false);
      }, 300);
    }, 3200);
    return () => clearInterval(t);
  }, [campaign, showIdleVideo, videoOnly, idleVideo]);

  const startIdleVideo = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (idleVideoStart > 0 && v.currentTime < idleVideoStart) {
      v.currentTime = idleVideoStart;
    }
    v.play()
      .then(() => setVideoReady(true))
      .catch(() => setVideoFailed(true));
  }, [idleVideoStart]);

  useEffect(() => {
    if (!showIdleVideo) return;
    startIdleVideo();
  }, [showIdleVideo, idleVideo, startIdleVideo]);

  const hint = (
    <div style={{ zIndex: 2, textAlign: 'center' }}>
      <div style={{
        fontFamily: 'monospace', fontSize: 7.5, letterSpacing: '0.1em',
        color: tapPending ? campaign.color : 'rgba(255,255,255,0.2)',
        transition: 'color 0.15s ease',
      }}>
        {tapPending ? 'TAP AGAIN TO ISSUE' : 'DOUBLE TAP TO ISSUE QR'}
      </div>
    </div>
  );

  const swipeHint = (
    <div style={{
      position: 'absolute', bottom: 7, left: '50%',
      transform: 'translateX(-50%)',
      opacity: 0.25, pointerEvents: 'none', zIndex: 2,
      animation: 'swipeHint 2s ease-in-out infinite',
    }}>
      <svg width="14" height="9" viewBox="0 0 14 9">
        <polyline points="1,8 7,1 13,8" stroke="#fff" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );

  if (showIdleVideo) {
    return (
      <div style={{
        width: '100%', height: '100%',
        background: '#000',
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'flex-end',
        padding: '20px 0 14px',
        position: 'relative', overflow: 'hidden',
      }}>
        {idleFallback && (
          <img
            src={idleFallback}
            alt=""
            style={{
              position: 'absolute', inset: 0,
              width: '100%', height: '100%',
              objectFit: 'cover',
              pointerEvents: 'none',
              opacity: videoReady ? 0 : 1,
              transition: 'opacity 0.4s ease',
            }}
          />
        )}
        <video
          ref={videoRef}
          src={idleVideo}
          poster={idleFallback || undefined}
          autoPlay
          muted
          playsInline
          preload="auto"
          loop={videoOnly}
          onLoadedMetadata={startIdleVideo}
          onCanPlay={startIdleVideo}
          onPlaying={() => setVideoReady(true)}
          onError={() => setVideoFailed(true)}
          onEnded={() => {
            if (videoOnly) {
              const v = videoRef.current;
              if (v && idleVideoStart > 0) v.currentTime = idleVideoStart;
              v?.play().catch(() => setVideoFailed(true));
              return;
            }
            setPlayingVideo(false);
            setVideoReady(false);
            setSlideIdx(0);
          }}
          style={{
            position: 'absolute', inset: 0,
            width: '100%', height: '100%',
            objectFit: idleVideoFit,
            objectPosition: idleVideoPosition,
            background: '#0EB251',
            pointerEvents: 'none',
            zIndex: 1,
          }}
        />
        {hint}
        {swipeHint}
        <style>{`
          @keyframes swipeHint {
            0%, 100% { transform: translateX(-50%) translateY(0); opacity: 0.18; }
            50%       { transform: translateX(-50%) translateY(-4px); opacity: 0.35; }
          }
        `}</style>
      </div>
    );
  }

  const slide = campaign.slides[slideIdx];

  if (!slide) {
    if (idleFallback) {
      return (
        <div style={{
          width: '100%', height: '100%',
          background: '#000',
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'flex-end',
          padding: '20px 0 14px',
          position: 'relative', overflow: 'hidden',
        }}>
          <img
            src={idleFallback}
            alt=""
            style={{
              position: 'absolute', inset: 0,
              width: '100%', height: '100%',
              objectFit: 'cover',
              pointerEvents: 'none',
            }}
          />
          {hint}
          {swipeHint}
        </div>
      );
    }
    return (
      <div style={{
        width: '100%', height: '100%',
        background: '#000',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {hint}
      </div>
    );
  }

  return (
    <div style={{
      width: '100%', height: '100%',
      background: '#000',
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'space-between',
      padding: '20px 0 14px',
      position: 'relative', overflow: 'hidden',
    }}>
      {/* Background: image if available, else dot grid */}
      {slide.src ? (
        <img
          src={slide.src}
          alt=""
          style={{
            position: 'absolute', inset: 0,
            width: '100%', height: '100%',
            objectFit: 'cover',
            opacity: fading ? 0 : 1,
            transition: 'opacity 0.35s ease',
            pointerEvents: 'none',
          }}
        />
      ) : (
        <div style={{
          position: 'absolute', inset: 0,
          backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.025) 1px, transparent 1px)',
          backgroundSize: '14px 14px',
          pointerEvents: 'none',
        }} />
      )}

      {/* Dark scrim so text stays readable over images */}
      <div style={{
        position: 'absolute', inset: 0,
        background: 'linear-gradient(180deg, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0.1) 40%, rgba(0,0,0,0.6) 100%)',
        pointerEvents: 'none',
        zIndex: 1,
      }} />

      {/* Slide text — only shown when no image, or as caption overlay */}
      {!slide.src && (
        <div style={{
          zIndex: 2, textAlign: 'center', padding: '0 16px',
          opacity: fading ? 0 : 1,
          transform: fading ? 'translateY(6px)' : 'translateY(0)',
          transition: 'opacity 0.3s ease, transform 0.3s ease',
        }}>
          <div style={{ fontFamily: 'monospace', fontSize: 24, fontWeight: 700, letterSpacing: '0.06em', color: '#fff', marginBottom: 10 }}>
            {slide.headline}
          </div>
          <div style={{ fontFamily: 'monospace', fontSize: 8.5, color: '#383838', letterSpacing: '0.12em' }}>
            {slide.sub}
          </div>
        </div>
      )}

      {/* Double-tap hint */}
      {hint}

      {/* Swipe-up arrow */}
      {swipeHint}

      <style>{`
        @keyframes swipeHint {
          0%, 100% { transform: translateX(-50%) translateY(0); opacity: 0.18; }
          50%       { transform: translateX(-50%) translateY(-4px); opacity: 0.35; }
        }
      `}</style>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────
// Menu overlay (swipe-up panel)
// ─────────────────────────────────────────────────────────────────
function MenuOverlay({ campaign, onClose, onOpenPanel }) {
  const items = [
    {
      id: 'about', label: 'ABOUT', sub: 'Campaign FAQ & info',
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.5" />
          <line x1="12" y1="11" x2="12" y2="17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="12" cy="7.5" r="1" fill="currentColor" />
        </svg>
      ),
    },
    {
      id: 'data', label: 'DATA', sub: 'Tokens issued this campaign',
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <rect x="3"  y="13" width="4" height="8" rx="1" stroke="currentColor" strokeWidth="1.5" />
          <rect x="10" y="8"  width="4" height="13" rx="1" stroke="currentColor" strokeWidth="1.5" />
          <rect x="17" y="3"  width="4" height="18" rx="1" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      ),
    },
    {
      id: 'settings', label: 'SETTINGS', sub: 'Device configuration',
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.5" />
          <path d="M12 2v2M12 20v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M2 12h2M20 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      ),
    },
  ];

  return (
    <div style={{
      width: '100%', height: '100%',
      background: '#030303',
      display: 'flex', flexDirection: 'column',
      position: 'relative', overflow: 'hidden',
    }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '14px 28px 10px 28px',
        borderBottom: '1px solid #0f0f0f',
        flexShrink: 0,
      }}>
        <span style={{ fontFamily: 'monospace', fontSize: 8, letterSpacing: '0.22em', color: campaign.color }}>
          MENU
        </span>
        <button
          onClick={onClose}
          style={{
            background: '#1a1a1a', border: 'none', cursor: 'pointer',
            color: '#888', fontSize: 22, lineHeight: 1,
            width: 44, height: 44,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            borderRadius: 10, fontFamily: 'monospace',
          }}
        >
          ×
        </button>
      </div>

      {/* Menu items */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '6px 10px', gap: 8 }}>
        {items.map(item => (
          <button
            key={item.id}
            onClick={() => onOpenPanel(item.id)}
            style={{
              display: 'flex', alignItems: 'center', gap: 14,
              padding: '14px 14px',
              background: '#080808',
              border: '1px solid #141414',
              borderRadius: 10,
              cursor: 'pointer',
              width: '100%',
              textAlign: 'left',
            }}
          >
            <div style={{ color: campaign.color, flexShrink: 0 }}>{item.icon}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: 'monospace', fontSize: 11, fontWeight: 700, letterSpacing: '0.14em', color: '#bbb', marginBottom: 3 }}>
                {item.label}
              </div>
              <div style={{ fontFamily: 'monospace', fontSize: 7, color: '#2e2e2e', letterSpacing: '0.06em' }}>
                {item.sub}
              </div>
            </div>
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" style={{ color: '#1e1e1e', flexShrink: 0 }}>
              <polyline points="3,1 7,5 3,9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        ))}
      </div>

      {/* Swipe-down hint */}
      <div style={{ textAlign: 'center', paddingBottom: 12, opacity: 0.15, flexShrink: 0 }}>
        <svg width="14" height="9" viewBox="0 0 14 9">
          <polyline points="1,1 7,8 13,1" stroke="#fff" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────
// About panel — scrollable campaign FAQ
// ─────────────────────────────────────────────────────────────────
function AboutPanel({ campaign, onBack }) {
  return (
    <div style={{ width: '100%', height: '100%', background: '#000', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <PanelHeader label="ABOUT" color={campaign.color} onBack={onBack} />
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 14px', WebkitOverflowScrolling: 'touch' }}>
        <div style={{ fontFamily: 'monospace', fontSize: 12, fontWeight: 700, color: '#ddd', letterSpacing: '0.08em', marginBottom: 16 }}>
          {campaign.name}
        </div>
        {campaign.faq.map((item, i) => (
          <div key={i} style={{ marginBottom: 18 }}>
            <div style={{ fontSize: 9, letterSpacing: '0.14em', color: campaign.color, fontFamily: 'monospace', marginBottom: 6, textTransform: 'uppercase' }}>
              {item.q}
            </div>
            <div style={{ fontSize: 10, color: '#555', fontFamily: 'monospace', lineHeight: 1.7, letterSpacing: '0.02em' }}>
              {item.a}
            </div>
          </div>
        ))}
        <div style={{ height: 16 }} />
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────
// Data panel — token stats
// ─────────────────────────────────────────────────────────────────
function DataPanel({ campaign, onBack }) {
  const [stats, setStats] = useState(null);

  const rows = [
    { label: 'ISSUED', value: 10 },
    { label: 'PLAYED', value: 8 },
    { label: 'WON',    value: 3 },
  ];

  return (
    <div style={{ width: '100%', height: '100%', background: '#000', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <PanelHeader label="DATA" color={campaign.color} onBack={onBack} />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '12px 28px', gap: 10 }}>
        {rows.map(row => (
          <div key={row.label} style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '12px 14px',
            background: '#060606',
            border: '1px solid #111',
            borderRadius: 9,
          }}>
            <span style={{ fontFamily: 'monospace', fontSize: 11, color: '#555', letterSpacing: '0.14em' }}>{row.label}</span>
            <span style={{ fontFamily: 'monospace', fontSize: 32, fontWeight: 700, color: campaign.color }}>{row.value}</span>
          </div>
        ))}
        <div style={{ fontFamily: 'monospace', fontSize: 6.5, color: '#141414', letterSpacing: '0.08em', textAlign: 'center', marginTop: 4 }}>
          {campaign.name} &middot; DEMO-001 &middot; ALL TIME
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────
// Settings panel — placeholder
// ─────────────────────────────────────────────────────────────────
function SettingsPanel({ onBack }) {
  return (
    <div style={{ width: '100%', height: '100%', background: '#000', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <PanelHeader label="SETTINGS" color="#333" onBack={onBack} />
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontFamily: 'monospace', fontSize: 8, color: '#1a1a1a', letterSpacing: '0.16em' }}>DEMO MODE ACTIVE</div>
        <div style={{ fontFamily: 'monospace', fontSize: 7, color: '#111', letterSpacing: '0.08em' }}>Settings not available</div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────
// Shared panel header
// ─────────────────────────────────────────────────────────────────
function PanelHeader({ label, color, onBack }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '10px 20px 10px 28px',
      borderBottom: '1px solid #111',
      flexShrink: 0,
    }}>
      <span style={{ fontFamily: 'monospace', fontSize: 8.5, letterSpacing: '0.2em', color }}>{label}</span>
      <button
        onClick={onBack}
        style={{
          background: '#1a1a1a', border: 'none', cursor: 'pointer',
          color: '#888', fontSize: 22, lineHeight: 1,
          width: 44, height: 44,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          borderRadius: 10, fontFamily: 'monospace',
        }}
      >
        ‹
      </button>
    </div>
  );
}
