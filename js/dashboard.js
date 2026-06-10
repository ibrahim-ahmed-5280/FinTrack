/* ================================================================
   js/dashboard.js — finTrack Dashboard (Complete, Fixed)
   ================================================================ */
'use strict';

// ================================================================
// STATE
// ================================================================
let currentUser  = null;
let userData     = { revenues: [], expenses: [], allowances: [] };
let chartInstances = {};
let editTarget   = null;
let deleteTarget = null;
let selectedYear = new Date().getFullYear();

const CATEGORIES = {
  revenue:   ['Salary', 'Freelance', 'Business', 'Investment', 'Other'],
  expense:   ['Food', 'Transport', 'Housing', 'Entertainment', 'Health', 'Shopping', 'Utilities', 'Other'],
  allowance: ['Gift', 'Bonus', 'Refund', 'Other']
};

const CAT_COLORS = {
  Food:'#ef4444', Transport:'#f97316', Housing:'#8b5cf6',
  Entertainment:'#ec4899', Health:'#10b981', Shopping:'#06b6d4',
  Utilities:'#f59e0b', Other:'#94a3b8',
  Salary:'#3b82f6', Freelance:'#10b981', Business:'#f59e0b',
  Investment:'#60a5fa', Gift:'#f59e0b', Bonus:'#10b981', Refund:'#06b6d4'
};

const TAB_META = {
  dashboard:  { icon: 'grid_view',    label: 'Dashboard'   },
  revenue:    { icon: 'trending_up',  label: 'Revenue'     },
  expenses:   { icon: 'trending_down',label: 'Expenses'    },
  allowances: { icon: 'card_giftcard',label: 'Allowances'  },
  summary:    { icon: 'analytics',    label: 'Net Summary' }
};

// ================================================================
// INIT
// ================================================================
document.addEventListener('DOMContentLoaded', () => {
  // Auth guard
  const sessionRaw = localStorage.getItem('ft_session');
  if (!sessionRaw) { window.location.href = 'auth.html'; return; }
  currentUser = JSON.parse(sessionRaw);

  // Theme
  applyTheme(localStorage.getItem('ft_theme') || 'dark');
  document.getElementById('themeToggleDash').addEventListener('click', () => {
    const cur  = document.documentElement.getAttribute('data-theme');
    const next = cur === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    localStorage.setItem('ft_theme', next);
    // Rebuild charts so colours update
    if (chartInstances.main)  renderMainChart();
    if (chartInstances.donut) renderDonutChart();
    if (chartInstances.net)   renderNetChart();
  });

  loadUserData();
  cleanupAutoSeededData();
  ensureDemoData();
  setupUI();
  renderAll();
});

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const icon = document.getElementById('themeIconDash');
  if (icon) icon.textContent = theme === 'dark' ? 'light_mode' : 'dark_mode';
}

// ================================================================
// DATA
// ================================================================
function getUserDataKey() { return `ft_data_${currentUser.userId}`; }

function loadUserData() {
  try {
    const raw = localStorage.getItem(getUserDataKey());
    if (raw) {
      const parsed = JSON.parse(raw);
      userData.revenues   = parsed.revenues   || [];
      userData.expenses   = parsed.expenses   || [];
      userData.allowances = parsed.allowances || [];
    }
  } catch (e) {
    userData = { revenues: [], expenses: [], allowances: [] };
  }
}

function saveUserData() {
  localStorage.setItem(getUserDataKey(), JSON.stringify(userData));
}

// One-time cleanup for non-demo users who got auto-seeded demo data prior to the fix
function cleanupAutoSeededData() {
  if (currentUser.userId === 'demo_user_001' || currentUser.email === 'demo@fintrack.com') return;

  const cleanupKey = `ft_cleaned_v2_${currentUser.userId}`;
  if (localStorage.getItem(cleanupKey)) return;

  // Set of all auto-seeded demo descriptions
  const demoDescs = new Set([
    'Monthly Salary', 'Freelance Project', 'Consulting Fee', 'Side Business Income', 'Investment Returns', 'Web Design Contract',
    'Grocery Shopping', 'Uber Ride', 'Monthly Rent', 'Netflix Subscription', 'Gym Membership', 'Amazon Purchase', 'Electricity Bill', 'Coffee', 'Restaurant Dinner', 'Online Course',
    'Birthday Gift', 'Year-end Bonus', 'Tax Refund', 'Referral Bonus', 'Cash Gift from Family',
    'Client Project', 'Side Hustle', 'Stock Dividends', 'Referral Bonus'
  ]);

  // Verify if ALL loaded transactions match the demo list
  const hasOnlyDemoData = 
    userData.revenues.every(r => demoDescs.has(r.description)) &&
    userData.expenses.every(e => demoDescs.has(e.description)) &&
    userData.allowances.every(a => demoDescs.has(a.description));

  if (hasOnlyDemoData && (userData.revenues.length > 0 || userData.expenses.length > 0 || userData.allowances.length > 0)) {
    userData.revenues = [];
    userData.expenses = [];
    userData.allowances = [];
    saveUserData();
  }

  localStorage.setItem(cleanupKey, 'true');
}

