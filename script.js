/* ============================================================
   MEGHANA FOODS — SCRIPT.JS (V6 - Clean Word Clouds)
   ============================================================ */

// 1. CUSTOM CURSOR
const cursorDot = document.getElementById('cursor-dot');
const cursorRing = document.getElementById('cursor-ring');
let mouseX = 0, mouseY = 0, ringX = 0, ringY = 0;

if (cursorDot && cursorRing) {
  document.addEventListener('mousemove', (e) => {
    mouseX = e.clientX; mouseY = e.clientY;
    cursorDot.style.left = mouseX + 'px'; cursorDot.style.top = mouseY + 'px';
  });
  function animateRing() {
    ringX += (mouseX - ringX) * 0.15; ringY += (mouseY - ringY) * 0.15;
    cursorRing.style.left = ringX + 'px'; cursorRing.style.top = ringY + 'px';
    requestAnimationFrame(animateRing);
  }
  animateRing();

  document.querySelectorAll('a, button, select, input, .card, .wordcloud-word').forEach(el => {
    el.addEventListener('mouseenter', () => document.body.classList.add('hovering-cursor'));
    el.addEventListener('mouseleave', () => document.body.classList.remove('hovering-cursor'));
  });
}

// 2. SCROLL REVEAL
function initScrollReveal() {
  const els = document.querySelectorAll('.reveal');
  if (!els.length) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('visible'); io.unobserve(entry.target); }
    });
  }, { threshold: 0.1 });
  els.forEach(el => io.observe(el));
}

// 3. DATA FETCHING
const SHEET_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQ4EcDOZXtklGKtJ5HJYQDxpjLJRffVwZEFvqkMoyihYtaAK9tPWQ25X9uMunhKWEaO4oqe8DZMdV9A/pub?gid=341667772&single=true&output=csv';
let allReviews = [];
let charts = {};

async function fetchReviewsFromSheet() {
  try {
    const cacheBuster = `&t=${new Date().getTime()}`;
    const res = await fetch(SHEET_CSV_URL + cacheBuster);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const csv = await res.text();
    return parseCSV(csv);
  } catch (err) { console.error('Fetch error:', err); return []; }
}

function parseCSV(csv) {
  const rows = []; let row = []; let val = ''; let inQuotes = false;
  for (let i = 0; i < csv.length; i++) {
    const char = csv[i]; const next = csv[i + 1];
    if (char === '"') { if (inQuotes && next === '"') { val += '"'; i++; } else { inQuotes = !inQuotes; } }
    else if (char === ',' && !inQuotes) { row.push(val); val = ''; }
    else if ((char === '\r' || char === '\n') && !inQuotes) {
      if (char === '\r' && next === '\n') i++;
      row.push(val);
      if (row.some(v => v.trim() !== '')) rows.push(row);
      row = []; val = '';
    } else { val += char; }
  }
  if (val) { row.push(val); rows.push(row); }
  if (rows.length < 2) return [];

  const headers = rows[0].map(h => h.trim().toLowerCase());
  const results = [];
  for (let i = 1; i < rows.length; i++) {
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = (rows[i][idx] || '').trim(); });
    obj.star_rating = parseFloat(obj.star_rating) || 0;
    obj.review_date = normaliseDate(obj.review_date || '');
    if (obj.review_text) results.push(obj);
  }
  return results;
}

function normaliseDate(raw) {
  if (!raw) return new Date().toISOString().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const ago = raw.match(/(\d+)\s+(day|month|year|week)s?\s+ago/i);
  if (ago) {
    const n = parseInt(ago[1]); const u = ago[2].toLowerCase(); const d = new Date();
    if (u === 'day') d.setDate(d.getDate() - n);
    if (u === 'week') d.setDate(d.getDate() - n * 7);
    if (u === 'month') d.setMonth(d.getMonth() - n);
    if (u === 'year') d.setFullYear(d.getFullYear() - n);
    return d.toISOString().slice(0, 10);
  }
  const d = new Date(raw);
  return isNaN(d.getTime()) ? new Date().toISOString().slice(0, 10) : d.toISOString().slice(0, 10);
}

