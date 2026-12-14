const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');

const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, '../data/instant-win.db');

const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS campaigns (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    brand TEXT NOT NULL,
    tagline TEXT NOT NULL,
    mechanic TEXT NOT NULL,
    startDate TEXT NOT NULL,
    endDate TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active'
  );

  CREATE TABLE IF NOT EXISTS devices (
    id TEXT PRIMARY KEY,
    deviceCode TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    retailer TEXT NOT NULL,
    storeName TEXT NOT NULL,
    storeCode TEXT NOT NULL,
    campaignId TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    locationLabel TEXT,
    createdAt INTEGER NOT NULL,
    updatedAt INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS issued_tokens (
    id TEXT PRIMARY KEY,
    token TEXT NOT NULL UNIQUE,
    tokenHash TEXT NOT NULL,
    campaignId TEXT NOT NULL,
    deviceId TEXT NOT NULL,
    storeCode TEXT NOT NULL,
    issuedAt INTEGER NOT NULL,
    expiresAt INTEGER NOT NULL,
    scannedAt INTEGER,
    redeemedAt INTEGER,
    status TEXT NOT NULL DEFAULT 'issued',
    claimId TEXT,
    metadata TEXT
  );

  CREATE TABLE IF NOT EXISTS manifest (
    prizeId TEXT PRIMARY KEY,
    tier INTEGER NOT NULL,
    prizeName TEXT NOT NULL,
    value REAL NOT NULL,
    winningTimestamp INTEGER NOT NULL,
    winningWindowSeconds INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'AVAILABLE',
    assignedClaimId TEXT,
    seedHash TEXT NOT NULL,
    auditHash TEXT NOT NULL,
    createdAt INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS claims (
    claimId TEXT PRIMARY KEY,
    mobile TEXT NOT NULL,
    receiptNumber TEXT NOT NULL,
    receiptFilename TEXT,
    spendAmount REAL NOT NULL,
    selectedBrand TEXT NOT NULL,
    termsAccepted INTEGER NOT NULL DEFAULT 0,
    result TEXT NOT NULL DEFAULT 'NOT_WINNER',
    claimStatus TEXT NOT NULL DEFAULT 'CREATED',
    prizeId TEXT,
    prizeName TEXT,
    adminNote TEXT,
    ipAddress TEXT,
    createdAt INTEGER NOT NULL,
    revealedAt INTEGER,
    validatedAt INTEGER
  );

  CREATE TABLE IF NOT EXISTS audit_log (
    id TEXT PRIMARY KEY,
    timestamp INTEGER NOT NULL,
    action TEXT NOT NULL,
    claimId TEXT,
    prizeId TEXT,
    details TEXT,
    hash TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS demo_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

// Create indexes separately (IF NOT EXISTS guards prevent duplication errors)
try { db.exec('ALTER TABLE claims ADD COLUMN customerName TEXT'); } catch {}
try { db.exec('ALTER TABLE claims ADD COLUMN purchaseDate TEXT'); } catch {}
try { db.exec('ALTER TABLE claims ADD COLUMN storeCode TEXT'); } catch {}
try { db.exec('ALTER TABLE claims ADD COLUMN productSku TEXT'); } catch {}
try { db.exec('ALTER TABLE claims ADD COLUMN productDescription TEXT'); } catch {}
try { db.exec('ALTER TABLE claims ADD COLUMN receiptSource TEXT'); } catch {}
try { db.exec('ALTER TABLE claims ADD COLUMN verificationMethod TEXT'); } catch {}
try { db.exec('ALTER TABLE claims ADD COLUMN receiptValidationStatus TEXT'); } catch {}
try { db.exec('ALTER TABLE claims ADD COLUMN storeName TEXT'); } catch {}
try { db.exec('ALTER TABLE claims ADD COLUMN purchaseTime TEXT'); } catch {}
try { db.exec('ALTER TABLE claims ADD COLUMN campaignId TEXT'); } catch {}
try { db.exec('ALTER TABLE claims ADD COLUMN postcode TEXT'); } catch {}
try { db.exec('ALTER TABLE claims ADD COLUMN redemptionCode TEXT'); } catch {}
try { db.exec('ALTER TABLE claims ADD COLUMN redemptionStatus TEXT'); } catch {}
try { db.exec('ALTER TABLE claims ADD COLUMN fulfilledAt INTEGER'); } catch {}
try { db.exec('ALTER TABLE claims ADD COLUMN fulfilmentToken TEXT'); } catch {}
try { db.exec('ALTER TABLE claims ADD COLUMN winnerSmsStatus TEXT'); } catch {}
try { db.exec('ALTER TABLE claims ADD COLUMN winnerEmailStatus TEXT'); } catch {}
try { db.exec('ALTER TABLE claims ADD COLUMN fulfilledBy TEXT'); } catch {}
try { db.exec('ALTER TABLE claims ADD COLUMN redemptionExpiresAt INTEGER'); } catch {}
try { db.exec('ALTER TABLE claims ADD COLUMN redeemedAfterExpiry INTEGER'); } catch {}
try { db.exec('ALTER TABLE manifest ADD COLUMN campaignId TEXT'); } catch {}
try { db.exec('CREATE INDEX idx_manifest_campaign ON manifest(campaignId)'); } catch {}
try { db.exec('CREATE INDEX idx_claims_campaign ON claims(campaignId)'); } catch {}
try {
  db.prepare("UPDATE manifest SET campaignId = 'niterra-ngk-2026' WHERE campaignId IS NULL OR campaignId = ''").run();
} catch {}
try {
  db.prepare("UPDATE claims SET campaignId = 'niterra-ngk-2026' WHERE campaignId IS NULL OR campaignId = ''").run();
} catch {}
try { db.exec('CREATE UNIQUE INDEX idx_claims_redemption ON claims(redemptionCode)'); } catch {}
try { db.exec('CREATE UNIQUE INDEX idx_claims_fulfilment ON claims(fulfilmentToken)'); } catch {}
try { db.exec('CREATE UNIQUE INDEX idx_claims_receipt ON claims(receiptNumber)'); } catch {}
try { db.exec('CREATE INDEX idx_claims_mobile ON claims(mobile)'); } catch {}
try { db.exec('CREATE INDEX idx_claims_status ON claims(claimStatus)'); } catch {}
try { db.exec('CREATE INDEX idx_manifest_status ON manifest(status)'); } catch {}
try { db.exec('CREATE INDEX idx_manifest_ts ON manifest(winningTimestamp)'); } catch {}
try { db.exec('CREATE INDEX idx_audit_claimId ON audit_log(claimId)'); } catch {}
try { db.exec('CREATE INDEX idx_audit_ts ON audit_log(timestamp)'); } catch {}
try { db.exec('CREATE UNIQUE INDEX idx_devices_code ON devices(deviceCode)'); } catch {}
try { db.exec('CREATE UNIQUE INDEX idx_tokens_token ON issued_tokens(token)'); } catch {}
try { db.exec('CREATE INDEX idx_tokens_status ON issued_tokens(status)'); } catch {}
try { db.exec('ALTER TABLE campaigns ADD COLUMN config TEXT'); } catch {}

const { audiDemoPrizes } = require('./lib/audiCampaign');
const { fordDemoPrizes } = require('./lib/fordCampaign');
const { polarisDemoPrizes } = require('./lib/polarisCampaign');
const { castrolDemoPrizes } = require('./lib/castrolCampaign');
const { smirnoffDemoPrizes } = require('./lib/smirnoffCampaign');
const { tacoBellDemoPrizes } = require('./lib/tacoBellCampaign');
const { monsterDemoPrizes } = require('./lib/monsterCampaign');

const DEMO_CAMPAIGNS = [
  {
    id: 'niterra-ngk-2026',
    name: 'Niterra',
    brand: 'NGK / NTK / KYB',
    tagline: 'Buy any eligible NGK, NTK or KYB product and instantly win',
    mechanic: 'Spend $50+ on eligible NGK, NTK or KYB products',
    startDate: '2026-06-01',
    endDate: '2026-12-31',
    config: {
      themeColor: '#e86600',
      eligibleBrands: ['NGK', 'NTK', 'KYB'],
      formArtUrl: '/campaigns/niterra/iwbg.png',
      landingHeroUrl: '/campaigns/niterra/iwbg.png',
      idleVideoUrl: '/campaigns/niterra/ngk.mp4',
      qrBgUrl: '/campaigns/niterra/scan.jpg',
      demoControl: {
        enabled: true,
        winEvery: 1,
        sweepstakesOnLose: false,
        sweepstakesMessage: "You're not an instant winner this time. You've been automatically entered into the weekly prize draw.",
        claimOffset: 0,
        prizes: [
          { name: 'NGK Racing Cap', value: 35, qty: 24, image: '/campaigns/niterra/cap.png' },
          { name: 'KYB Workshop Cap', value: 35, qty: 24, image: '/campaigns/niterra/cap.png' },
        ],
      },
    },
  },
  {
    id: 'hoka-2026',
    name: 'HOKA Instant Win',
    brand: 'HOKA',
    tagline: 'Win your HOKA purchase back instantly',
    mechanic: 'Spend $50 or more on qualifying HOKA products at Cotswold Outdoor in one transaction',
    startDate: '2026-09-01',
    endDate: '2026-09-30',
    config: {
      themeColor: '#dfff00',
      labCampaignStats: {
        winningMoments: 280,
        claimed: 175,
        remaining: 94,
        unawarded: 11,
        unawardedNote: 'online draw',
      },
      schedule: {
        timezone: 'Europe/London',
        locale: 'en-GB',
        activationHours: { start: '08:00', end: '22:00' },
        days: [0, 1, 2, 3, 4, 5, 6],
      },
      entryVariant: 'hoka-cotswold',
      minSpend: 50,
      currency: 'AUD',
      eligibleBrands: ['HOKA Footwear', 'HOKA Apparel', 'HOKA Accessories'],
      heroImageUrl: '/campaigns/hoka/slide1.jpg',
      formArtUrl: '/campaigns/hoka/iwbg.jpg',
      retailer: 'Cotswold Outdoor',
      defaultStoreName: 'Cotswold Outdoor Birmingham',
      prizeByResult: {
        TIER_1_INSTANT_WIN: 'HOKA Crew Socks',
        TIER_2_PROVISIONAL_WIN: 'HOKA Run Cap',
        TIER_3_PROVISIONAL_WIN: 'HOKA Run Belt',
      },
      demoControl: {
        enabled: true,
        winEvery: 1,
        sweepstakesOnLose: true,
        sweepstakesMessage: "You're not an instant winner this time. You've been automatically entered into the sweepstakes prize draw.",
        claimOffset: 0,
        prizes: [
          { name: 'HOKA Crew Socks', value: 25, qty: 4, image: '/campaigns/hoka/socks.png' },
          { name: 'HOKA Run Cap', value: 35, qty: 4, image: '/campaigns/hoka/cap.png' },
          { name: 'HOKA Run Belt', value: 45, qty: 4, image: '/campaigns/hoka/belt.png' },
          { name: 'HOKA Race Sleeves', value: 40, qty: 4, image: '/campaigns/hoka/sleeves.png' },
          { name: '$50 Cotswold Outdoor Voucher', value: 50, qty: 4, image: '/campaigns/hoka/gift.png' },
        ],
      },
    },
  },
  {
    id: 'castrol-2026',
    name: 'Castrol Instant Win',
    brand: 'Castrol',
    tagline: 'Buy Castrol — every entry wins an instant prize',
    mechanic: 'Purchase participating Castrol motor oil and enter online',
    startDate: '2026-07-15',
    endDate: '2026-12-31',
    config: {
      themeColor: '#00a84a',
      entryVariant: 'castrol-instant-win',
      entryPath: '/enter/castrol',
      eligibleBrands: ['Castrol EDGE', 'Castrol GTX', 'Castrol Magnatec'],
      defaultStoreName: 'Castrol Instant Win',
      defaultStoreCode: 'castrol-demo',
      retailer: 'Castrol',
      formArtUrl: '/campaigns/castrol/bg.jpg',
      landingHeroUrl: '/campaigns/castrol/bg.jpg',
      qrBgUrl: '/campaigns/castrol/bg.jpg',
      demoControl: {
        enabled: true,
        winEvery: 1,
        sweepstakesOnLose: false,
        sweepstakesMessage: '',
        claimOffset: 0,
        prizes: castrolDemoPrizes(),
      },
    },
  },
  {
    id: 'cocacola-2026',
    name: 'Coca-Cola',
    brand: 'Coca-Cola',
    tagline: 'Refresh & Win',
    mechanic: 'Buy participating Coca-Cola products',
    startDate: '2026-08-01',
    endDate: '2026-09-30',
    config: { themeColor: '#E8112D', eligibleBrands: ['Coca-Cola', 'Diet Coke', 'Sprite'] },
  },
  {
    id: 'vb-2026',
    name: 'VB',
    brand: 'Victoria Bitter',
    tagline: 'Hard Earned Wins',
    mechanic: 'Buy participating VB products — 18+ only',
    startDate: '2026-09-01',
    endDate: '2026-11-30',
    config: { themeColor: '#C9A84C', eligibleBrands: ['VB', 'VB Gold', 'VB Raw'] },
  },
  {
    id: 'redbull-2026',
    name: 'Red Bull',
    brand: 'Red Bull',
    tagline: 'Gives You Wings — Instant Win',
    mechanic: 'Buy participating Red Bull products',
    startDate: '2026-06-01',
    endDate: '2026-12-31',
    config: { themeColor: '#003087', eligibleBrands: ['Red Bull', 'Red Bull Sugarfree', 'Red Bull Zero'] },
  },
  {
    id: 'ford-2026',
    name: 'Ford Display Lab',
    brand: 'Ford',
    tagline: 'Go Further — Instant Win',
    mechanic: 'Display lab — scan QR to enter the Ford instant win form',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    config: {
      themeColor: '#003478',
      entryVariant: 'ford-instant-win',
      entryPath: '/enter/ford',
      eligibleBrands: ['Ranger', 'Everest', 'Mustang', 'Bronco', 'Territory', 'F-150'],
      defaultStoreName: 'Ford Display Lab',
      formArtUrl: '/campaigns/ford/scan.jpg',
      landingHeroUrl: '/campaigns/ford/landing.jpg',
      idleVideoUrl: '/campaigns/ford/ford.mp4',
      idleFallbackUrl: '/campaigns/ford/landing.jpg',
      kineticLab: true,
      qrBgUrl: '/campaigns/ford/scan.jpg',
      qrPadBg: '#ffffff',
      demoControl: {
        enabled: true,
        winEvery: 1,
        sweepstakesOnLose: false,
        prizes: fordDemoPrizes(),
      },
    },
  },
  {
    id: 'audi-2026',
    name: 'Audi Instant Win',
    brand: 'Audi',
    tagline: 'Enter for your chance to win instantly',
    mechanic: 'Qualifying Audi purchase at participating dealers',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    config: {
      themeColor: '#bb0a30',
      entryVariant: 'audi-instant-win',
      entryPath: '/enter/audi-instant-win',
      eligibleBrands: ['A3', 'A4', 'A5', 'A6', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7', 'Q8', 'Q9'],
      formArtUrl: '/campaigns/audi/iwbg.png',
      idleVideoUrl: '/campaigns/audi/audi.mp4',
      idleFallbackUrl: '/campaigns/audi/iwbg.png',
      qrBgUrl: '/campaigns/audi/scan.jpg',
      qrPadBg: '#ffffff',
      qrPadRadius: 10,
      defaultStoreName: 'Audi Centre Zetland',
      defaultStoreLocation: 'Zetland NSW',
      defaultStoreCode: 'zetland',
      retailer: 'Audi',
      demoControl: {
        enabled: true,
        winEvery: 1,
        sweepstakesOnLose: false,
        prizes: audiDemoPrizes(),
      },
    },
  },
  {
    id: 'smirnoff-2026',
    name: 'Smirnoff Instant Win',
    brand: 'Smirnoff',
    tagline: 'Buy Smirnoff and win instantly',
    mechanic: 'Qualifying Smirnoff purchase at Thirsty Camel Coolum',
    startDate: '2026-10-01',
    endDate: '2026-12-31',
    config: {
      themeColor: '#E10600',
      entryVariant: 'smirnoff-instant-win',
      entryPath: '/enter/smirnoff',
      eligibleBrands: ['Smirnoff'],
      defaultStoreName: 'Thirsty Camel Coolum',
      defaultStoreCode: 'thirsty-camel-coolum',
      retailer: 'Thirsty Camel',
      customerQrRedemption: true,
      redemptionWindowMinutes: 30,
      customerWinTheme: {
        background: '#000000',
        accent: '#E10600',
        text: '#ffffff',
      },
      demoControl: {
        enabled: true,
        winEvery: 1,
        sweepstakesOnLose: false,
        sweepstakesMessage: '',
        claimOffset: 0,
        prizes: smirnoffDemoPrizes(),
      },
    },
  },
  {
    id: 'hankook-2026',
    name: 'Hankook Instant Win',
    brand: 'Hankook',
    tagline: 'Driving Emotion',
    mechanic: 'Buy 4 Hankook tires to qualify',
    startDate: '2026-11-03',
    endDate: '2026-12-31',
    config: {
      themeColor: '#db5200',
      region: 'AU',
      eligibleBrands: ['iON', 'Ventus', 'Dynapro', 'Weatherflex', 'Kinergy'],
      defaultStoreName: 'Hankook Demo',
      defaultStoreCode: 'hankook-demo',
      retailer: 'Hankook',
      entryPath: '/enter/hankook',
      entryVariant: 'hankook-instant-win',
      heroImageUrl: '/campaigns/hankook/bg.jpg',
      formArtUrl: '/campaigns/hankook/bg.jpg',
      landingHeroUrl: '/campaigns/hankook/bg.jpg',
      qrBgUrl: '/campaigns/hankook/bg.jpg',
      demoControl: {
        enabled: true,
        winEvery: 1,
        sweepstakesOnLose: false,
        claimOffset: 0,
        prizes: [
          { name: '$200 Cashback', value: 200, qty: 500 },
        ],
      },
    },
  },
  {
    id: 'taco-bell-2026',
    name: 'Taco Bell Instant Win',
    brand: 'Taco Bell',
    tagline: 'Live Más — Instant Win',
    mechanic: 'Buy a participating Taco Bell menu item and enter',
    startDate: '2026-11-10',
    endDate: '2026-12-31',
    config: {
      themeColor: '#702382',
      region: 'US',
      entryVariant: 'taco-bell-instant-win',
      entryPath: '/enter/taco-bell',
      eligibleBrands: [
        'Crunchwrap Supreme',
        'Doritos Locos Tacos',
        'Burrito',
        'Quesadilla',
        'Nachos',
      ],
      defaultStoreName: 'Taco Bell Newport Beach CA',
      defaultStoreCode: 'taco-bell-newport-beach',
      defaultStoreLocation: 'Newport Beach CA',
      retailer: 'Taco Bell',
      formArtUrl: '/campaigns/taco-bell/bg.jpg',
      landingHeroUrl: '/campaigns/taco-bell/bg.jpg',
      heroImageUrl: '/campaigns/taco-bell/bg.jpg',
      idleVideoUrl: '/campaigns/taco-bell/tbell.mp4',
      idleFallbackUrl: '/campaigns/taco-bell/bg.jpg',
      qrBgUrl: '/campaigns/taco-bell/bg.jpg',
      demoControl: {
        enabled: true,
        winEvery: 1,
        sweepstakesOnLose: false,
        claimOffset: 0,
        prizes: tacoBellDemoPrizes(),
      },
    },
  },
  {
    id: 'monster-2026',
    name: 'Monster Instant Win',
    brand: 'Monster',
    tagline: 'Unleash the Beast — Instant Win',
    mechanic: 'Buy a participating Monster product and enter',
    startDate: '2026-12-03',
    endDate: '2026-12-31',
    config: {
      themeColor: '#95D600',
      region: 'AU',
      entryVariant: 'monster-instant-win',
      entryPath: '/enter/monster',
      verificationMethod: 'monster_instant_win',
      eligibleBrands: [
        'Monster Energy',
        'Monster Ultra',
        'Monster Zero Sugar',
        'Monster Juice',
        'Monster Rehab',
      ],
      defaultStoreName: 'Monster Energy Australia',
      defaultStoreCode: 'monster-australia',
      defaultStoreLocation: 'Australia',
      retailer: 'Monster Energy',
      formArtUrl: '/campaigns/monster/bg.jpg',
      landingHeroUrl: '/campaigns/monster/bg.jpg',
      heroImageUrl: '/campaigns/monster/bg.jpg',
      idleVideoUrl: '/campaigns/monster/monster.mp4',
      idleFallbackUrl: '/campaigns/monster/bg.jpg',
      qrBgUrl: '/campaigns/monster/bg.jpg',
      demoControl: {
        enabled: true,
        winEvery: 1,
        sweepstakesOnLose: false,
        claimOffset: 0,
        prizes: monsterDemoPrizes(),
      },
    },
  },
  {
    id: 'guinness-2026',
    name: 'Guinness Instant Win',
    brand: 'Guinness',
    tagline: 'Guinness Instant Win',
    mechanic: 'Ask staff for a QR and scan to play',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    config: {
      themeColor: '#cba135',
      region: 'AU',
      entryVariant: 'guinness-instant-win',
      entryPath: '/enter/guinness',
      eligibleBrands: ['Guinness'],
      defaultStoreName: 'Shamrock Arms',
      defaultStoreCode: 'shamrock-arms',
      retailer: 'Shamrock Arms',
      idleVideoUrl: '/campaigns/guinness/guinness.mp4',
      qrBgUrl: '/campaigns/guinness/bg.jpg',
      qrFgColor: '#ffffff',
      formArtUrl: '/campaigns/guinness/bg.jpg',
      landingHeroUrl: '/campaigns/guinness/bg.jpg',
      heroImageUrl: '/campaigns/guinness/bg.jpg',
      demoControl: {
        enabled: true,
        winEvery: 1,
        sweepstakesOnLose: false,
        claimOffset: 0,
        // Merch pool (Niterra / Hoka shape), not cashback
        prizes: [
          { name: 'Guinness Bag', value: 45, qty: 40, image: '/campaigns/guinness/bag.png' },
          { name: 'Guinness Beanie', value: 35, qty: 40, image: '/campaigns/guinness/beanie.png' },
          { name: 'Guinness Cap', value: 35, qty: 40, image: '/campaigns/guinness/cap.png' },
          { name: 'Guinness Scarf', value: 40, qty: 40, image: '/campaigns/guinness/scarf.png' },
          { name: 'Guinness Umbrella', value: 45, qty: 40, image: '/campaigns/guinness/umbrella.png' },
        ],
      },
    },
  },
  {
    id: 'coopers-2026',
    name: 'Coopers Instant Win',
    brand: 'Coopers',
    tagline: 'Coopers Instant Win',
    mechanic: 'Ask staff for a QR and scan to play',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    config: {
      themeColor: '#0EB251',
      region: 'AU',
      entryVariant: 'coopers-instant-win',
      entryPath: '/enter/coopers',
      verificationMethod: 'coopers_instant_win',
      eligibleBrands: ['Coopers'],
      defaultStoreName: 'Coopers Alehouse',
      defaultStoreCode: 'coopers-alehouse',
      retailer: 'Coopers Alehouse',
      idleVideoUrl: '/campaigns/coopers/coopers.mp4',
      qrBgUrl: '/campaigns/coopers/bg.jpg',
      qrPadBg: '#ffffff',
      formArtUrl: '/campaigns/coopers/bg.jpg',
      landingHeroUrl: '/campaigns/coopers/bg.jpg',
      heroImageUrl: '/campaigns/coopers/bg.jpg',
      demoControl: {
        enabled: true,
        winEvery: 1,
        sweepstakesOnLose: false,
        claimOffset: 0,
        prizes: [
          { name: 'Green Jersey', value: 80, qty: 40, image: '/campaigns/coopers/green.png' },
          { name: 'Ochre Jersey', value: 80, qty: 40, image: '/campaigns/coopers/ochre.png' },
          { name: 'Cycle Socks', value: 25, qty: 40, image: '/campaigns/coopers/socks.png' },
          { name: 'Cycle Cap', value: 35, qty: 40, image: '/campaigns/coopers/cap.png' },
        ],
      },
    },
  },
  {
    id: 'loves-2026',
    name: 'Loves Instant Win',
    brand: 'Loves',
    tagline: 'Loves Instant Win',
    mechanic: 'Ask staff for a QR and scan to play',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    config: {
      themeColor: '#ed2224',
      region: 'US',
      entryVariant: 'loves-instant-win',
      entryPath: '/enter/loves',
      eligibleBrands: ['Loves'],
      defaultStoreName: 'Loves Travel Stop Rock Falls IL',
      defaultStoreCode: 'loves-rock-falls',
      retailer: 'Loves',
      idleVideoUrl: '/campaigns/loves/loves.mp4',
      qrBgUrl: '/campaigns/loves/bg.jpg',
      qrFgColor: '#ffffff',
      formArtUrl: '/campaigns/loves/bg.jpg',
      landingHeroUrl: '/campaigns/loves/bg.jpg',
      heroImageUrl: '/campaigns/loves/bg.jpg',
      demoControl: {
        enabled: true,
        winEvery: 1,
        sweepstakesOnLose: false,
        claimOffset: 0,
        prizes: [
          { name: 'Cooler', value: 10, qty: 40, image: '/campaigns/loves/cooler.png' },
          { name: 'Cap', value: 25, qty: 40, image: '/campaigns/loves/cap.png' },
          { name: 'Car', value: 60, qty: 4, image: '/campaigns/loves/car.png' },
          { name: 'Card', value: 50, qty: 40, image: '/campaigns/loves/card.png' },
          { name: 'Powerbank', value: 40, qty: 40, image: '/campaigns/loves/powerbank.png' },
          { name: 'Sunglasses', value: 35, qty: 40, image: '/campaigns/loves/sunglasses.png' },
        ],
      },
    },
  },
  {
    id: 'polaris-2026',
    name: 'Polaris Instant Win',
    brand: 'Polaris',
    tagline: 'Unlock More Adventure',
    mechanic: 'Qualifying Polaris purchase at AGPower Lilydale — enter last 4 digits of invoice',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    config: {
      themeColor: '#2842c2',
      entryVariant: 'polaris-instant-win',
      entryPath: '/enter/polaris',
      eligibleBrands: [
        'Ranger 500',
        'Ranger SP 570 HD',
        'General XP 1000 Sport',
        'Ranger 1000 Premium',
        'Ranger XP 1000HD',
        'Ranger Diesel HD',
        'Ranger XP 1000 Northstar',
        'General XP 4 1000',
      ],
      defaultStoreName: 'AGPower Lilydale',
      defaultStoreCode: 'agpower-lilydale',
      defaultStoreLocation: 'Lilydale VIC',
      retailer: 'AGPower',
      formArtUrl: '/campaigns/polaris/bg.jpg',
      landingHeroUrl: '/campaigns/polaris/bg.jpg',
      idleVideoUrl: '/campaigns/polaris/polaris.mp4',
      idleFallbackUrl: '/campaigns/polaris/bg.jpg',
      heroImageUrl: '/campaigns/polaris/bg.jpg',
      logoUrl: '/campaigns/polaris/bg.jpg',
      qrBgUrl: '/campaigns/polaris/bg.jpg',
      qrPadBg: '#ffffff',
      demoControl: {
        enabled: true,
        winEvery: 1,
        sweepstakesOnLose: false,
        prizes: polarisDemoPrizes(),
      },
    },
  },
  {
    id: 'puk-demo',
    name: 'PUK Demo',
    brand: 'PUK',
    tagline: 'Instant win at the counter',
    mechanic: 'Double-tap the PUK, scan the code, and play',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    config: {
      themeColor: '#d48c48',
      eligibleBrands: ['PUK Instant Win'],
      defaultStoreName: 'Demo Store',
      retailer: 'Pure Random',
      customerWinTheme: {
        background: '#0c0e12',
        accent: '#d48c48',
        text: '#f5f2ec',
      },
      demoControl: {
        enabled: true,
        winEvery: 1,
        sweepstakesOnLose: false,
        claimOffset: 0,
        prizes: [
          { name: 'PUK Demo Cap', value: 25, qty: 40 },
          { name: '$20 Demo Voucher', value: 20, qty: 40 },
        ],
      },
    },
  },
];

function parseCampaignConfig(raw) {
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

for (const c of DEMO_CAMPAIGNS) {
  const existing = db.prepare('SELECT id, config FROM campaigns WHERE id = ?').get(c.id);
  const prev = parseCampaignConfig(existing?.config);
  const configObj = {
    ...c.config,
    ...(c.id === 'niterra-ngk-2026' && c.config.demoControl
      ? {
          demoControl: {
            ...c.config.demoControl,
            claimOffset: prev.demoControl?.claimOffset || 0,
          },
        }
      : c.id === 'hoka-2026' && c.config.demoControl
      ? {
          demoControl: {
            ...c.config.demoControl,
            claimOffset: prev.demoControl?.claimOffset || 0,
          },
        }
      : c.id === 'audi-2026' && c.config.demoControl
        ? {
            demoControl: {
              ...c.config.demoControl,
              claimOffset: prev.demoControl?.claimOffset || 0,
            },
          }
        : c.id === 'ford-2026' && c.config.demoControl
          ? {
              demoControl: {
                ...c.config.demoControl,
                claimOffset: prev.demoControl?.claimOffset || 0,
              },
            }
          : c.id === 'castrol-2026' && c.config.demoControl
            ? {
                demoControl: {
                  ...c.config.demoControl,
                  claimOffset: prev.demoControl?.claimOffset || 0,
                },
              }
            : c.id === 'smirnoff-2026' && c.config.demoControl
              ? {
                  demoControl: {
                    ...c.config.demoControl,
                    claimOffset: prev.demoControl?.claimOffset || 0,
                  },
                }
              : c.id === 'hankook-2026' && c.config.demoControl
                ? {
                    demoControl: {
                      ...c.config.demoControl,
                      claimOffset: prev.demoControl?.claimOffset || 0,
                    },
                  }
                : c.id === 'taco-bell-2026' && c.config.demoControl
                  ? {
                      demoControl: {
                        ...c.config.demoControl,
                        claimOffset: prev.demoControl?.claimOffset || 0,
                      },
                    }
                  : c.id === 'monster-2026' && c.config.demoControl
                    ? {
                        demoControl: {
                          ...c.config.demoControl,
                          claimOffset: prev.demoControl?.claimOffset || 0,
                        },
                      }
                    : c.id === 'guinness-2026' && c.config.demoControl
                    ? {
                        demoControl: {
                          ...c.config.demoControl,
                          claimOffset: prev.demoControl?.claimOffset || 0,
                        },
                      }
                    : c.id === 'coopers-2026' && c.config.demoControl
                    ? {
                        demoControl: {
                          ...c.config.demoControl,
                          claimOffset: prev.demoControl?.claimOffset || 0,
                        },
                      }
                    : c.id === 'loves-2026' && c.config.demoControl
                      ? {
                          demoControl: {
                            ...c.config.demoControl,
                            claimOffset: prev.demoControl?.claimOffset || 0,
                          },
                        }
                      : c.id === 'polaris-2026' && c.config.demoControl
                        ? {
                            demoControl: {
                              ...c.config.demoControl,
                              claimOffset: prev.demoControl?.claimOffset || 0,
                            },
                          }
                        : (prev.demoControl ? { demoControl: prev.demoControl } : {})),
  };
  if ([
    'niterra-ngk-2026',
    'hoka-2026',
    'castrol-2026',
    'ford-2026',
    'audi-2026',
    'hankook-2026',
    'taco-bell-2026',
    'monster-2026',
    'guinness-2026',
    'coopers-2026',
    'loves-2026',
    'polaris-2026',
    'smirnoff-2026',
    'puk-demo',
  ].includes(c.id)) {
    configObj.customerQrRedemption = true;
    configObj.redemptionWindowMinutes = configObj.redemptionWindowMinutes || 30;
    configObj.customerWinTheme = configObj.customerWinTheme || {
      background: '#000000',
      accent: configObj.themeColor || '#ffffff',
      text: '#ffffff',
    };
  }
  const configJson = JSON.stringify(configObj);
  if (!existing) {
    db.prepare(`INSERT INTO campaigns (id, name, brand, tagline, mechanic, startDate, endDate, status, config)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?)`).run(
      c.id, c.name, c.brand, c.tagline, c.mechanic, c.startDate, c.endDate, configJson
    );
  } else {
    db.prepare(`UPDATE campaigns SET name = ?, brand = ?, tagline = ?, mechanic = ?, startDate = ?, endDate = ?, config = ? WHERE id = ?`).run(
      c.name, c.brand, c.tagline, c.mechanic, c.startDate, c.endDate, configJson, c.id
    );
  }
}

const activeDemo = db.prepare('SELECT value FROM demo_settings WHERE key = ?').get('activeCampaignId');
if (!activeDemo) {
  db.prepare('INSERT INTO demo_settings (key, value) VALUES (?, ?)').run('activeCampaignId', 'niterra-ngk-2026');
}

const existingDevice = db.prepare('SELECT id FROM devices WHERE deviceCode = ?').get('PR-DEMO-001');
if (!existingDevice) {
  const now = Date.now();
  db.prepare(`INSERT INTO devices (id, deviceCode, name, retailer, storeName, storeCode, campaignId, status, locationLabel, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    'device-demo-001',
    'PR-DEMO-001',
    'Pure Random Demo Device',
    'Repco',
    'Repco Waurn Ponds',
    '247',
    'niterra-ngk-2026',
    'active',
    'Counter',
    now,
    now
  );
}

const existingUnit = db.prepare('SELECT id FROM devices WHERE deviceCode = ?').get('PR-UNIT-001');
if (!existingUnit) {
  const now = Date.now();
  db.prepare(`INSERT INTO devices (id, deviceCode, name, retailer, storeName, storeCode, campaignId, status, locationLabel, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    'device-unit-001',
    'PR-UNIT-001',
    'PUK Unit 001',
    'Demo Retailer',
    'Demo Store',
    'DEMO-001',
    'niterra-ngk-2026',
    'active',
    'Counter',
    now,
    now
  );
}

const existingSc01 = db.prepare('SELECT id FROM devices WHERE deviceCode = ?').get('PR-SC01-001');
if (existingSc01) {
  db.prepare(`UPDATE devices SET deviceCode = ?, name = ? WHERE deviceCode = ?`)
    .run('PR-PUK2-001', 'PUK2', 'PR-SC01-001');
}

const existingPuk2 = db.prepare('SELECT id FROM devices WHERE deviceCode = ?').get('PR-PUK2-001');
if (!existingPuk2) {
  const now = Date.now();
  db.prepare(`INSERT INTO devices (id, deviceCode, name, retailer, storeName, storeCode, campaignId, status, locationLabel, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    'device-puk2-001',
    'PR-PUK2-001',
    'PUK2 Cotswold Demo',
    'Cotswold Outdoor',
    'Cotswold Outdoor Birmingham',
    'cotswold-birmingham',
    'hoka-2026',
    'active',
    'Birmingham UK',
    now,
    now
  );
}

db.prepare(`UPDATE devices SET retailer = ?, storeName = ?, storeCode = ?, locationLabel = ? WHERE deviceCode IN ('PR-DEMO-001', 'PR-UNIT-001')`)
  .run('Repco', 'Repco Waurn Ponds', '247', 'Store 247');

// Do not force-reset PR-PUK2-001 to Cotswold on every boot — that leaked onto
// every demo campaign's win QR. Venue is set from the active demo campaign.

const existingPuk2Dev4 = db.prepare('SELECT id FROM devices WHERE deviceCode = ?').get('PR-PUK2-004');
if (!existingPuk2Dev4) {
  const now = Date.now();
  db.prepare(`INSERT INTO devices (id, deviceCode, name, retailer, storeName, storeCode, campaignId, status, locationLabel, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    'device-puk2-004',
    'PR-PUK2-004',
    'PUK2 Demo',
    'Pure Random',
    'Demo Store',
    'puk-demo',
    'puk-demo',
    'active',
    'Demo unit',
    now,
    now
  );
}
db.prepare(`UPDATE devices SET name = ?, retailer = ?, storeName = ?, storeCode = ?, campaignId = ?, locationLabel = ?, updatedAt = ? WHERE deviceCode = ?`)
  .run(
    'PUK2 Demo',
    'Pure Random',
    'Demo Store',
    'puk-demo',
    'puk-demo',
    'Demo unit',
    Date.now(),
    'PR-PUK2-004',
  );

const existingPuk2Dev2 = db.prepare('SELECT id FROM devices WHERE deviceCode = ?').get('PR-PUK2-002');
if (!existingPuk2Dev2) {
  const now = Date.now();
  db.prepare(`INSERT INTO devices (id, deviceCode, name, retailer, storeName, storeCode, campaignId, status, locationLabel, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    'device-puk2-002',
    'PR-PUK2-002',
    'PUK2 backup',
    'Pure Random',
    'Demo backup',
    'puk2-002',
    'castrol-2026',
    'active',
    'Backup unit',
    now,
    now
  );
}

module.exports = db;