// Demo data — seed ONLY for the default demo user account
function ensureDemoData() {
  if (currentUser.userId !== 'demo_user_001' && currentUser.email !== 'demo@fintrack.com') return;

  const isEmpty = !userData.revenues.length && !userData.expenses.length && !userData.allowances.length;
  if (!isEmpty) return;

  const now = new Date();
  const revDescs   = ['Monthly Salary','Freelance Project','Consulting Fee','Side Business Income','Investment Returns','Web Design Contract'];
  const expDescs   = ['Grocery Shopping','Uber Ride','Monthly Rent','Netflix Subscription','Gym Membership','Amazon Purchase','Electricity Bill','Coffee','Restaurant Dinner','Online Course'];
  const allowDescs = ['Birthday Gift','Year-end Bonus','Tax Refund','Referral Bonus','Cash Gift from Family'];
  const revCats    = ['Salary','Freelance','Freelance','Business','Investment','Freelance'];
  const expCats    = ['Food','Transport','Housing','Entertainment','Health','Shopping','Utilities','Food','Entertainment','Other'];
  const allowCats  = ['Gift','Bonus','Refund','Other','Gift'];

  function rDate(mAgo) {
    const d = new Date(now.getFullYear(), now.getMonth() - mAgo, Math.floor(Math.random()*27)+1);
    return d.toISOString().split('T')[0];
  }
  function ri(min, max) { return Math.floor(Math.random()*(max-min+1))+min; }
  function uid() { return 'tx_'+Date.now().toString(36)+'_'+Math.random().toString(36).substr(2,5); }

  for (let m = 5; m >= 0; m--) {
    // 2–3 revenue entries
    for (let i = 0; i < ri(2,3); i++) {
      const idx = ri(0, revDescs.length-1);
      userData.revenues.push({ id:uid(), amount:ri(1500,5000), description:revDescs[idx], date:rDate(m), category:revCats[idx % revCats.length] });
    }
    // 5–9 expense entries
    for (let i = 0; i < ri(5,9); i++) {
      const idx = ri(0, expDescs.length-1);
      userData.expenses.push({ id:uid(), amount:ri(25,750), description:expDescs[idx], date:rDate(m), category:expCats[idx % expCats.length] });
    }
    // 1–2 allowance entries
    for (let i = 0; i < ri(1,2); i++) {
      const idx = ri(0, allowDescs.length-1);
      userData.allowances.push({ id:uid(), amount:ri(80,500), description:allowDescs[idx], date:rDate(m), category:allowCats[idx % allowCats.length] });
    }
  }
  saveUserData();
}

// ================================================================
// UI SETUP
// ================================================================
function setupUI() {
  const name    = currentUser.name || currentUser.email.split('@')[0];
  const initial = name.charAt(0).toUpperCase();

  setEl('sidebarName',  name);
  setEl('sidebarEmail', currentUser.email);
  setEl('sidebarAvatar', initial);
  setEl('topbarName',   name);
  setEl('topbarAvatar', initial);

  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  setEl('welcomeMsg', `${greet}, ${name.split(' ')[0]}! 👋`);

  setEl('topbarDate', new Date().toLocaleDateString('en-US', { weekday:'short', month:'short', day:'numeric', year:'numeric' }));
  setEl('selectedYear', selectedYear);
}

function setEl(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

// ================================================================
// LOGOUT
// ================================================================
function handleLogout() {
  localStorage.removeItem('ft_session');
  window.location.href = 'auth.html';
}

// ================================================================
// TAB NAVIGATION
// ================================================================
function switchTab(tabId, navEl) {
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const tab = document.getElementById(`tab-${tabId}`);
  if (tab) tab.classList.add('active');

  const nav = navEl || document.querySelector(`[data-tab="${tabId}"]`);
  if (nav) nav.classList.add('active');

  const meta = TAB_META[tabId];
  if (meta) {
    const pt = document.getElementById('pageTitle');
    if (pt) pt.innerHTML = `<i class="material-icons-outlined">${meta.icon}</i><span>${meta.label}</span>`;
  }

  if (tabId === 'dashboard')  { renderDashboard(); }
  if (tabId === 'revenue')    { renderRevenueTable(); }
  if (tabId === 'expenses')   { renderExpensesTable(); }
  if (tabId === 'allowances') { renderAllowancesTable(); }
  if (tabId === 'summary')    { renderSummary(); }

  if (window.innerWidth <= 900) closeSidebar();
}

// ================================================================
// SIDEBAR
// ================================================================
function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('sidebarOverlay').classList.toggle('open');
}
function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarOverlay').classList.remove('open');
}

// ================================================================
// RENDER ALL
// ================================================================
function renderAll() {
  renderDashboard();
  renderRevenueTable();
  renderExpensesTable();
  renderAllowancesTable();
  renderSummary();
}