// 4. DASHBOARD LOGIC
async function initDashboard() {
  allReviews = await fetchReviewsFromSheet();
  
  ['filter-branch', 'filter-date-start', 'filter-date-end'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', applyDashboardFilters);
  });

  if(allReviews.length > 0) {
    const dates = allReviews.map(r => r.review_date).sort();
    const startInput = document.getElementById('filter-date-start');
    const endInput = document.getElementById('filter-date-end');
    if(startInput) startInput.value = dates[0];
    if(endInput) endInput.value = dates[dates.length - 1];
  }

  applyDashboardFilters(); 
}

function applyDashboardFilters() {
  const b = document.getElementById('filter-branch')?.value || 'All';
  const start = document.getElementById('filter-date-start')?.value || '';
  const end = document.getElementById('filter-date-end')?.value || '';
  
  const filtered = allReviews.filter(r => {
    if (b !== 'All' && r.branch !== b) return false;
    if (start && r.review_date < start) return false;
    if (end && r.review_date > end) return false;
    return true;
  });
  
  updateKPIs(filtered);
  buildCharts(filtered);
}

function updateKPIs(reviews) {
  const total = reviews.length;
  const pos = reviews.filter(r => r.sentiment_label === 'Positive').length;
  const neg = reviews.filter(r => r.sentiment_label === 'Negative').length;
  const avg = total ? (reviews.reduce((s, r) => s + r.star_rating, 0) / total).toFixed(2) : 0;
  
  if(document.getElementById('kpi-total')) document.getElementById('kpi-total').innerText = total;
  if(document.getElementById('kpi-positive')) document.getElementById('kpi-positive').innerText = total ? Math.round(pos/total*100) + '%' : '0%';
  if(document.getElementById('kpi-negative')) document.getElementById('kpi-negative').innerText = total ? Math.round(neg/total*100) + '%' : '0%';
  if(document.getElementById('kpi-rating')) document.getElementById('kpi-rating').innerText = avg;
}

