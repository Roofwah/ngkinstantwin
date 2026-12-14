import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { validateToken, submitTokenClaim } from '../api';
import { getInstantWinTheme } from '../config/instantWinThemes';
import InstantWinForm from '../components/InstantWinForm';
import FordEntryForm from '../components/FordEntryForm';
import PolarisEntryForm from '../components/PolarisEntryForm';
import AudiEntryForm from '../components/AudiEntryForm';
import CastrolEntryForm from '../components/CastrolEntryForm';
import HankookEntryForm from '../components/HankookEntryForm';
import TacoBellEntryForm from '../components/TacoBellEntryForm';
import GuinnessEntryForm from '../components/GuinnessEntryForm';
import CoopersEntryForm from '../components/CoopersEntryForm';
import LovesEntryForm from '../components/LovesEntryForm';
import HokaEntryForm from '../components/HokaEntryForm';
import NiterraCrosswordEntryForm from '../components/NiterraCrosswordEntryForm';
import { FORD_CAMPAIGN_ID } from '../campaigns/ford';
import { POLARIS_CAMPAIGN_ID } from '../campaigns/polaris';
import { AUDI_CAMPAIGN_ID } from '../campaigns/audi';
import { CASTROL_CAMPAIGN_ID } from '../campaigns/castrol';
import { HANKOOK_CAMPAIGN_ID } from '../campaigns/hankook';
import { TACO_BELL_CAMPAIGN_ID } from '../campaigns/tacoBell';
import { MONSTER_CAMPAIGN_ID } from '../campaigns/monster';
import { GUINNESS_CAMPAIGN_ID } from '../campaigns/guinness';
import { COOPERS_CAMPAIGN_ID } from '../campaigns/coopers';
import { LOVES_CAMPAIGN_ID } from '../campaigns/loves';
import { HOKA_CAMPAIGN_ID } from '../campaigns/hokaCotswold';
import { NITERRA_CAMPAIGN_ID } from '../campaigns/niterraRepco';
import '../campaigns/ford.css';
import '../campaigns/polaris.css';
import '../campaigns/castrol.css';
import '../campaigns/hankook.css';
import '../campaigns/tacoBell.css';
import '../campaigns/guinness.css';
import '../campaigns/coopers.css';
import '../campaigns/loves.css';
import '../campaigns/niterra-repco.css';
import '../campaigns/hoka.css';

const STEPS = { LOADING: 0, INVALID: 1 };