// ================================================================
// DASHBOARD
// ================================================================
function renderDashboard() {
  const rev   = sum(userData.revenues);
  const exp   = sum(userData.expenses);
  const allow = sum(userData.allowances);
  const net   = rev + allow - exp;

  setEl('totalRevenue',    fmt(rev));
  setEl('totalExpenses',   fmt(exp));
  setEl('totalAllowances', fmt(allow));
  setEl('netAmount',       fmt(Math.abs(net)));

  const netCard  = document.getElementById('netCard');
  const netLabel = document.getElementById('netLabel');
  const netIcon  = document.getElementById('netIcon');
  if (net >= 0) {
    if (netCard)  netCard.className  = 'summary-card net-card income';
    if (netLabel) netLabel.textContent = 'Net Income';
    if (netIcon)  netIcon.textContent  = 'trending_up';
  } else {
    if (netCard)  netCard.className  = 'summary-card net-card loss';
    if (netLabel) netLabel.textContent = 'Net Loss';
    if (netIcon)  netIcon.textContent  = 'trending_down';
  }

  // Calculate and display trend values
  updateTrendElement('revenueTrend', userData.revenues);
  updateTrendElement('expensesTrend', userData.expenses);
  updateTrendElement('allowancesTrend', userData.allowances);
  updateNetTrendElement('netTrend');

  renderMainChart();
  renderDonutChart();
  renderRecentTransactions();
}

// ---- Chart helpers ----
function isDark() {
  return document.documentElement.getAttribute('data-theme') !== 'light';
}
function chartTextColor()   { return isDark() ? '#94a3b8' : '#475569'; }
function chartGridColor()   { return isDark() ? 'rgba(96,165,250,0.07)' : 'rgba(37,99,235,0.07)'; }
function chartTooltipBg()   { return isDark() ? '#0a1e38' : '#ffffff'; }
function chartTooltipText() { return isDark() ? '#f1f5f9' : '#0d2347'; }

function baseChartOptions() {
  const tc = chartTextColor();
  const gc = chartGridColor();
  const ttBg = chartTooltipBg();
  const ttTx = chartTooltipText();
  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: ttBg,
        borderColor: isDark() ? 'rgba(96,165,250,0.2)' : 'rgba(37,99,235,0.15)',
        borderWidth: 1,
        titleColor: ttTx,
        bodyColor: tc,
        padding: 12,
        cornerRadius: 10,
        callbacks: { label: ctx => ` ${ctx.dataset.label}: ${fmt(ctx.parsed.y)}` }
      }
    },
    scales: {
      x: {
        grid: { color: gc, drawBorder: false },
        ticks: { color: tc, font: { family: 'Inter', size: 11 } }
      },
      y: {
        grid: { color: gc, drawBorder: false },
        ticks: {
          color: tc, font: { family: 'Inter', size: 11 },
          callback: v => '$' + (v >= 1000 ? (v/1000).toFixed(1)+'k' : v)
        },
        beginAtZero: true
      }
    }
  };
}

function renderMainChart() {
  const months  = getLast6Months();
  const labels  = months.map(m => formatMonthLabel(m));
  const revData = months.map(m => sumByMonth(userData.revenues, m));
  const expData = months.map(m => sumByMonth(userData.expenses, m));
  const allData = months.map(m => sumByMonth(userData.allowances, m));

  const ctx = document.getElementById('mainChart');
  if (!ctx) return;

  if (chartInstances.main) { chartInstances.main.destroy(); chartInstances.main = null; }

  chartInstances.main = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label:'Revenue',    data:revData, backgroundColor:'rgba(59, 130, 246, 0.85)', borderColor:'#3b82f6', borderWidth:1.5, borderRadius:6, borderSkipped:false },
        { label:'Expenses',   data:expData, backgroundColor:'rgba(244,63,94,0.75)',  borderColor:'#f43f5e', borderWidth:1.5, borderRadius:6, borderSkipped:false },
        { label:'Allowances', data:allData, backgroundColor:'rgba(245,158,11,0.7)',   borderColor:'#f59e0b', borderWidth:1.5, borderRadius:6, borderSkipped:false }
      ]
    },
    options: baseChartOptions()
  });
}

function renderDonutChart() {
  const wrap = document.getElementById('donutWrap');
  if (!wrap) return;

  if (chartInstances.donut) { chartInstances.donut.destroy(); chartInstances.donut = null; }

  // Group by category
  const catMap = {};
  userData.expenses.forEach(e => {
    const k = e.category || 'Other';
    catMap[k] = (catMap[k] || 0) + parseFloat(e.amount || 0);
  });

  const labels = Object.keys(catMap);
  const data   = Object.values(catMap);

  // Show placeholder if no data
  if (data.length === 0) {
    wrap.innerHTML = `
      <div class="donut-placeholder">
        <i class="material-icons-round">pie_chart</i>
        <p>No expense data yet.<br>Add expenses to see the breakdown.</p>
      </div>`;
    return;
  }

  const totalExp = data.reduce((a, b) => a + b, 0);

  // Restore canvas and dynamic center text wrapper
  wrap.innerHTML = `
    <canvas id="donutChart"></canvas>
    <div class="donut-center-text">
      <span class="donut-center-val">${fmt(totalExp)}</span>
      <span class="donut-center-lbl">Spent</span>
    </div>`;

  const canvas = document.getElementById('donutChart');
  if (!canvas) return;

  const colors = labels.map(l => CAT_COLORS[l] || '#94a3b8');
  const tc = chartTextColor();
  const ttBg = chartTooltipBg();
  const ttTx = chartTooltipText();

  chartInstances.donut = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colors.map(c => c + 'd0'),
        borderColor: colors,
        borderWidth: 2,
        hoverOffset: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '72%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: tc,
            font: { family: 'Inter', size: 10, weight: '500' },
            padding: 10, boxWidth: 8, boxHeight: 8,
            borderRadius: 4
          }
        },
        tooltip: {
          backgroundColor: ttBg,
          borderColor: isDark() ? 'rgba(59, 130, 246, 0.2)' : 'rgba(59, 130, 246, 0.15)',
          borderWidth: 1,
          titleColor: ttTx,
          bodyColor: tc,
          padding: 10, cornerRadius: 8,
          callbacks: { label: ctx => ` ${ctx.label}: ${fmt(ctx.parsed)}` }
        }
      }
    }
  });
}