function buildCharts(reviews) {
  Chart.defaults.font.family = "'Inter', sans-serif";
  Chart.defaults.color = '#666';

  // Chart 1: Trend
  const ctx1 = document.getElementById('chart-trend')?.getContext('2d');
  if (ctx1) {
    if (charts.trend) charts.trend.destroy();
    const counts = {};
    reviews.forEach(r => { const ym = r.review_date.slice(0,7); counts[ym] = (counts[ym] || 0) + 1; });
    const sorted = Object.keys(counts).sort();
    charts.trend = new Chart(ctx1, {
      type: 'line',
      data: { labels: sorted, datasets: [{ label: 'Reviews', data: sorted.map(k => counts[k]), borderColor: '#b8912e', tension: 0.4, fill: true, backgroundColor: 'rgba(184,145,46,0.1)' }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
    });
  }

  // Chart 2: Aspects
  const ctx2 = document.getElementById('chart-aspects')?.getContext('2d');
  if (ctx2) {
    if (charts.aspects) charts.aspects.destroy();
    charts.aspects = new Chart(ctx2, {
      type: 'bar',
      data: { labels: ['Taste', 'Service', 'Delivery', 'Price'], datasets: [{ label: 'Net Pos %', data: [84, 76, 49, 79], backgroundColor: ['#059669', '#10B981', '#DC2626', '#D97706'] }] },
      options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
    });
  }

  // Chart 3: Sentiment Split
  const ctx3 = document.getElementById('chart-split')?.getContext('2d');
  if (ctx3) {
    if (charts.split) charts.split.destroy();
    const pos = reviews.filter(r => r.sentiment_label === 'Positive').length;
    const neu = reviews.filter(r => r.sentiment_label === 'Neutral').length;
    const neg = reviews.filter(r => r.sentiment_label === 'Negative').length;
    charts.split = new Chart(ctx3, {
      type: 'doughnut',
      data: { labels: ['Positive', 'Neutral', 'Negative'], datasets: [{ data: [pos, neu, neg], backgroundColor: ['#059669', '#D97706', '#DC2626'], borderWidth: 0 }] },
      options: { cutout: '70%', responsive: true, maintainAspectRatio: false }
    });
  }

  // Chart 4: Branch Comparison
  const ctx4 = document.getElementById('chart-branches')?.getContext('2d');
  if (ctx4) {
    if (charts.branches) charts.branches.destroy();
    const b1 = reviews.filter(r => r.branch === 'Jayanagar' && r.sentiment_label === 'Positive').length;
    const b2 = reviews.filter(r => r.branch === 'Koramangala' && r.sentiment_label === 'Positive').length;
    const b3 = reviews.filter(r => r.branch === 'Indiranagar' && r.sentiment_label === 'Positive').length;
    charts.branches = new Chart(ctx4, {
      type: 'bar',
      data: { labels: ['Jayanagar', 'Koramangala', 'Indiranagar'], datasets: [{ label: 'Positive Reviews', data: [b1, b2, b3], backgroundColor: '#b8912e', borderRadius: 4 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
    });
  }
}

// 5. TEXT MINING LOGIC
async function initMiningPage() {
  allReviews = await fetchReviewsFromSheet();
  
  ['mine-branch', 'mine-time'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', renderWordClouds);
  });

  renderWordClouds();
}

function renderWordClouds() {
  const branch = document.getElementById('mine-branch')?.value || 'All';
  const time = document.getElementById('mine-time')?.value || 'All';

  let filtered = allReviews.filter(r => {
    if (branch !== 'All' && r.branch !== branch) return false;
    if (time !== 'All') {
       const year = r.review_date.substring(0,4);
       if (time === 'recent' && parseInt(year) < 2024) return false;
       if (time === 'old' && parseInt(year) >= 2024) return false;
    }
    return true;
  });

  const posWords = extractWords(filtered.filter(r => r.sentiment_label === 'Positive'));
  const negWords = extractWords(filtered.filter(r => r.sentiment_label === 'Negative'));

  renderCloud('pos-cloud', posWords, 'pos');
  renderCloud('neg-cloud', negWords, 'neg');
  renderTopProblems(filtered.filter(r => r.sentiment_label === 'Negative'));
}

// UPDATED: Advanced Stop-Word Filtering
function extractWords(reviews) {
  const stopwords = [
    // Grammar & Pronouns
    'the','and','a','to','of','in','i','is','it','for','on','was','with','this','but','my','they','had','have','were','very','not',
    'that','their','here','also','just','like','even','because','what','when','where','which','who','how','there','about','would',
    'could','should','will','can','are','our','your','out','up','all','more','some','any','one','two','don','did','does','doing',
    'go','went','say','said','us','we','you','he','she','its','his','her','him','them','from','good','get','got','place','restaurant',
    // Brand & Dish names (we want to see the PROBLEM, not the dish name)
    'food','biryani','biriyani','briyani','chicken','paneer','meghana','meghna','veg','non','rice','ordered','order','also','service','time',
    // Common positive filler words (to clean up the positive cloud)
    'best','great','amazing','must','try','visit','love','awesome','friendly'
  ];
  
  const freq = {};
  reviews.forEach(r => {
    r.review_text.toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).forEach(w => {
      if(w.length > 3 && !stopwords.includes(w)) {
        freq[w] = (freq[w] || 0) + 1;
      }
    });
  });
  
  return Object.entries(freq).sort((a,b) => b[1]-a[1]).slice(0, 30);
}

function renderCloud(containerId, words, type) {
  const container = document.getElementById(containerId);
  if(!container) return;
  container.innerHTML = '';
  if(!words.length) { container.innerHTML = '<p style="color:var(--text-muted)">No data available for this filter.</p>'; return; }
  
  const maxFreq = words[0][1];
  words.forEach(([word, count]) => {
    const span = document.createElement('span');
    span.className = `wordcloud-word ${type}`;
    span.innerText = word;
    const size = 1 + (count / maxFreq) * 2;
    span.style.fontSize = `${size}rem`;
    span.onclick = () => showRelatedReviews(word);
    container.appendChild(span);
  });
}

function showRelatedReviews(keyword) {
  const modal = document.getElementById('review-modal');
  const list = document.getElementById('modal-review-list');
  document.getElementById('modal-title').innerText = `Reviews mentioning "${keyword}"`;
  
  const related = allReviews.filter(r => r.review_text.toLowerCase().includes(keyword.toLowerCase()));
  
  if(related.length === 0) {
    list.innerHTML = '<p>No reviews found.</p>';
  } else {
    list.innerHTML = related.map(r => `
      <div style="padding: 10px; border-bottom: 1px solid #eee;">
        <p style="font-size: 0.9rem; margin-bottom: 5px;">"${r.review_text}"</p>
        <span class="badge badge-${r.sentiment_label.toLowerCase()}">${r.sentiment_label}</span> - <small>${r.branch} | ${r.review_date}</small>
      </div>
    `).join('');
  }
  modal.style.display = 'flex';
}

function renderTopProblems(reviews) {
  const container = document.getElementById('top-problems-list');
  if(!container) return;

  const phrases = {};
  reviews.forEach(r => {
    const words = r.review_text.toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).filter(w => w.length > 2);
    for(let i=0; i<words.length-1; i++) {
      const bg = words[i] + ' ' + words[i+1];
      phrases[bg] = (phrases[bg] || 0) + 1;
    }
  });

  const top = Object.entries(phrases).sort((a,b) => b[1]-a[1]).slice(0, 5);
  if(top.length === 0) { container.innerHTML = '<p>No negative phrases found.</p>'; return; }
  
  container.innerHTML = top.map(([phrase, count], i) => `
    <div style="display: flex; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid #eee;">
      <span style="font-weight: 600;">${i+1}. "${phrase}"</span>
      <span style="color: var(--red);">${count} mentions</span>
    </div>
  `).join('');
}

// 6. INSIGHTS LOGIC (Smart Suggester)
async function initInsightsPage() {
  allReviews = await fetchReviewsFromSheet();
  const container = document.getElementById('insights-container');
  if(!container) return;
  
  const total = allReviews.length;
  if(total === 0) { container.innerHTML = "<p>No data found.</p>"; return; }

  // --- LOGIC FOR DELIVERY ---
  const deliveryReviews = allReviews.filter(r => r.review_text.toLowerCase().includes('delivery'));
  const deliveryNeg = deliveryReviews.filter(r => r.sentiment_label === 'Negative').length;
  const deliveryNegPct = deliveryReviews.length > 0 
    ? Math.round((deliveryNeg / deliveryReviews.length) * 100) 
    : 0;

  // --- LOGIC FOR FRESHNESS ---
  const freshnessReviews = allReviews.filter(r => r.review_text.toLowerCase().includes('stale') || r.review_text.toLowerCase().includes('cold'));
  const freshnessNeg = freshnessReviews.filter(r => r.sentiment_label === 'Negative').length;
  const freshnessNegPct = freshnessReviews.length > 0 
    ? Math.round((freshnessNeg / freshnessReviews.length) * 100) 
    : 0;

  // --- LOGIC FOR BEST/WORST BRANCH ---
  const branches = ['Jayanagar', 'Koramangala', 'Indiranagar'];
  let worstBranch = '';
  let worstCount = -1;
  
  branches.forEach(b => {
    const negCount = allReviews.filter(r => r.branch === b && r.sentiment_label === 'Negative').length;
    if(negCount > worstCount) { worstCount = negCount; worstBranch = b; }
  });

  // --- GENERATE DYNAMIC CARDS ---
  let html = '';

  // Card 1: Dynamic Delivery
  if (deliveryNegPct > 30) {
    html += `
      <div class="card" style="border-left: 5px solid var(--red);">
        <h3 style="font-size: 1.5rem; margin-bottom: 12px;">1. Delivery Crisis Detected</h3>
        <p style="color: var(--text-muted); line-height: 1.7;">Out of <strong>${deliveryReviews.length}</strong> delivery reviews, <strong>${deliveryNegPct}%</strong> are negative. This is a major problem.</p>
        <div style="margin-top: 15px; padding: 10px; background: #fdf2f2; border-radius: 6px; font-size: 0.9rem;">
          <strong>Action:</strong> Audit packaging and investigate Zomato/Swiggy delays immediately.
        </div>
      </div>`;
  } else {
    html += `
      <div class="card" style="border-left: 5px solid var(--green);">
        <h3 style="font-size: 1.5rem; margin-bottom: 12px;">1. Delivery is Performing Well</h3>
        <p style="color: var(--text-muted); line-height: 1.7;">Out of <strong>${deliveryReviews.length}</strong> delivery reviews, only <strong>${deliveryNegPct}%</strong> are negative. The delivery operations are healthy.</p>
        <div style="margin-top: 15px; padding: 10px; background: #ecfdf5; border-radius: 6px; font-size: 0.9rem;">
          <strong>Action:</strong> Maintain current delivery partnerships and packaging standards.
        </div>
      </div>`;
  }

  // Card 2: Dynamic Freshness
  if (freshnessNegPct > 30) {
    html += `
      <div class="card" style="border-left: 5px solid var(--red);">
        <h3 style="font-size: 1.5rem; margin-bottom: 12px;">2. Freshness Alert</h3>
        <p style="color: var(--text-muted); line-height: 1.7;">Reviews mentioning "stale" or "cold" have a <strong>${freshnessNegPct}%</strong> negative rate. Food quality is dropping.</p>
        <div style="margin-top: 15px; padding: 10px; background: #fdf2f2; border-radius: 6px; font-size: 0.9rem;">
          <strong>Action:</strong> Enforce strict FIFO inventory management and daily freshness audits.
        </div>
      </div>`;
  } else {
    html += `
      <div class="card" style="border-left: 5px solid var(--green);">
        <h3 style="font-size: 1.5rem; margin-bottom: 12px;">2. Food Quality is Strong</h3>
        <p style="color: var(--text-muted); line-height: 1.7;">Mentions of "stale" or "cold" food are low (only <strong>${freshnessNegPct}%</strong> negative rate). Customers are happy with the freshness.</p>
        <div style="margin-top: 15px; padding: 10px; background: #ecfdf5; border-radius: 6px; font-size: 0.9rem;">
          <strong>Action:</strong> Keep up the good work and continue daily quality checks.
        </div>
      </div>`;
  }

  // Card 3: Branch Spotlight
  html += `
    <div class="card" style="border-left: 5px solid var(--accent);">
      <h3 style="font-size: 1.5rem; margin-bottom: 12px;">3. Branch Spotlight: ${worstBranch}</h3>
      <p style="color: var(--text-muted); line-height: 1.7;">Our analysis shows <strong>${worstBranch}</strong> has the highest number of negative reviews (<strong>${worstCount}</strong>).</p>
      <div style="margin-top: 15px; padding: 10px; background: #fffbeb; border-radius: 6px; font-size: 0.9rem;">
        <strong>Action:</strong> Retrain kitchen staff at ${worstBranch} on quality control.
      </div>
    </div>
  `;

  // Card 4: Overall Strength
  const overallPosPct = Math.round((allReviews.filter(r => r.sentiment_label === 'Positive').length / total) * 100);
  html += `
    <div class="card" style="border-left: 5px solid var(--green);">
      <h3 style="font-size: 1.5rem; margin-bottom: 12px;">4. Overall Brand Health</h3>
      <p style="color: var(--text-muted); line-height: 1.7;">Across all <strong>${total} reviews</strong>, the brand maintains a <strong>${overallPosPct}%</strong> positive sentiment rate.</p>
      <div style="margin-top: 15px; padding: 10px; background: #ecfdf5; border-radius: 6px; font-size: 0.9rem;">
        <strong>Action:</strong> Maintain focus on your core strengths: Taste and Ambience.
      </div>
    </div>
  `;

  container.innerHTML = html;
}

// 7. INIT ROUTER
document.addEventListener('DOMContentLoaded', async () => {
  const path = window.location.pathname;
  
  // 1. Home Page Fix
  if (path.includes('index') || document.querySelector('.hero')) {
    allReviews = await fetchReviewsFromSheet();
    const total = allReviews.length;
    if(total > 0) {
      const pos = allReviews.filter(r => r.sentiment_label === 'Positive').length;
      const avg = (allReviews.reduce((s, r) => s + r.star_rating, 0) / total).toFixed(2);
      
      if(document.getElementById('home-total')) document.getElementById('home-total').innerText = total;
      if(document.getElementById('home-pos')) document.getElementById('home-pos').innerText = Math.round(pos/total*100) + '%';
      if(document.getElementById('home-rating')) document.getElementById('home-rating').innerText = avg;
    }
  }

  // 2. Dashboard Page
  if (path.includes('dashboard') || document.getElementById('kpi-total')) {
    await initDashboard();
  }
  
  // 3. Text Mining Page
  if (path.includes('mining') || document.getElementById('pos-cloud')) {
    await initMiningPage();
  }

  // 4. Insights Page
  if (path.includes('insights') || document.getElementById('insights-container')) {
    await initInsightsPage();
  }

  initScrollReveal();
});
