import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams, Navigate } from 'react-router-dom';
import { getDeviceConfig, submitDirectClaim, setDemoCampaign, postLabEvent } from '../api';
import { getInstantWinTheme } from '../config/instantWinThemes';
import InstantWinForm from '../components/InstantWinForm';
import { isHokaCampaign } from '../campaigns/hokaCotswold';
import { NITERRA_CAMPAIGN_ID } from '../campaigns/niterraRepco';
import { FORD_CAMPAIGN_ID } from '../campaigns/ford';
import { CASTROL_CAMPAIGN_ID } from '../campaigns/castrol';
import { HANKOOK_CAMPAIGN_ID } from '../campaigns/hankook';
import { TACO_BELL_CAMPAIGN_ID } from '../campaigns/tacoBell';
import { MONSTER_CAMPAIGN_ID } from '../campaigns/monster';
import { GUINNESS_CAMPAIGN_ID } from '../campaigns/guinness';
import { COOPERS_CAMPAIGN_ID } from '../campaigns/coopers';
import { LOVES_CAMPAIGN_ID } from '../campaigns/loves';
import { POLARIS_CAMPAIGN_ID } from '../campaigns/polaris';

const DEFAULT_DEVICE = 'PR-DEMO-001';

/** Token-free instant win — same form as /t/:token but opens directly. */
export default function InstantWinDirect() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const deviceCode = searchParams.get('device') || DEFAULT_DEVICE;
  const labSession = searchParams.get('labSession');
  const campaignParam = searchParams.get('campaign');
  const entryNotified = useRef(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [config, setConfig] = useState(null);

  useEffect(() => {
    if (campaignParam) {
      setDemoCampaign(campaignParam).catch(() => {});
    }
  }, [campaignParam]);

  useEffect(() => {
    if (!labSession || entryNotified.current) return;
    entryNotified.current = true;
    postLabEvent(labSession, 'entry_opened').catch(() => {});
  }, [labSession]);

  useEffect(() => {
    if (campaignParam === NITERRA_CAMPAIGN_ID || campaignParam === FORD_CAMPAIGN_ID
      || campaignParam === CASTROL_CAMPAIGN_ID || campaignParam === HANKOOK_CAMPAIGN_ID
      || campaignParam === TACO_BELL_CAMPAIGN_ID || campaignParam === MONSTER_CAMPAIGN_ID
      || campaignParam === GUINNESS_CAMPAIGN_ID || campaignParam === COOPERS_CAMPAIGN_ID
      || campaignParam === LOVES_CAMPAIGN_ID
      || campaignParam === POLARIS_CAMPAIGN_ID) return;
    getDeviceConfig(deviceCode)
      .then(data => {
        setConfig(data);
        setLoading(false);
      })
      .catch(err => {
        setError(err.message || 'Could not load campaign');
        setLoading(false);
      });
  }, [deviceCode, campaignParam]);

  if (campaignParam === NITERRA_CAMPAIGN_ID) {
    const qs = new URLSearchParams();
    if (deviceCode !== DEFAULT_DEVICE) qs.set('device', deviceCode);
    if (labSession) qs.set('labSession', labSession);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return <Navigate to={`/enter/repco${suffix}`} replace />;
  }

  if (campaignParam === FORD_CAMPAIGN_ID) {
    const qs = new URLSearchParams();
    if (deviceCode !== DEFAULT_DEVICE) qs.set('device', deviceCode);
    if (labSession) qs.set('labSession', labSession);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return <Navigate to={`/enter/ford${suffix}`} replace />;
  }

  if (campaignParam === POLARIS_CAMPAIGN_ID) {
    const qs = new URLSearchParams();
    if (deviceCode !== DEFAULT_DEVICE) qs.set('device', deviceCode);
    if (labSession) qs.set('labSession', labSession);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return <Navigate to={`/enter/polaris${suffix}`} replace />;
  }

  if (campaignParam === CASTROL_CAMPAIGN_ID) {
    const qs = new URLSearchParams();
    if (deviceCode !== DEFAULT_DEVICE) qs.set('device', deviceCode);
    if (labSession) qs.set('labSession', labSession);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return <Navigate to={`/enter/castrol${suffix}`} replace />;
  }

  if (campaignParam === HANKOOK_CAMPAIGN_ID) {
    const qs = new URLSearchParams();
    if (deviceCode !== DEFAULT_DEVICE) qs.set('device', deviceCode);
    if (labSession) qs.set('labSession', labSession);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return <Navigate to={`/enter/hankook${suffix}`} replace />;
  }

  if (campaignParam === MONSTER_CAMPAIGN_ID) {
    const qs = new URLSearchParams();
    if (deviceCode !== DEFAULT_DEVICE) qs.set('device', deviceCode);
    if (labSession) qs.set('labSession', labSession);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return <Navigate to={`/enter/monster${suffix}`} replace />;
  }

  if (campaignParam === TACO_BELL_CAMPAIGN_ID) {
    const qs = new URLSearchParams();
    if (deviceCode !== DEFAULT_DEVICE) qs.set('device', deviceCode);
    if (labSession) qs.set('labSession', labSession);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return <Navigate to={`/enter/taco-bell${suffix}`} replace />;
  }

  if (campaignParam === GUINNESS_CAMPAIGN_ID) {
    const qs = new URLSearchParams();
    if (deviceCode !== DEFAULT_DEVICE) qs.set('device', deviceCode);
    if (labSession) qs.set('labSession', labSession);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return <Navigate to={`/enter/guinness${suffix}`} replace />;
  }

  if (campaignParam === COOPERS_CAMPAIGN_ID) {
    const qs = new URLSearchParams();
    if (deviceCode !== DEFAULT_DEVICE) qs.set('device', deviceCode);
    if (labSession) qs.set('labSession', labSession);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return <Navigate to={`/enter/coopers${suffix}`} replace />;
  }

  if (campaignParam === LOVES_CAMPAIGN_ID) {
    const qs = new URLSearchParams();
    if (deviceCode !== DEFAULT_DEVICE) qs.set('device', deviceCode);
    if (labSession) qs.set('labSession', labSession);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return <Navigate to={`/enter/loves${suffix}`} replace />;
  }

  async function handleComplete(receiptPayload) {
    const qs = labSession ? `?labSession=${encodeURIComponent(labSession)}` : '';
    const outcome = await submitDirectClaim({
      deviceCode,
      campaignId: campaignParam || config?.campaign?.id,
      labSessionId: labSession,
      customerName: receiptPayload.customerName,
      mobile: receiptPayload.mobile,
      invoiceNumber: receiptPayload.invoiceNumber,
      purchaseDate: receiptPayload.purchaseDate,
      purchaseTime: receiptPayload.purchaseTime,
      storeCode: receiptPayload.storeCode,
      storeName: receiptPayload.storeName,
      productDescription: receiptPayload.productDescription,
      selectedBrand: receiptPayload.selectedBrand,
      spendAmount: receiptPayload.spendAmount,
      receiptSource: receiptPayload.receiptSource,
      verificationMethod: receiptPayload.verificationMethod,
      receiptFile: receiptPayload.receiptFile,
      postcode: receiptPayload.postcode,
    });
    if (isHokaCampaign(config?.campaign)) return outcome;
    navigate(`/scratch/${outcome.claimId}${qs}`);
  }

  if (loading) {
    return (
      <div className="page" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <span className="spinner" style={{ width: 40, height: 40, borderWidth: 3 }} />
      </div>
    );
  }

  if (error || !config?.campaign) {
    return (
      <div className="page">
        <header className="topbar" style={{ justifyContent: 'center' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-3)', letterSpacing: '0.08em' }}>POWERED BY PURERANDOM™</span>
        </header>
        <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <div className="container">
            <div className="card" style={{ textAlign: 'center' }}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.4rem', marginBottom: 8 }}>Unavailable</h2>
              <p style={{ color: 'var(--text-2)' }}>{error || 'No active campaign.'}</p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const brands = config.campaign.config?.eligibleBrands?.length
    ? config.campaign.config.eligibleBrands
    : ['NGK', 'NTK', 'KYB'];

  const theme = getInstantWinTheme('v1', config.campaign);
  const campaignArt = config.campaign.config?.landingHeroUrl || '/instant-win/bg.png';

  return (
    <InstantWinForm
      theme={theme}
      campaign={config.campaign}
      device={config.device}
      brands={brands}
      showTokenBar={false}
      campaignLayout
      campaignArtSrc={campaignArt}
      labSessionId={labSession}
      onComplete={handleComplete}
    />
  );
}