function renderRecentTransactions() {
  const all = [
    ...userData.revenues.map(r   => ({ ...r, txType:'revenue'   })),
    ...userData.expenses.map(e   => ({ ...e, txType:'expense'   })),
    ...userData.allowances.map(a => ({ ...a, txType:'allowance' }))
  ].sort((a,b) => new Date(b.date) - new Date(a.date)).slice(0, 10);

  const container = document.getElementById('recentList');
  if (!container) return;

  if (all.length === 0) {
    container.innerHTML = `<div class="empty-state"><i class="material-icons-round">inbox</i><p>No transactions yet. Start by adding revenue or expenses!</p></div>`;
    return;
  }

  const iconMap = {
    revenue:   { cls:'rev',   icon:'trending_up'  },
    expense:   { cls:'exp',   icon:'trending_down'},
    allowance: { cls:'allow', icon:'card_giftcard'}
  };

  container.innerHTML = all.map(tx => {
    const { cls, icon } = iconMap[tx.txType];
    const sign = tx.txType === 'expense' ? '-' : '+';
    return `
      <div class="recent-item">
        <div class="recent-icon ${cls}"><i class="material-icons-round">${icon}</i></div>
        <div class="recent-body">
          <div class="recent-desc">${escHtml(tx.description)}</div>
          <div class="recent-meta">${fmtDate(tx.date)} &middot; ${escHtml(tx.category)}</div>
        </div>
        <div class="recent-amount ${cls}">${sign}${fmt(tx.amount)}</div>
      </div>`;
  }).join('');
}

// ================================================================
// REVENUE TABLE
// ================================================================
function renderRevenueTable() {
  const search = (document.getElementById('revSearch')?.value || '').toLowerCase();
  const cat    = document.getElementById('revCatFilter')?.value || '';
  const sort   = document.getElementById('revSort')?.value || 'date-desc';

  let items = userData.revenues.filter(r =>
    (r.description.toLowerCase().includes(search) || r.category.toLowerCase().includes(search)) &&
    (!cat || r.category === cat)
  );
  items = sortItems(items, sort);

  setEl('revTotal',      fmt(sum(userData.revenues)));
  setEl('revMonthTotal', fmt(sumCurrentMonth(userData.revenues)));
  setEl('revCount',      userData.revenues.length);

  const tbody = document.getElementById('revenueTbody');
  const empty = document.getElementById('revEmpty');
  if (!tbody) return;

  if (items.length === 0) {
    tbody.innerHTML = '';
    if (empty) empty.style.display = 'flex';
  } else {
    if (empty) empty.style.display = 'none';
    tbody.innerHTML = items.map(r => `
      <tr>
        <td class="td-date">${fmtDate(r.date)}</td>
        <td>${escHtml(r.description)}</td>
        <td><span class="category-badge">${escHtml(r.category)}</span></td>
        <td class="text-right"><span class="td-amount revenue">${fmt(r.amount)}</span></td>
        <td class="text-center">
          <div class="action-btns">
            <button class="action-btn edit"   onclick="openEditModal('revenue','${r.id}')"   title="Edit">  <i class="material-icons-round">edit</i>  </button>
            <button class="action-btn delete" onclick="openDeleteModal('revenue','${r.id}')" title="Delete"><i class="material-icons-round">delete</i></button>
          </div>
        </td>
      </tr>`).join('');
  }
}

// ================================================================
// EXPENSES TABLE
// ================================================================
function renderExpensesTable() {
  const search = (document.getElementById('expSearch')?.value || '').toLowerCase();
  const cat    = document.getElementById('expCatFilter')?.value || '';
  const sort   = document.getElementById('expSort')?.value || 'date-desc';

  let items = userData.expenses.filter(e =>
    (e.description.toLowerCase().includes(search) || e.category.toLowerCase().includes(search)) &&
    (!cat || e.category === cat)
  );
  items = sortItems(items, sort);

  setEl('expTotal',      fmt(sum(userData.expenses)));
  setEl('expMonthTotal', fmt(sumCurrentMonth(userData.expenses)));
  setEl('expCount',      userData.expenses.length);

  const tbody = document.getElementById('expensesTbody');
  const empty = document.getElementById('expEmpty');
  if (!tbody) return;

  if (items.length === 0) {
    tbody.innerHTML = '';
    if (empty) empty.style.display = 'flex';
  } else {
    if (empty) empty.style.display = 'none';
    tbody.innerHTML = items.map(e => `
      <tr>
        <td class="td-date">${fmtDate(e.date)}</td>
        <td>${escHtml(e.description)}</td>
        <td><span class="category-badge">${escHtml(e.category)}</span></td>
        <td class="text-right"><span class="td-amount expense">${fmt(e.amount)}</span></td>
        <td class="text-center">
          <div class="action-btns">
            <button class="action-btn edit"   onclick="openEditModal('expense','${e.id}')"   title="Edit">  <i class="material-icons-round">edit</i>  </button>
            <button class="action-btn delete" onclick="openDeleteModal('expense','${e.id}')" title="Delete"><i class="material-icons-round">delete</i></button>
          </div>
        </td>
      </tr>`).join('');
  }
}

