var PALETTE = [
  '#378ADD','#1D9E75','#D85A30','#BA7517','#533AB7',
  '#D4537E','#639922','#E24B4A','#0F6E56','#854F0B',
  '#185FA5','#3B6D11','#993556','#3C3489','#A32D2D'
];

var STORAGE_KEY = 'budget_history_v1';
var state = { income: [], expenses: [], recreation: [], savings: [], nextId: 1 };
var monthHistory = [];
var chartMode = 'spending';

function loadHistory() {
  try { var r = localStorage.getItem(STORAGE_KEY); if (r) monthHistory = JSON.parse(r); } catch(e) { monthHistory = []; }
}
function persistHistory() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(monthHistory)); } catch(e) {}
}

function fmt(n) { return '$' + Math.abs(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}); }
function pct(v, total) { return total > 0 ? Math.round(v / total * 100) : 0; }
function getMonthKey(d) { return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0'); }
function escHtml(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

function drawPie(canvasEl, segments) {
  var ctx = canvasEl.getContext('2d');
  var W = canvasEl.width, H = canvasEl.height;
  ctx.clearRect(0,0,W,H);
  var total = segments.reduce(function(s,x){return s+x.value;},0);
  if (total <= 0) { ctx.fillStyle = '#e0e0e0'; ctx.beginPath(); ctx.arc(W/2,H/2,W/2-4,0,Math.PI*2); ctx.fill(); return; }
  var angle = -Math.PI / 2;
  var cx = W/2, cy = H/2, r = W/2 - 3;
  segments.forEach(function(seg) {
    var slice = (seg.value / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, angle, angle + slice);
    ctx.closePath();
    ctx.fillStyle = seg.color;
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
    angle += slice;
  });
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.45, 0, Math.PI*2);
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--bg-secondary').trim() || '#f4f4f4';
  ctx.fill();
}

function buildSegments(mode, incomeArr, expArr, recArr) {
  var segs = [];
  var ci = 0;
  if (mode === 'income' || mode === 'all') {
    incomeArr.forEach(function(item) { segs.push({ label: item.name, value: item.amount, color: PALETTE[ci++ % PALETTE.length], cat: 'income' }); });
  }
  if (mode === 'spending' || mode === 'all') {
    expArr.forEach(function(item) { segs.push({ label: item.name, value: item.amount, color: PALETTE[ci++ % PALETTE.length], cat: 'expense' }); });
    recArr.forEach(function(item) { segs.push({ label: item.name, value: item.amount, color: PALETTE[ci++ % PALETTE.length], cat: 'rec' }); });
  }
  return segs;
}

function renderMainChart() {
  var canvas = document.getElementById('main-pie');
  var legend = document.getElementById('main-legend');
  if (!canvas) return;

  var segs = buildSegments(chartMode, state.income, state.expenses, state.recreation);
  drawPie(canvas, segs);

  var total = segs.reduce(function(s,x){return s+x.value;},0);
  if (segs.length === 0 || total === 0) {
    legend.innerHTML = '<div class="chart-empty">Add entries to see the chart</div>';
    return;
  }
  legend.innerHTML = segs.map(function(s) {
    return '<div class="legend-item">' +
      '<span class="legend-dot" style="background:' + s.color + '"></span>' +
      '<span class="legend-label">' + escHtml(s.label) + '</span>' +
      '<span class="legend-pct">' + pct(s.value, total) + '%</span>' +
    '</div>';
  }).join('');
}

function setChartMode(mode) {
  chartMode = mode;
  document.querySelectorAll('.chart-tab').forEach(function(t,i) {
    t.classList.toggle('active', ['spending','income','all'][i] === mode);
  });
  renderMainChart();
}

/* ── OVERVIEW STATS ── */
var totalIncome, totalExpenses, totalRec, totalOut, net;
function update(){
	totalIncome   = state.income.reduce(function(s,i){return s+i.amount;},0);
	totalExpenses = state.expenses.reduce(function(s,i){return s+i.amount;},0);
	totalRec      = state.recreation.reduce(function(s,i){return s+i.amount;},0);
	totalOut      = totalExpenses + totalRec;
	net           = totalIncome - totalOut;
}
function renderOverviewStats() {
	var el = document.getElementById('overview-stats');
	if (!el) return;
	update();
  el.innerHTML =
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
      '<div class="history-stat"><div class="history-stat-label">Total income</div><div class="history-stat-val amount-pos">' + fmt(totalIncome) + '</div></div>' +
      '<div class="history-stat"><div class="history-stat-label">Total expenses</div><div class="history-stat-val amount-neg">' + fmt(totalExpenses) + '</div></div>' +
      '<div class="history-stat"><div class="history-stat-label">Recreation</div><div class="history-stat-val amount-neg">' + fmt(totalRec) + '</div></div>' +
      '<div class="history-stat"><div class="history-stat-label">Net</div><div class="history-stat-val ' + (net>=0?'amount-pos':'amount-neg') + '">' + (net>=0?'+':'-') + fmt(net) + '</div></div>' +
    '</div>';
}

/* ── SUMMARY BAR ── */
function updateSummary() {
	update();
  document.getElementById('total-income').textContent   = fmt(totalIncome);
  document.getElementById('total-expenses').textContent = fmt(totalOut);
  var remEl = document.getElementById('remaining');
  remEl.textContent = (net < 0 ? '-' : '') + fmt(net);
  remEl.className = 'balance-amount' + (net < 0 ? ' negative' : '');

  document.getElementById('income-total-label').textContent  = fmt(totalIncome)   + ' / month';
  document.getElementById('expense-total-label').textContent = fmt(totalExpenses) + ' / month';
  document.getElementById('rec-total-label').textContent     = fmt(totalRec)      + ' / month';
  document.getElementById('savings-total-label').textContent = state.savings.length + ' active';

  renderMainChart();
  renderOverviewStats();
}

/* ── ITEM LISTS ── */
function stateKey(type) { return type === 'expense' ? 'expenses' : type; }

function renderList(type) {
  var list  = document.getElementById(type + '-list');
  var empty = document.getElementById(type + '-empty');
  var items = state[stateKey(type)];
  list.innerHTML = '';
  empty.style.display = items.length === 0 ? 'block' : 'none';
  var isIncome = type === 'income';
  items.forEach(function(item) {
    var div = document.createElement('div');
    div.className = 'item';
    div.innerHTML =
      '<div class="item-icon ' + (isIncome ? 'icon-green' : 'icon-red') + '">' + (isIncome ? '↑' : '↓') + '</div>' +
      '<span class="item-label">' + escHtml(item.name) + '</span>' +
      '<span class="item-amount ' + (isIncome ? 'amount-pos' : 'amount-neg') + '">' + (isIncome ? '+' : '-') + fmt(item.amount) + '</span>' +
      '<button class="item-del" onclick="deleteItem(\'' + type + '\',' + item.id + ')">×</button>';
    list.appendChild(div);
  });
}

function addItem(type) {
  var nameEl = document.getElementById(type + '-name');
  var amtEl  = document.getElementById(type + '-amt');
  var name   = nameEl.value.trim();
  var amount = parseFloat(amtEl.value);
  if (!name || isNaN(amount) || amount <= 0) return;
  state[stateKey(type)].push({ id: state.nextId++, name: name, amount: amount });
  nameEl.value = ''; amtEl.value = '';
  renderList(type);
  updateSummary();
}

function deleteItem(type, id) {
  state[stateKey(type)] = state[stateKey(type)].filter(function(i){return i.id!==id;});
  renderList(type);
  updateSummary();
}

/* ── RECREATION ── */
function addRec() {
  var nameEl  = document.getElementById('rec-name');
  var amtEl   = document.getElementById('rec-amt');
  var name    = nameEl.value.trim();
  var amount  = parseFloat(amtEl.value);
  if (!name || isNaN(amount) || amount <= 0) return;
  var expensive = amount >= 200;
  state.recreation.push({ id: state.nextId++, name: name, amount: amount, expensive: expensive });
  nameEl.value = ''; amtEl.value = '';
  renderRecList();
  updateSummary();
  if (expensive) promptSavingsGoal(name, amount);
}

function renderRecList() {
  var list  = document.getElementById('rec-list');
  var empty = document.getElementById('rec-empty');
  list.innerHTML = '';
  empty.style.display = state.recreation.length === 0 ? 'block' : 'none';
  state.recreation.forEach(function(item) {
    var div = document.createElement('div');
    div.className = 'item';
    div.innerHTML =
      '<div class="item-icon icon-blue">★</div>' +
      '<span class="item-label">' + escHtml(item.name) + '</span>' +
      '<span class="rec-tag ' + (item.expensive ? 'expensive' : 'casual') + '">' + (item.expensive ? 'pricey' : 'casual') + '</span>' +
      '<span class="item-amount amount-neg">-' + fmt(item.amount) + '</span>' +
      '<button class="item-del" onclick="deleteRec(' + item.id + ')">×</button>';
    list.appendChild(div);
  });
}

function deleteRec(id) {
  state.recreation = state.recreation.filter(function(i){return i.id!==id;});
  renderRecList();
  updateSummary();
}

/* ── SAVINGS ── */
function promptSavingsGoal(name, monthlyAmt) {
  switchTab('savings');
  document.getElementById('goal-name').value      = name + ' excursion';
  document.getElementById('goal-target').value    = Math.round(monthlyAmt * 6);
  document.getElementById('goal-monthly').value   = Math.round(monthlyAmt);
  document.getElementById('goal-saved-in').value  = '0';
  document.getElementById('add-goal-form').style.display = 'block';
}

function toggleAddGoal() {
  var f = document.getElementById('add-goal-form');
  f.style.display = f.style.display === 'none' ? 'block' : 'none';
}

function addGoal() {
  var name    = document.getElementById('goal-name').value.trim();
  var target  = parseFloat(document.getElementById('goal-target').value);
  var saved   = parseFloat(document.getElementById('goal-saved-in').value) || 0;
  var monthly = parseFloat(document.getElementById('goal-monthly').value)  || 0;
  if (!name || isNaN(target) || target <= 0) return;
  state.savings.push({ id: state.nextId++, name: name, target: target, saved: saved, monthly: monthly });
  ['goal-name','goal-target','goal-saved-in','goal-monthly'].forEach(function(id){ document.getElementById(id).value=''; });
  document.getElementById('add-goal-form').style.display = 'none';
  renderSavings();
  updateSummary();
}

function contribute(id) {
  var input = document.getElementById('contrib-' + id);
  var amt   = parseFloat(input.value);
  if (isNaN(amt) || amt <= 0) return;
  var goal  = state.savings.find(function(s){return s.id===id;});
  if (!goal) return;
  goal.saved  = Math.min(goal.saved + amt, goal.target);
  input.value = '';
  renderSavings();
}

function deleteGoal(id) {
  state.savings = state.savings.filter(function(s){return s.id!==id;});
  renderSavings();
  updateSummary();
}

function renderSavings() {
  var list  = document.getElementById('savings-list');
  var empty = document.getElementById('savings-empty');
  list.innerHTML = '';
  empty.style.display = state.savings.length === 0 ? 'block' : 'none';
  state.savings.forEach(function(goal) {
    var p        = Math.round((goal.saved / goal.target) * 100);
    var rem      = goal.target - goal.saved;
    var mLeft    = goal.monthly > 0 ? Math.ceil(rem / goal.monthly) : null;
    var done     = goal.saved >= goal.target;
    var div      = document.createElement('div');
    div.className = 'savings-card';
    div.innerHTML =
      '<div class="savings-card-header"><div>' +
        '<div class="savings-name">' + escHtml(goal.name) + (done?' ✓':'') + '</div>' +
        '<div class="savings-meta">' + fmt(goal.saved) + ' saved of ' + fmt(goal.target) +
          (mLeft && !done ? ' · ~'+mLeft+' mo to go' : done ? ' · Goal reached!' : '') + '</div>' +
      '</div><button class="savings-del" onclick="deleteGoal('+goal.id+')">×</button></div>' +
      '<div class="savings-progress-bg"><div class="savings-progress-fill'+(done?' complete':'')+'" style="width:'+p+'%"></div></div>' +
      '<div class="savings-footer"><span class="savings-pct">'+p+'%</span>' +
      (!done ? '<div class="savings-contrib"><input class="contrib-input" id="contrib-'+goal.id+'" type="number" placeholder="Add $" min="0" /><button class="contrib-btn" onclick="contribute('+goal.id+')">Add</button></div>' : '') +
      '</div>';
    list.appendChild(div);
  });
  updateSummary();
}

/* ── HISTORY / SAVE ── */
function confirmSaveMonth() {
  var now = new Date();
  var label = now.toLocaleString('default',{month:'long',year:'numeric'});
  var existing = monthHistory.find(function(h){return h.monthKey===getMonthKey(now);});
  document.getElementById('dialog-desc').textContent = existing
    ? 'A snapshot for '+label+' already exists. Saving again will replace it.'
    : 'This will save a snapshot of '+label+'. You can view it anytime in History.';
  document.getElementById('save-overlay').classList.add('show');
}

function closeDialog() { document.getElementById('save-overlay').classList.remove('show'); }

function saveMonth() {
  closeDialog();
  var now = new Date();
  var key = getMonthKey(now);
  var ti  = state.income.reduce(function(s,i){return s+i.amount;},0);
  var te  = state.expenses.reduce(function(s,i){return s+i.amount;},0);
  var tr  = state.recreation.reduce(function(s,i){return s+i.amount;},0);

  // Build full segment data for all 3 pie modes so history can render them
  var snap = {
    monthKey:   key,
    label:      now.toLocaleString('default',{month:'long',year:'numeric'}),
    savedAt:    now.toISOString(),
    totals:     { income: ti, expenses: te, recreation: tr },
    income:     JSON.parse(JSON.stringify(state.income)),
    expenses:   JSON.parse(JSON.stringify(state.expenses)),
    recreation: JSON.parse(JSON.stringify(state.recreation)),
    savings:    JSON.parse(JSON.stringify(state.savings))
  };

  var idx = monthHistory.findIndex(function(h){return h.monthKey===key;});
  if (idx >= 0) monthHistory[idx] = snap; else monthHistory.unshift(snap);
  persistHistory();
  renderHistoryList();
  showToast('Month saved to history');
}

function deleteHistoryEntry(key) {
  monthHistory = monthHistory.filter(function(h){return h.monthKey!==key;});
  persistHistory();
  renderHistoryList();
  showToast('Entry deleted');
}

function toggleHistoryCard(key) {
  var body = document.getElementById('hbody-' + key);
  var chev = document.getElementById('hchev-' + key);
  if (!body) return;
  var isOpen = body.classList.toggle('open');
  chev.classList.toggle('open', isOpen);
  if (isOpen) {
    // draw mini pie after expand so canvas is visible
    setTimeout(function() { drawHistoryPie(key); }, 30);
  }
}

function drawHistoryPie(key) {
  var snap = monthHistory.find(function(h){return h.monthKey===key;});
  if (!snap) return;
  var canvas = document.getElementById('hpie-' + key);
  if (!canvas) return;
  var segs = buildSegments('all', snap.income, snap.expenses, snap.recreation);
  drawPie(canvas, segs);
}

function renderHistoryList() {
  var list    = document.getElementById('history-list');
  var empty   = document.getElementById('history-empty');
  var countEl = document.getElementById('history-count-label');
  list.innerHTML = '';
  empty.style.display = monthHistory.length === 0 ? 'block' : 'none';
  countEl.textContent = monthHistory.length + (monthHistory.length===1?' month':' months');

  monthHistory.forEach(function(snap) {
    var net     = snap.totals.income - snap.totals.expenses - snap.totals.recreation;
    var safeKey = snap.monthKey;

    // build legend for mini pie (all items)
    var allSegs = buildSegments('all', snap.income, snap.expenses, snap.recreation);
    var totalSeg = allSegs.reduce(function(s,x){return s+x.value;},0);
    var miniLegend = allSegs.map(function(s) {
      return '<div class="mini-legend-item"><span class="mini-legend-dot" style="background:'+s.color+'"></span>' + escHtml(s.label) + ' '+pct(s.value,totalSeg)+'%</div>';
    }).join('');

    var incomeRows = snap.income.map(function(i){ return '<div class="history-item"><span class="history-item-name">'+escHtml(i.name)+'</span><span class="history-item-amt amount-pos">+'+fmt(i.amount)+'</span></div>'; }).join('');
    var expRows    = snap.expenses.map(function(i){ return '<div class="history-item"><span class="history-item-name">'+escHtml(i.name)+'</span><span class="history-item-amt amount-neg">-'+fmt(i.amount)+'</span></div>'; }).join('');
    var recRows    = snap.recreation.map(function(i){ return '<div class="history-item"><span class="history-item-name">'+escHtml(i.name)+'</span><span class="history-item-amt amount-neg">-'+fmt(i.amount)+'</span></div>'; }).join('');
    var savRows    = snap.savings.map(function(g){ var p=Math.round((g.saved/g.target)*100); return '<div class="history-item"><span class="history-item-name">'+escHtml(g.name)+'</span><span class="history-item-amt" style="color:var(--text-secondary)">'+fmt(g.saved)+' / '+fmt(g.target)+' ('+p+'%)</span></div>'; }).join('');

    var card = document.createElement('div');
    card.className = 'history-card';
    card.innerHTML =
      '<div class="history-header" onclick="toggleHistoryCard(\''+safeKey+'\')">' +
        '<span class="history-month">'+escHtml(snap.label)+'</span>' +
        '<div class="history-right">' +
          '<span class="history-balance '+(net>=0?'pos':'neg')+'">'+(net>=0?'+':'-')+fmt(net)+'</span>' +
          '<button class="history-del" onclick="event.stopPropagation();deleteHistoryEntry(\''+safeKey+'\')">×</button>' +
          '<span class="history-chevron" id="hchev-'+safeKey+'">▼</span>' +
        '</div>' +
      '</div>' +
      '<div class="history-body" id="hbody-'+safeKey+'">' +
        '<div class="history-stat-row">' +
          '<div class="history-stat"><div class="history-stat-label">Income</div><div class="history-stat-val amount-pos">'+fmt(snap.totals.income)+'</div></div>' +
          '<div class="history-stat"><div class="history-stat-label">Expenses</div><div class="history-stat-val amount-neg">'+fmt(snap.totals.expenses)+'</div></div>' +
          '<div class="history-stat"><div class="history-stat-label">Recreation</div><div class="history-stat-val amount-neg">'+fmt(snap.totals.recreation)+'</div></div>' +
        '</div>' +
        (allSegs.length > 0 ?
          '<div class="history-section-title">Spending breakdown</div>' +
          '<div class="mini-chart-wrap"><div class="mini-chart-inner">' +
            '<canvas class="mini-pie" id="hpie-'+safeKey+'" width="90" height="90"></canvas>' +
            '<div class="mini-legend">'+miniLegend+'</div>' +
          '</div></div>'
        : '') +
        (incomeRows ? '<div class="history-section-title">Income</div>'+incomeRows : '') +
        (expRows    ? '<div class="history-section-title">Expenses</div>'+expRows   : '') +
        (recRows    ? '<div class="history-section-title">Recreation</div>'+recRows  : '') +
        (savRows    ? '<div class="history-section-title">Savings goals</div>'+savRows : '') +
      '</div>';

    list.appendChild(card);
  });
}

/* ── TABS ── */
function switchTab(name) {
  var names = ['overview','income','expenses','recreation','savings','history'];
  document.querySelectorAll('.tab').forEach(function(t,i){ t.classList.toggle('active', names[i]===name); });
  document.querySelectorAll('.panel').forEach(function(p){ p.classList.remove('active'); });
  document.getElementById('panel-'+name).classList.add('active');
  if (name === 'overview') renderMainChart();
}

/* ── TOAST ── */
var toastTimer;
function showToast(msg) {
  var t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){ t.classList.remove('show'); }, 2200);
}

/* ── CLOCK ── */
function updateClock() {
  var now = new Date(), h = now.getHours(), m = now.getMinutes();
  document.getElementById('clock').textContent = (h%12||12)+':'+String(m).padStart(2,'0')+' '+(h<12?'AM':'PM');
}
updateClock(); setInterval(updateClock, 10000);

document.getElementById('month-label').textContent = new Date().toLocaleString('default',{month:'long',year:'numeric'});

loadHistory();
renderHistoryList();
updateSummary();
