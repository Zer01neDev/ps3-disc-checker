const STORAGE_KEY = 'ps3_disc_checker_local_db';

const searchInput = document.getElementById('searchInput');
const statusFilter = document.getElementById('statusFilter');
const networkFilter = document.getElementById('networkFilter');
const sourceFilter = document.getElementById('sourceFilter');
const resetFiltersBtn = document.getElementById('resetFiltersBtn');
const exportBtn = document.getElementById('exportBtn');
const importInput = document.getElementById('importInput');
const tableBody = document.getElementById('tableBody');

const statTotal = document.getElementById('statTotal');
const statOk = document.getElementById('statOk');
const statErr = document.getElementById('statErr');
const statLocal = document.getElementById('statLocal');

let remoteGames = [];
let errorsDict = {};

function getLocalGames() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

function getAllGames() {
  const local = getLocalGames().map((g) => ({ ...g, _isLocal: true }));
  const remote = remoteGames.map((g) => ({ ...g, _isLocal: false }));
  return [...local, ...remote];
}

async function init() {
  const [gamesRes, errorsRes] = await Promise.all([
    fetch('./games.json'),
    fetch('./errors.json'),
  ]);
  remoteGames = await gamesRes.json();
  errorsDict = await errorsRes.json();

  refreshUI();
}

function refreshUI() {
  const all = getAllGames();
  statTotal.textContent = all.length;
  statOk.textContent = all.filter((g) => g.discLaunch.toUpperCase() === 'OK').length;
  statErr.textContent = all.filter((g) => g.discLaunch.toUpperCase() !== 'OK').length;
  statLocal.textContent = getLocalGames().length;

  filterGames();
}

function deleteLocalEntry(localId) {
  const updated = getLocalGames().filter((g) => g._localId !== localId);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  refreshUI();
}

function buildExplanationHTML(game) {
  const errorInfo = errorsDict[game.errorCode];
  let html = '';

  if (errorInfo) {
    html += `<div class="explanation-summary">${errorInfo.summary}</div>`;
    if (errorInfo.causes && errorInfo.causes.length > 0) {
      const items = errorInfo.causes.map((cause) => `<li>${cause}</li>`).join('');
      html += `<ul class="causes-list">${items}</ul>`;
    }
  }

  if (game.customExplanation) {
    html += `<div class="custom-note">${game.customExplanation}</div>`;
  }

  return html || '—';
}

function renderTable(list) {
  tableBody.innerHTML = '';

  if (list.length === 0) {
    tableBody.innerHTML = `<tr><td colspan="10" class="empty-state">No matching Game ID, title, or error code found.</td></tr>`;
    return;
  }

  list.forEach((game) => {
    const isOk = game.discLaunch.toUpperCase() === 'OK';
    const badgeClass = isOk ? 'badge-ok' : 'badge-err';
    const isNoError = !game.errorCode || game.errorCode.toLowerCase() === 'none';

    const errorHTML = isNoError
      ? `<span class="error-none">None</span>`
      : `<code class="error-pill">${game.errorCode}</code>`;

    const localTag = game._isLocal ? `<span class="local-tag">Local</span>` : '';
    const deleteAction = game._isLocal
      ? `<button class="btn-del" title="Remove from Local DB" onclick="deleteLocalEntry(${game._localId})">×</button>`
      : '';

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><span class="game-id">${game.gameId}</span></td>
      <td class="game-title">${game.title}${localTag}</td>
      <td><span class="badge ${badgeClass}">${game.discLaunch}</span></td>
      <td>${game.withoutUpdate}</td>
      <td>${game.withUpdate}</td>
      <td>${game.installedStatus}</td>
      <td>
        <div class="net-stack">
          <span class="net-pill">${game.consoleConnected || '—'}</span>
          <span class="net-pill">${game.consoleOnline || '—'}</span>
        </div>
      </td>
      <td>${errorHTML}</td>
      <td class="explanation-cell">${buildExplanationHTML(game)}</td>
      <td>${deleteAction}</td>
    `;
    tableBody.appendChild(tr);
  });
}

function filterGames() {
  const query = searchInput.value.trim().toUpperCase();
  const status = statusFilter.value;
  const network = networkFilter.value;
  const source = sourceFilter.value;

  const filtered = getAllGames().filter((game) => {
    const matchesText =
      game.gameId.toUpperCase().includes(query) ||
      game.title.toUpperCase().includes(query) ||
      game.errorCode.toUpperCase().includes(query);

    const matchesStatus = status === 'ALL' || game.discLaunch.toUpperCase() === status;

    const connectedText = (game.consoleConnected || '').toUpperCase();
    const onlineText = (game.consoleOnline || '').toUpperCase();

    let matchesNetwork = true;
    if (network === 'CONNECTED') {
      matchesNetwork = connectedText.startsWith('YES');
    } else if (network === 'OFFLINE') {
      matchesNetwork = connectedText.startsWith('NO') || connectedText.includes('OFFLINE');
    } else if (network === 'ONLINE') {
      matchesNetwork = onlineText.includes('SIGNED IN') || onlineText.startsWith('YES');
    }

    let matchesSource = true;
    if (source === 'LOCAL') matchesSource = game._isLocal;
    if (source === 'REMOTE') matchesSource = !game._isLocal;

    return matchesText && matchesStatus && matchesNetwork && matchesSource;
  });

  renderTable(filtered);
}

exportBtn.addEventListener('click', () => {
  const cleanData = getAllGames().map(({ _isLocal, _localId, ...rest }) => rest);
  const blob = new Blob([JSON.stringify(cleanData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'games.json';
  a.click();
  URL.revokeObjectURL(url);
});

importInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (evt) => {
    try {
      const imported = JSON.parse(evt.target.result);
      if (!Array.isArray(imported)) throw new Error('Invalid JSON array');
      const existing = getLocalGames();
      const stamped = imported.map((item, idx) => ({
        ...item,
        _localId: Date.now() + idx,
      }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...stamped, ...existing]));
      refreshUI();
    } catch {
      alert('Invalid JSON file.');
    }
  };
  reader.readAsText(file);
});

resetFiltersBtn.addEventListener('click', () => {
  searchInput.value = '';
  statusFilter.value = 'ALL';
  networkFilter.value = 'ALL';
  sourceFilter.value = 'ALL';
  filterGames();
});

searchInput.addEventListener('input', filterGames);
statusFilter.addEventListener('change', filterGames);
networkFilter.addEventListener('change', filterGames);
sourceFilter.addEventListener('change', filterGames);

init();