// ================================================================
// ALLOWANCES TABLE
// ================================================================
function renderAllowancesTable() {
  const search = (document.getElementById('allowSearch')?.value || '').toLowerCase();
  const cat    = document.getElementById('allowCatFilter')?.value || '';
  const sort   = document.getElementById('allowSort')?.value || 'date-desc';

  let items = userData.allowances.filter(a =>
    (a.description.toLowerCase().includes(search) || a.category.toLowerCase().includes(search)) &&
    (!cat || a.category === cat)
  );
  items = sortItems(items, sort);

  setEl('allowTotal',      fmt(sum(userData.allowances)));
  setEl('allowMonthTotal', fmt(sumCurrentMonth(userData.allowances)));
  setEl('allowCount',      userData.allowances.length);

  const tbody = document.getElementById('allowancesTbody');
  const empty = document.getElementById('allowEmpty');
  if (!tbody) return;

  if (items.length === 0) {
    tbody.innerHTML = '';
    if (empty) empty.style.display = 'flex';
  } else {
    if (empty) empty.style.display = 'none';
    tbody.innerHTML = items.map(a => `
      <tr>
        <td class="td-date">${fmtDate(a.date)}</td>
        <td>${escHtml(a.description)}</td>
        <td><span class="category-badge">${escHtml(a.category)}</span></td>
        <td class="text-right"><span class="td-amount allowance">${fmt(a.amount)}</span></td>
        <td class="text-center">
          <div class="action-btns">
            <button class="action-btn edit"   onclick="openEditModal('allowance','${a.id}')"   title="Edit">  <i class="material-icons-round">edit</i>  </button>
            <button class="action-btn delete" onclick="openDeleteModal('allowance','${a.id}')" title="Delete"><i class="material-icons-round">delete</i></button>
          </div>
        </td>
      </tr>`).join('');
  }
}

// ================================================================
// NET SUMMARY
// ================================================================
function renderSummary() {
  const year = selectedYear;
  setEl('selectedYear', year);

  const btnNext = document.getElementById('btnNextYear');
  if (btnNext) {
    btnNext.disabled = year >= new Date().getFullYear();
  }

  const yRev   = sumByYear(userData.revenues, year);
  const yExp   = sumByYear(userData.expenses, year);
  const yAllow = sumByYear(userData.allowances, year);
  const yNet   = yRev + yAllow - yExp;

  setEl('yearRevenue',    fmt(yRev));
  setEl('yearExpenses',   fmt(yExp));
  setEl('yearAllowances', fmt(yAllow));
  setEl('yearNetAmount',  fmt(Math.abs(yNet)));

  const ynCard  = document.getElementById('yearNetCard');
  const ynLabel = document.getElementById('yearNetLabel');
  const ynIcon  = document.getElementById('yearNetIcon');
  if (yNet >= 0) {
    if (ynCard)  ynCard.className  = 'summary-card net-card income';
    if (ynLabel) ynLabel.textContent = 'Net Income';
    if (ynIcon)  ynIcon.textContent  = 'trending_up';
  } else {
    if (ynCard)  ynCard.className  = 'summary-card net-card loss';
    if (ynLabel) ynLabel.textContent = 'Net Loss';
    if (ynIcon)  ynIcon.textContent  = 'trending_down';
  }

  // Calculate and display yearly trends (vs previous year)
  updateYearTrendElement('yearRevenueTrend', userData.revenues, year);
  updateYearTrendElement('yearExpensesTrend', userData.expenses, year);
  updateYearTrendElement('yearAllowancesTrend', userData.allowances, year);
  updateYearNetTrendElement('yearNetTrend', year);

  renderNetChart(year);
  renderSummaryTable(year);
}

