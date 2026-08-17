// Judgment Roulette — server
//
// Why a server exists at all: Indian Kanoon's API needs a secret token sent
// in an Authorization header, and their API doesn't allow direct browser
// (CORS) calls. So this tiny Express app sits between your page and Indian
// Kanoon, holds the token, and hands the browser back clean JSON.
//
// No token yet? The server runs in DEMO_MODE automatically, serving a
// curated list of real, well-known Indian judgments so the site works out
// of the box. Add IK_API_TOKEN to .env to switch to live, fully random data.

require('dotenv').config();
const express = require('express');
const path = require('path');
const { DEMO_JUDGMENTS } = require('./demoData');

const app = express();
const PORT = process.env.PORT || 3000;
const IK_TOKEN = process.env.IK_API_TOKEN || '';
const DEMO_MODE = !IK_TOKEN;

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// ---- Court / category vocab shared with the frontend --------------------

// Indian Kanoon "doctypes" values for court filtering.
const COURTS = {
  any: '',
  supremecourt: 'supremecourt',
  highcourts: 'highcourts',
  delhi: 'delhi',
  bombay: 'bombay',
  kolkata: 'kolkata',
  chennai: 'chennai',
  karnataka: 'karnataka',
  kerala: 'kerala',
  gujarat: 'gujarat',
  allahabad: 'allahabad',
  punjab: 'punjab',
  rajasthan: 'rajasthan',
  madhyapradesh: 'madhyapradesh',
  andhra: 'andhra',
  patna: 'patna',
  gauhati: 'gauhati',
  tribunals: 'tribunals',
};

// Case "type" translated into search keywords, since Indian Kanoon indexes
// by full text / court rather than a fixed subject taxonomy.
const CATEGORY_KEYWORDS = {
  any: '',
  criminal: '"criminal appeal" OR "criminal revision" OR IPC OR BNS',
  civil: '"civil appeal" OR "civil suit" OR "civil revision"',
  constitutional: '"writ petition" OR "constitutional validity" OR "article 226" OR "article 32"',
  family: '"matrimonial" OR divorce OR custody OR maintenance OR "hindu marriage act"',
  property: '"property dispute" OR "specific performance" OR tenancy OR "land acquisition"',
  corporate: '"company law" OR "commercial suit" OR arbitration OR insolvency OR NCLT',
  tax: '"income tax" OR GST OR "customs duty" OR "excise duty"',
  consumer: '"consumer protection" OR "deficiency in service" OR "consumer complaint"',
  ip: '"intellectual property" OR trademark OR copyright OR patent',
  labour: '"industrial dispute" OR "labour law" OR termination OR "service matter"',
  environment: '"environment protection" OR pollution OR "national green tribunal"',
  pil: '"public interest litigation" OR "fundamental rights"',
};

const TIME_PRESETS = {
  '1y': 1, '3y': 3, '5y': 5, '10y': 10,
};

function toIKDate(d) {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}-${mm}-${d.getFullYear()}`;
}

function buildDateRange({ period, fromYear, toYear }) {
  const today = new Date();
  if (period === 'custom' && fromYear && toYear) {
    return {
      fromdate: `01-01-${fromYear}`,
      todate: `31-12-${toYear}`,
    };
  }
  const years = TIME_PRESETS[period] || 5;
  const from = new Date(today);
  from.setFullYear(from.getFullYear() - years);
  return { fromdate: toIKDate(from), todate: toIKDate(today) };
}

// ---- Live Indian Kanoon lookup -------------------------------------------

async function fetchFromIndianKanoon({ court, category, period, fromYear, toYear }) {
  const doctype = COURTS[court] || '';
  const keywords = CATEGORY_KEYWORDS[category] || '';
  const { fromdate, todate } = buildDateRange({ period, fromYear, toYear });

  let queryParts = [];
  if (keywords) queryParts.push(`(${keywords})`);
  if (doctype) queryParts.push(`doctypes:${doctype}`);
  queryParts.push(`fromdate:${fromdate}`);
  queryParts.push(`todate:${todate}`);
  queryParts.push('sortby:mostrecent');
  const formInput = queryParts.join(' ');

  // Try a handful of random pages within a plausible window; Indian Kanoon
  // returns 10 results per page, so this samples across recent matches
  // rather than always handing back page 0's top hit.
  const pageAttempts = [0, ...Array.from({ length: 3 }, () => Math.floor(Math.random() * 15) + 1)];

  for (const pagenum of pageAttempts) {
    const res = await fetch(`https://api.indiankanoon.org/search/?formInput=${encodeURIComponent(formInput)}&pagenum=${pagenum}`, {
      method: 'POST',
      headers: { Authorization: `Token ${IK_TOKEN}` },
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Indian Kanoon API error ${res.status}: ${text.slice(0, 300)}`);
    }

    const data = await res.json();
    const docs = data.docs || [];
    if (docs.length > 0) {
      const pick = docs[Math.floor(Math.random() * docs.length)];
      return {
        source: 'live',
        title: pick.title,
        court: pick.docsource || court,
        date: pick.publishdate || null,
        snippet: (pick.headline || '').replace(/<[^>]+>/g, ''),
        url: `https://indiankanoon.org/doc/${pick.tid}/`,
      };
    }
  }
  return null; // nothing found across all attempted pages
}

// ---- Demo lookup (no token configured) -----------------------------------

function fetchFromDemo({ court, category, period, fromYear, toYear }) {
  const { fromdate, todate } = buildDateRange({ period, fromYear, toYear });
  const fromY = parseInt(fromdate.split('-')[2], 10);
  const toY = parseInt(todate.split('-')[2], 10);

  const pool = DEMO_JUDGMENTS.filter((j) => {
    const courtOk = court === 'any' || court === 'highcourts'
      ? (court === 'any' || j.courtGroup === 'highcourts')
      : (j.court === court || (court === 'any'));
    const catOk = category === 'any' || j.categories.includes(category);
    const yearOk = j.year >= fromY && j.year <= toY;
    return courtOk && catOk && yearOk;
  });

  const finalPool = pool.length > 0 ? pool : DEMO_JUDGMENTS; // never dead-end the demo
  const pick = finalPool[Math.floor(Math.random() * finalPool.length)];
  return {
    source: 'demo',
    title: pick.title,
    court: pick.courtName,
    date: `${pick.year}`,
    snippet: pick.blurb,
    url: pick.searchUrl,
  };
}

// ---- Routes ----------------------------------------------------------------

app.get('/api/meta', (req, res) => {
  res.json({
    demoMode: DEMO_MODE,
    courts: Object.keys(COURTS),
    categories: Object.keys(CATEGORY_KEYWORDS),
  });
});

app.get('/api/judgment', async (req, res) => {
  const { court = 'any', category = 'any', period = '5y', fromYear, toYear } = req.query;
  try {
    if (DEMO_MODE) {
      return res.json(fetchFromDemo({ court, category, period, fromYear, toYear }));
    }
    const result = await fetchFromIndianKanoon({ court, category, period, fromYear, toYear });
    if (!result) {
      return res.status(404).json({ error: 'No judgments matched those filters. Try widening the date range or category.' });
    }
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong fetching a judgment. Check the server logs.' });
  }
});

app.listen(PORT, () => {
  console.log(`Judgment Roulette running at http://localhost:${PORT}`);
  console.log(DEMO_MODE
    ? 'Running in DEMO MODE (no IK_API_TOKEN set) — serving curated sample judgments.'
    : 'Running in LIVE MODE — querying api.indiankanoon.org.');
});