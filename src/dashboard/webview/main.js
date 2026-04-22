// src/dashboard/webview/main.js
/* global Chart, acquireVsCodeApi */

const vscode = acquireVsCodeApi();

// État local du dashboard
let allRecords = [];
let sessionTotal = 0;
let projectTotal = 0;
let proxyModeActive = false;
let chart = null;

// Initialise le graphique Chart.js d'évolution temporelle
function initChart() {
  const ctx = document.getElementById('timelineChart').getContext('2d');
  chart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [{
        label: 'CO₂ (g)',
        data: [],
        borderColor: '#4ec9b0',
        backgroundColor: 'rgba(78,201,176,0.1)',
        tension: 0.3,
        fill: true,
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: '#ccc', font: { size: 10 } } },
        y: { ticks: { color: '#ccc', font: { size: 10 } }, beginAtZero: true }
      }
    }
  });
}

// Groupe les records par jour pour alimenter le graphique
function buildChartData(records) {
  const byDay = {};
  // Fenêtre glissante des 7 derniers jours
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  records
    .filter(r => r.timestamp >= cutoff)
    .forEach(r => {
      const day = new Date(r.timestamp).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
      byDay[day] = (byDay[day] ?? 0) + r.co2Grams;
    });
  return { labels: Object.keys(byDay), values: Object.values(byDay) };
}

function renderTotals() {
  document.getElementById('sessionTotal').textContent = `${sessionTotal.toFixed(6)}g CO₂eq`;
  document.getElementById('projectTotal').textContent = `${projectTotal.toFixed(6)}g CO₂eq`;
}

function renderAgentBreakdown() {
  const byAgent = {};
  allRecords.forEach(r => {
    byAgent[r.agentId] = (byAgent[r.agentId] ?? 0) + r.co2Grams;
  });

  const container = document.getElementById('agentBreakdown');
  if (Object.keys(byAgent).length === 0) {
    container.innerHTML = '<p style="opacity:0.5">Aucune donnée</p>';
    return;
  }

  container.innerHTML = Object.entries(byAgent)
    .map(([agent, co2]) =>
      `<div class="agent-row"><span>${agent}</span><span>${co2.toFixed(6)}g</span></div>`
    ).join('');
}

function renderEvents() {
  const tbody = document.getElementById('eventsBody');
  // Vide le tableau avant re-rendu
  tbody.innerHTML = '';

  // Affiche les 50 événements les plus récents
  allRecords.slice(0, 50).forEach(r => {
    const time = new Date(r.timestamp).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const tokenLabel = r.breakdown.tokensAreReal
      ? String(r.breakdown.tokenCount)
      : `~${r.breakdown.tokenCount}`;

    const tr = document.createElement('tr');
    // Utilise addEventListener pour éviter l'injection via onclick inline
    tr.addEventListener('click', () => showBreakdown(r));

    const cells = [
      time,
      r.agentId,
      r.breakdown ? 'completion' : '—',
      tokenLabel,
      `${r.co2Grams.toFixed(6)}g`,
      '🔍',
    ];
    cells.forEach(text => {
      const td = document.createElement('td');
      td.textContent = text;
      tr.appendChild(td);
    });

    tbody.appendChild(tr);
  });
}

// Affiche le modal de breakdown pour un CarbonRecord donné
function showBreakdown(record) {
  const b = record.breakdown;
  const wattsPerToken = b.tokenCount > 0 ? (b.energyWh / b.tokenCount) : 0;
  const lines = [
    `Tokens            : ${b.tokensAreReal ? b.tokenCount + ' (réels)' : '~' + b.tokenCount + ' (estimés)'}`,
    `Énergie           : ${b.tokenCount} × ${wattsPerToken.toExponential(2)} Wh/token = ${b.energyWh.toFixed(6)} Wh`,
    `Intensité CO₂     : ${b.gridIntensity} gCO₂/kWh (${b.gridSource})`,
    `CO₂               : ${b.energyWh.toFixed(6)} × ${b.gridIntensity} / 1000 = ${record.co2Grams.toFixed(6)} g`,
    `Formule           : ${b.formulaNote}`,
  ];

  document.getElementById('breakdownContent').textContent = lines.join('\n');
  document.getElementById('breakdownWarning').textContent = b.wattsPerTokenIsEstimated
    ? '⚠️ wattsPerToken est une estimation non officielle.\nSources: Bannour et al. 2021, Ligozat et al. 2022'
    : '';

  document.getElementById('breakdownModal').classList.add('visible');
  document.getElementById('overlay').classList.add('visible');
}

function closeBreakdown() {
  document.getElementById('breakdownModal').classList.remove('visible');
  document.getElementById('overlay').classList.remove('visible');
}

function renderModeBadge() {
  const badge = document.getElementById('modeBadge');
  const btn = document.getElementById('setupProxyBtn');
  if (proxyModeActive) {
    badge.textContent = 'Mode: Avancé ✓';
    badge.classList.add('advanced');
    btn.style.display = 'none';
  } else {
    badge.textContent = 'Mode: Basique ⚠️';
    badge.classList.remove('advanced');
    btn.style.display = 'block';
  }
}

// Re-render complet du dashboard
function render() {
  renderTotals();
  renderAgentBreakdown();
  renderEvents();
  renderModeBadge();

  if (chart) {
    const data = buildChartData(allRecords);
    chart.data.labels = data.labels;
    chart.data.datasets[0].data = data.values;
    chart.update();
  }
}

// Réception des messages depuis l'extension TypeScript
window.addEventListener('message', event => {
  const msg = event.data;
  switch (msg.type) {
    case 'init':
      // Chargement initial: historique complet + état proxy
      allRecords = msg.records ?? [];
      sessionTotal = msg.sessionTotal ?? 0;
      projectTotal = msg.projectTotal ?? 0;
      proxyModeActive = msg.proxyModeActive ?? false;
      render();
      break;

    case 'newRecord':
      // Nouveau CarbonRecord reçu en temps réel
      allRecords.unshift(msg.record);
      // Limite le tableau en mémoire au même plafond que le stockage persistant
      if (allRecords.length > 10000) allRecords.pop();
      sessionTotal += msg.record.co2Grams;
      projectTotal += msg.record.co2Grams;
      render();
      break;

    case 'proxyModeChanged':
      proxyModeActive = msg.active;
      renderModeBadge();
      break;
  }
});

// Délègue le clic "Activer le mode avancé" à l'extension
document.getElementById('setupProxyBtn').addEventListener('click', () => {
  vscode.postMessage({ type: 'setupProxy' });
});

// Expose showBreakdown et closeBreakdown globalement (appelées depuis les onclick inline)
window.showBreakdown = showBreakdown;
window.closeBreakdown = closeBreakdown;

// Initialisation au chargement de la page
initChart();
vscode.postMessage({ type: 'ready' });