function renderNetChart(year) {
  year = year || selectedYear;
  const ctx = document.getElementById('netChart');
  if (!ctx) return;
  if (chartInstances.net) { chartInstances.net.destroy(); chartInstances.net = null; }

  const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const netData = MONTHS.map((_, idx) => {
    const key = `${year}-${String(idx+1).padStart(2,'0')}`;
    return sumByMonth(userData.revenues, key) + sumByMonth(userData.allowances, key) - sumByMonth(userData.expenses, key);
  });

  const tc  = chartTextColor();
  const gc  = chartGridColor();
  const ttBg = chartTooltipBg();
  const ttTx = chartTooltipText();
  chartInstances.net = new Chart(ctx, {
    type: 'line',
    data: {
      labels: MONTHS,
      datasets: [{
        label: 'Net',
        data: netData,
        borderColor: '#3b82f6',
        backgroundColor: 'rgba(59, 130, 246, 0.06)',
        borderWidth: 2.5,
        tension: 0.38,
        fill: true,
        pointBackgroundColor: '#3b82f6',
        pointBorderColor:     '#60a5fa',
        pointRadius: 4.5,
        pointHoverRadius: 7.5
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: ttBg,
          borderColor: isDark() ? 'rgba(59, 130, 246, 0.2)' : 'rgba(59, 130, 246, 0.15)',
          borderWidth: 1,
          titleColor: ttTx,
          bodyColor: tc,
          padding: 12, cornerRadius: 8,
          callbacks: {
            label: ctx => {
              const v = ctx.parsed.y;
              return ` ${v >= 0 ? 'Net Income' : 'Net Loss'}: ${fmt(Math.abs(v))}`;
            }
          }
        }
      },
      scales: {
        x: { grid:{ color:gc, drawBorder:false }, ticks:{ color:tc, font:{ family:'Inter', size:11 } } },
        y: {
          grid:{ color:gc, drawBorder:false },
          ticks:{
            color:tc, font:{ family:'Inter', size:11 },
            callback: v => '$'+(v>=1000?(v/1000).toFixed(1)+'k':v<-999?(v/1000).toFixed(1)+'k':v)
          }
        }
      }
    }
  });
}

function renderSummaryTable(year) {
  const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const SHORT  = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const tbody  = document.getElementById('summaryTbody');
  if (!tbody) return;

  tbody.innerHTML = MONTHS.map((m, idx) => {
    const key = `${year}-${String(idx+1).padStart(2,'0')}`;
    const r   = sumByMonth(userData.revenues,   key);
    const e   = sumByMonth(userData.expenses,   key);
    const a   = sumByMonth(userData.allowances, key);
    const net = r + a - e;
    const hasData = r > 0 || e > 0 || a > 0;

    if (!hasData) return `
      <tr style="opacity:0.35">
        <td><strong>${SHORT[idx]}</strong></td>
        <td class="text-right">—</td><td class="text-right">—</td>
        <td class="text-right">—</td><td class="text-right">—</td>
        <td class="text-center"><span class="status-badge zero">No Data</span></td>
      </tr>`;

    return `
      <tr>
        <td><strong>${SHORT[idx]}</strong></td>
        <td class="text-right" style="color:#60a5fa">${fmt(r)}</td>
        <td class="text-right" style="color:#93c5fd">${fmt(a)}</td>
        <td class="text-right" style="color:#bfdbfe">${fmt(e)}</td>
        <td class="text-right ${net >= 0 ? 'net-positive' : 'net-negative'}">${net >= 0 ? '+' : '–'}${fmt(Math.abs(net))}</td>
        <td class="text-center">
          <span class="status-badge ${net > 0 ? 'income' : net < 0 ? 'loss' : 'zero'}">
            ${net > 0 ? '▲ Income' : net < 0 ? '▼ Loss' : '= Break Even'}
          </span>
        </td>
      </tr>`;
  }).join('');
}

function changeYear(delta) {
  const currentYear = new Date().getFullYear();
  if (selectedYear + delta > currentYear) {
    showToast('Cannot select future years.', 'error');
    return;
  }
  selectedYear += delta;
  renderSummary();
}

// ================================================================
// MODAL: ADD / EDIT
// ================================================================
function openModal(type) {
  editTarget = null;
  document.getElementById('txId').value          = '';
  document.getElementById('txType').value        = type;
  document.getElementById('txDate').value        = todayStr();
  document.getElementById('txForm').reset();
  document.getElementById('txDate').value        = todayStr();
  document.getElementById('txSaveBtnText').textContent = 'Save';

  const titles = { revenue:'Add Revenue', expense:'Add Expense', allowance:'Add Allowance' };
  setEl('modalTitle', titles[type]);

  const btn = document.getElementById('txSaveBtn');
  if (btn) {
    btn.style.background = type === 'expense' ? '#ef4444' : type === 'allowance' ? '#f59e0b' : '';
  }

  populateCategorySelect(type, '');
  document.getElementById('modalOverlay').classList.add('open');
}

function openEditModal(type, id) {
  const arr  = getArray(type);
  const item = arr.find(x => x.id === id);
  if (!item) return;

  editTarget = { type, id };
  document.getElementById('txId').value          = id;
  document.getElementById('txType').value        = type;
  document.getElementById('txAmount').value      = item.amount;
  document.getElementById('txDate').value        = item.date;
  document.getElementById('txDescription').value = item.description;
  document.getElementById('txSaveBtnText').textContent = 'Update';

  const titles = { revenue:'Edit Revenue', expense:'Edit Expense', allowance:'Edit Allowance' };
  setEl('modalTitle', titles[type]);

  const btn = document.getElementById('txSaveBtn');
  if (btn) btn.style.background = '';

  populateCategorySelect(type, item.category);
  document.getElementById('modalOverlay').classList.add('open');
}