export default function TokenLanding() {
  const { token } = useParams();
  const navigate = useNavigate();

  const [step, setStep] = useState(STEPS.LOADING);
  const [tokenData, setTokenData] = useState(null);
  const [error, setError] = useState('');
  const [timeLeft, setTimeLeft] = useState(null);
  const timerRef = useRef(null);

  useEffect(() => {
    validateToken(token)
      .then(data => {
        setTokenData(data);
        startCountdown(new Date(data.expiresAt).getTime());
      })
      .catch(err => {
        setError(err.message);
        setStep(STEPS.INVALID);
      });
    return () => clearInterval(timerRef.current);
  }, [token]);

  function startCountdown(expiresAt) {
    timerRef.current = setInterval(() => {
      const remaining = Math.max(0, expiresAt - Date.now());
      setTimeLeft(remaining);
      if (remaining === 0) clearInterval(timerRef.current);
    }, 1000);
  }

  function formatTime(ms) {
    if (ms === null) return '--:--';
    const s = Math.floor(ms / 1000);
    const m = Math.floor(s / 60);
    return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  async function handleComplete(receiptPayload) {
    const outcome = await submitTokenClaim({
      tokenId: tokenData.tokenId,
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
      contractNumber: receiptPayload.contractNumber,
      receiptSource: receiptPayload.receiptSource,
      verificationMethod: receiptPayload.verificationMethod,
      receiptFile: receiptPayload.receiptFile,
      postcode: receiptPayload.postcode,
    });
    const branded = [
      FORD_CAMPAIGN_ID,
      POLARIS_CAMPAIGN_ID,
      AUDI_CAMPAIGN_ID,
      CASTROL_CAMPAIGN_ID,
      HANKOOK_CAMPAIGN_ID,
      TACO_BELL_CAMPAIGN_ID,
      GUINNESS_CAMPAIGN_ID,
      COOPERS_CAMPAIGN_ID,
      HOKA_CAMPAIGN_ID,
      NITERRA_CAMPAIGN_ID,
    ].includes(tokenData.campaign?.id);
    if (!branded && outcome?.fulfilmentToken) {
      navigate(`/win/${outcome.fulfilmentToken}`);
    } else if (!branded) {
      navigate(`/scratch/${outcome.claimId}`);
    }
    return outcome;
  }

  if (step === STEPS.LOADING && !tokenData) {
    return (
      <div className="page" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <span className="spinner" style={{ width: 40, height: 40, borderWidth: 3 }} />
      </div>
    );
  }

  if (step === STEPS.INVALID || !tokenData) {
    return (
      <div className="page">
        <header className="topbar" style={{ justifyContent: 'center' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-3)', letterSpacing: '0.08em' }}>POWERED BY PURERANDOM™</span>
        </header>
        <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <div className="container">
            <div className="card" style={{ textAlign: 'center' }}>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', fontWeight: 700, color: 'var(--red)', marginBottom: 12 }}>!</div>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.4rem', marginBottom: 8 }}>Token Invalid</h2>
              <p style={{ color: 'var(--text-2)', fontSize: '0.9rem' }}>{error || 'This token is not valid.'}</p>
              <p style={{ color: 'var(--text-3)', fontSize: '0.95rem', marginTop: 12 }}>Ask the store staff to generate a new token.</p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const brands = tokenData?.campaign?.config?.eligibleBrands?.length
    ? tokenData.campaign.config.eligibleBrands
    : ['NGK', 'NTK', 'KYB'];
  const campaignId = tokenData.campaign?.id;

  if (campaignId === FORD_CAMPAIGN_ID) {
    return (
      <FordEntryForm
        campaign={tokenData.campaign}
        vehicles={brands}
        onComplete={handleComplete}
      />
    );
  }
  if (campaignId === POLARIS_CAMPAIGN_ID) {
    return (
      <PolarisEntryForm
        campaign={tokenData.campaign}
        models={brands}
        onComplete={handleComplete}
      />
    );
  }
  if (campaignId === AUDI_CAMPAIGN_ID) {
    return (
      <AudiEntryForm
        campaign={tokenData.campaign}
        models={brands}
        onComplete={handleComplete}
      />
    );
  }
  if (campaignId === CASTROL_CAMPAIGN_ID) {
    return <CastrolEntryForm campaign={tokenData.campaign} onComplete={handleComplete} />;
  }
  if (campaignId === HANKOOK_CAMPAIGN_ID) {
    return <HankookEntryForm campaign={tokenData.campaign} onComplete={handleComplete} />;
  }
  if (campaignId === TACO_BELL_CAMPAIGN_ID || campaignId === MONSTER_CAMPAIGN_ID) {
    return <TacoBellEntryForm campaign={tokenData.campaign} onComplete={handleComplete} />;
  }
  if (campaignId === GUINNESS_CAMPAIGN_ID) {
    return <GuinnessEntryForm campaign={tokenData.campaign} onComplete={handleComplete} />;
  }
  if (campaignId === COOPERS_CAMPAIGN_ID) {
    return <CoopersEntryForm campaign={tokenData.campaign} onComplete={handleComplete} />;
  }
  if (campaignId === LOVES_CAMPAIGN_ID) {
    return <LovesEntryForm campaign={tokenData.campaign} onComplete={handleComplete} />;
  }
  if (campaignId === HOKA_CAMPAIGN_ID) {
    return (
      <HokaEntryForm
        campaign={tokenData.campaign}
        device={tokenData.device}
        brands={brands}
        onComplete={handleComplete}
      />
    );
  }
  if (campaignId === NITERRA_CAMPAIGN_ID) {
    return (
      <NiterraCrosswordEntryForm
        campaign={tokenData.campaign}
        device={tokenData.device}
        brands={brands}
        onComplete={handleComplete}
      />
    );
  }

  const theme = getInstantWinTheme('v1', tokenData.campaign);

  return (
    <InstantWinForm
      theme={theme}
      campaign={tokenData.campaign}
      device={tokenData.device}
      brands={brands}
      showTokenBar
      token={token}
      timeLeft={timeLeft}
      formatTime={formatTime}
      onComplete={handleComplete}
    />
  );
}