function populateCategorySelect(type, selected) {
  const sel = document.getElementById('txCategory');
  if (!sel) return;
  sel.innerHTML = '<option value="">Select category</option>';
  CATEGORIES[type].forEach(cat => {
    const opt = document.createElement('option');
    opt.value = cat; opt.textContent = cat;
    if (cat === selected) opt.selected = true;
    sel.appendChild(opt);
  });
}

function closeModal(e) {
  if (e.target === document.getElementById('modalOverlay')) closeModalDirect();
}
function closeModalDirect() {
  document.getElementById('modalOverlay').classList.remove('open');
  editTarget = null;
}

function handleTransactionSave(e) {
  e.preventDefault();
  const type        = document.getElementById('txType').value;
  const id          = document.getElementById('txId').value;
  const amount      = parseFloat(document.getElementById('txAmount').value);
  const date        = document.getElementById('txDate').value;
  const description = document.getElementById('txDescription').value.trim();
  const category    = document.getElementById('txCategory').value;

  if (!category)  { showToast('Please select a category.', 'error'); return; }
  if (!(amount > 0)) { showToast('Amount must be greater than 0.', 'error'); return; }

  const arr = getArray(type);
  if (id) {
    const idx = arr.findIndex(x => x.id === id);
    if (idx > -1) arr[idx] = { ...arr[idx], amount, date, description, category };
    showToast('Transaction updated!', 'success');
  } else {
    arr.push({ id: 'tx_'+Date.now().toString(36)+'_'+Math.random().toString(36).substr(2,5), amount, date, description, category });
    showToast(`${cap(type)} added!`, 'success');
  }

  saveUserData();
  closeModalDirect();
  renderAll();
}

// ================================================================
// MODAL: DELETE
// ================================================================
function openDeleteModal(type, id) {
  deleteTarget = { type, id };
  document.getElementById('deleteOverlay').classList.add('open');
}
function closeDeleteModal(e) {
  if (e.target === document.getElementById('deleteOverlay')) closeDeleteDirect();
}
function closeDeleteDirect() {
  document.getElementById('deleteOverlay').classList.remove('open');
  deleteTarget = null;
}
function confirmDelete() {
  if (!deleteTarget) return;
  const arr = getArray(deleteTarget.type);
  const idx = arr.findIndex(x => x.id === deleteTarget.id);
  if (idx > -1) arr.splice(idx, 1);
  saveUserData();
  closeDeleteDirect();
  renderAll();
  showToast('Transaction deleted.', 'info');
}

// ================================================================
// TOAST
// ================================================================
function showToast(message, type = 'success') {
  const icons = { success:'check_circle', error:'error', info:'info' };
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<div class="toast-icon"><i class="material-icons-round">${icons[type]||'info'}</i></div><span class="toast-msg">${message}</span>`;
  document.getElementById('toastContainer').appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
    el.style.opacity = '0';
    el.style.transform = 'translateX(50px)';
    setTimeout(() => el.remove(), 300);
  }, 3000);
}

// ================================================================
// UTILITIES
// ================================================================
function getArray(type) {
  if (type === 'revenue')   return userData.revenues;
  if (type === 'expense')   return userData.expenses;
  if (type === 'allowance') return userData.allowances;
  return [];
}
function sum(arr) { return arr.reduce((a,x) => a + parseFloat(x.amount||0), 0); }
function sumByMonth(arr, monthStr) {
  return arr.filter(x => x.date && x.date.startsWith(monthStr)).reduce((a,x) => a + parseFloat(x.amount||0), 0);
}
function sumByYear(arr, year) {
  return arr.filter(x => x.date && x.date.startsWith(String(year))).reduce((a,x) => a + parseFloat(x.amount||0), 0);
}
function sumCurrentMonth(arr) {
  const n = new Date();
  return sumByMonth(arr, `${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}`);
}
function getLast6Months() {
  const now = new Date(), res = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth()-i, 1);
    res.push(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`);
  }
  return res;
}
function formatMonthLabel(s) {
  const [y,m] = s.split('-');
  return new Date(+y, +m-1, 1).toLocaleDateString('en-US', { month:'short', year:'2-digit' });
}
function fmt(v) {
  return '$'+parseFloat(v||0).toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 });
}
function fmtDate(s) {
  if (!s) return '—';
  return new Date(s+'T00:00:00').toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' });
}
function todayStr() { return new Date().toISOString().split('T')[0]; }
function escHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function cap(s) { return s.charAt(0).toUpperCase()+s.slice(1); }
function sortItems(arr, sort) {
  return [...arr].sort((a,b) => {
    if (sort==='date-desc')   return new Date(b.date)-new Date(a.date);
    if (sort==='date-asc')    return new Date(a.date)-new Date(b.date);
    if (sort==='amount-desc') return parseFloat(b.amount)-parseFloat(a.amount);
    if (sort==='amount-asc')  return parseFloat(a.amount)-parseFloat(b.amount);
    return 0;
  });
}

function sumMonthOffset(arr, offset) {
  const d = new Date();
  d.setMonth(d.getMonth() - offset);
  const monthStr = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
  return sumByMonth(arr, monthStr);
}

function updateTrendElement(id, arr) {
  const cur = sumMonthOffset(arr, 0);
  const prev = sumMonthOffset(arr, 1);
  const el = document.getElementById(id);
  if (!el) return;

  if (prev === 0) {
    el.innerHTML = cur > 0 ? '+100.0% <i class="material-icons-round">trending_up</i>' : '0.0% <i class="material-icons-round">trending_flat</i>';
    el.className = 'card-trend neutral';
    return;
  }

  const diff = ((cur - prev) / prev) * 100;
  const val = Math.abs(diff).toFixed(1) + '%';
  if (diff > 0) {
    el.innerHTML = `${val} <i class="material-icons-round">trending_up</i>`;
    el.className = 'card-trend positive';
  } else if (diff < 0) {
    el.innerHTML = `${val} <i class="material-icons-round">trending_down</i>`;
    el.className = 'card-trend negative';
  } else {
    el.innerHTML = `0.0% <i class="material-icons-round">trending_flat</i>`;
    el.className = 'card-trend neutral';
  }
}

function updateNetTrendElement(id) {
  const curRev = sumMonthOffset(userData.revenues, 0);
  const curAll = sumMonthOffset(userData.allowances, 0);
  const curExp = sumMonthOffset(userData.expenses, 0);
  const curNet = curRev + curAll - curExp;

  const prevRev = sumMonthOffset(userData.revenues, 1);
  const prevAll = sumMonthOffset(userData.allowances, 1);
  const prevExp = sumMonthOffset(userData.expenses, 1);
  const prevNet = prevRev + prevAll - prevExp;

  const el = document.getElementById(id);
  if (!el) return;

  if (prevNet === 0) {
    el.innerHTML = curNet > 0 ? '+100.0% <i class="material-icons-round">trending_up</i>' : curNet < 0 ? '-100.0% <i class="material-icons-round">trending_down</i>' : '0.0% <i class="material-icons-round">trending_flat</i>';
    el.className = 'card-trend neutral';
    return;
  }

  const diff = ((curNet - prevNet) / Math.abs(prevNet)) * 100;
  const val = Math.abs(diff).toFixed(1) + '%';
  if (diff > 0) {
    el.innerHTML = `${val} <i class="material-icons-round">trending_up</i>`;
    el.className = 'card-trend positive';
  } else if (diff < 0) {
    el.innerHTML = `${val} <i class="material-icons-round">trending_down</i>`;
    el.className = 'card-trend negative';
  } else {
    el.innerHTML = `0.0% <i class="material-icons-round">trending_flat</i>`;
    el.className = 'card-trend neutral';
  }
}

function updateYearTrendElement(id, arr, year) {
  const cur = sumByYear(arr, year);
  const prev = sumByYear(arr, year - 1);
  const el = document.getElementById(id);
  if (!el) return;

  if (prev === 0) {
    el.innerHTML = cur > 0 ? '+100.0% <i class="material-icons-round">trending_up</i>' : '0.0% <i class="material-icons-round">trending_flat</i>';
    el.className = 'card-trend neutral';
    return;
  }

  const diff = ((cur - prev) / prev) * 100;
  const val = Math.abs(diff).toFixed(1) + '%';
  if (diff > 0) {
    el.innerHTML = `${val} <i class="material-icons-round">trending_up</i>`;
    el.className = 'card-trend positive';
  } else if (diff < 0) {
    el.innerHTML = `${val} <i class="material-icons-round">trending_down</i>`;
    el.className = 'card-trend negative';
  } else {
    el.innerHTML = `0.0% <i class="material-icons-round">trending_flat</i>`;
    el.className = 'card-trend neutral';
  }
}

function updateYearNetTrendElement(id, year) {
  const curRev = sumByYear(userData.revenues, year);
  const curAll = sumByYear(userData.allowances, year);
  const curExp = sumByYear(userData.expenses, year);
  const curNet = curRev + curAll - curExp;

  const prevRev = sumByYear(userData.revenues, year - 1);
  const prevAll = sumByYear(userData.allowances, year - 1);
  const prevExp = sumByYear(userData.expenses, year - 1);
  const prevNet = prevRev + prevAll - prevExp;

  const el = document.getElementById(id);
  if (!el) return;

  if (prevNet === 0) {
    el.innerHTML = curNet > 0 ? '+100.0% <i class="material-icons-round">trending_up</i>' : curNet < 0 ? '-100.0% <i class="material-icons-round">trending_down</i>' : '0.0% <i class="material-icons-round">trending_flat</i>';
    el.className = 'card-trend neutral';
    return;
  }

  const diff = ((curNet - prevNet) / Math.abs(prevNet)) * 100;
  const val = Math.abs(diff).toFixed(1) + '%';
  if (diff > 0) {
    el.innerHTML = `${val} <i class="material-icons-round">trending_up</i>`;
    el.className = 'card-trend positive';
  } else if (diff < 0) {
    el.innerHTML = `${val} <i class="material-icons-round">trending_down</i>`;
    el.className = 'card-trend negative';
  } else {
    el.innerHTML = `0.0% <i class="material-icons-round">trending_flat</i>`;
    el.className = 'card-trend neutral';
  }
}
