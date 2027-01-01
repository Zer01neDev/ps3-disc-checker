const STORAGE_KEY = 'ps3_disc_checker_local_db';
const GITHUB_REPO = 'Zer01neDev/ps3-disc-checker';
const GAME_ID_REGEX = /^[A-Z]{4}[0-9]{5}$/;

// Table & Filter elements
const searchInput = document.getElementById('searchInput');
const statusFilter = document.getElementById('statusFilter');
const networkFilter = document.getElementById('networkFilter');
const sourceFilter = document.getElementById('sourceFilter');
const resetFiltersBtn = document.getElementById('resetFiltersBtn');
const exportBtn = document.getElementById('exportBtn');
const importInput = document.getElementById('importInput');
const clearLocalBtn = document.getElementById('clearLocalBtn');
const tableBody = document.getElementById('tableBody');

// Stats elements
const statTotal = document.getElementById('statTotal');
const statOk = document.getElementById('statOk');
const statErr = document.getElementById('statErr');
const statLocal = document.getElementById('statLocal');

// Inline Generator elements
const toggleFormBtn = document.getElementById('toggleFormBtn');
const closeFormBtn = document.getElementById('closeFormBtn');
const generatorSection = document.getElementById('generatorSection');
const toast = document.getElementById('toast');
const genOutput = document.getElementById('genOutput');
const genResetBtn = document.getElementById('genResetBtn');
const genCopyBtn = document.getElementById('genCopyBtn');
const genSaveLocalBtn = document.getElementById('genSaveLocalBtn');
const genSubmitGithubBtn = document.getElementById('genSubmitGithubBtn');

const genFieldIds = [
  'genGameId',
  'genTitle',
  'genDiscLaunch',
  'genWithoutUpdate',
  'genWithUpdate',
  'genInstalledStatus',
  'genConsoleConnected',
  'genConsoleOnline',
  'genErrorCode',
  'genCustomExplanation',
  'genUserKey',
];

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

  updateGenPreview();
  refreshUI();
}

function refreshUI() {
  const all = getAllGames();
  const localCount = getLocalGames().length;

  statTotal.textContent = all.length;
  statOk.textContent = all.filter((g) => g.discLaunch.toUpperCase() === 'OK').length;
  statErr.textContent = all.filter((g) => g.discLaunch.toUpperCase() !== 'OK').length;
  statLocal.textContent = localCount;

  clearLocalBtn.style.display = localCount > 0 ? 'inline-block' : 'none';
  filterGames();
}

function deleteLocalEntry(localId) {
  const updated = getLocalGames().filter((g) => g._localId !== localId);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  refreshUI();
}

function formatLaunchBadge(value) {
  const upper = (value || '').toUpperCase();
  const isYes = upper.includes('YES') || upper === 'OK';
  const badgeClass = isYes ? 'badge-ok' : 'badge-err';
  return `<span class="badge ${badgeClass}">${value}</span>`;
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
    tableBody.innerHTML = `<tr><td colspan="11" class="empty-state">No entries found. Click <strong>+ Add Entry</strong> to add the first game.</td></tr>`;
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
      <td>${formatLaunchBadge(game.withoutUpdate)}</td>
      <td>${formatLaunchBadge(game.withUpdate)}</td>
      <td>${game.installedStatus}</td>
      <td>
        <div class="net-stack">
          <span class="net-pill">${game.consoleConnected || '—'}</span>
          <span class="net-pill">${game.consoleOnline || '—'}</span>
        </div>
      </td>
      <td>${errorHTML}</td>
      <td class="explanation-cell">${buildExplanationHTML(game)}</td>
      <td class="note-col">${game.UserKey || '—'}</td>
      <td>${deleteAction}</td>
    `;
    tableBody.appendChild(tr);
  });
}

function filterGames()
{
    const query = searchInput.value.trim().toUpperCase();
    const status = statusFilter.value;
    const network = networkFilter.value;
    const source = sourceFilter.value;

    const filtered = getAllGames().filter((game) => {
    const matchesText =
      game.gameId.toUpperCase().includes(query) ||
      game.title.toUpperCase().includes(query) ||
      game.errorCode.toUpperCase().includes(query) ||
      (game.UserKey || '').toUpperCase().includes(query);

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

// Generator Logic
function sanitizeGameId(val) {
  return val.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 9);
}

function buildEntry() {
  const rawError = document.getElementById('genErrorCode').value.trim();
  const errorCode =
    rawError.toLowerCase() === 'none' || rawError === '' ? 'None' : rawError.toUpperCase();

  return {
    gameId: sanitizeGameId(document.getElementById('genGameId').value),
    title: document.getElementById('genTitle').value.trim(),
    discLaunch: document.getElementById('genDiscLaunch').value,
    withoutUpdate: document.getElementById('genWithoutUpdate').value,
    withUpdate: document.getElementById('genWithUpdate').value,
    installedStatus: document.getElementById('genInstalledStatus').value,
    consoleConnected: document.getElementById('genConsoleConnected').value,
    consoleOnline: document.getElementById('genConsoleOnline').value,
    errorCode: errorCode,
    customExplanation: document.getElementById('genCustomExplanation').value.trim(),
    UserKey: document.getElementById('genUserKey').value.trim(),
  };
}

function validateEntry(entry) {
  if (!GAME_ID_REGEX.test(entry.gameId)) {
    alert('Game ID must be exactly 9 characters: 4 letters followed by 5 digits (e.g., BLES01807).');
    return false;
  }
  if (!entry.title) {
    alert('Please enter a Game Title.');
    return false;
  }
  return true;
}

function updateGenPreview() {
  const gameIdInput = document.getElementById('genGameId');
  gameIdInput.value = sanitizeGameId(gameIdInput.value);

  const entry = buildEntry();
  const preview = {
    ...entry,
    gameId: entry.gameId || 'BLES00000',
    title: entry.title || 'Untitled',
  };
  genOutput.textContent = JSON.stringify(preview, null, 2);
}

function resetGenForm() {
  document.getElementById('genGameId').value = '';
  document.getElementById('genTitle').value = '';
  document.getElementById('genDiscLaunch').value = 'OK';
  document.getElementById('genWithoutUpdate').value = 'Launch YES';
  document.getElementById('genWithUpdate').value = 'Launch YES';
  document.getElementById('genInstalledStatus').value = 'Disc only (No HDD install)';
  document.getElementById('genConsoleConnected').value = 'Yes (Internet)';
  document.getElementById('genConsoleOnline').value = 'PSN Signed In';
  document.getElementById('genErrorCode').value = 'None';
  document.getElementById('genCustomExplanation').value = '';
  document.getElementById('genUserKey').value = '';
  updateGenPreview();
}

function showToast(msg) {
  toast.textContent = msg;
  toast.style.display = 'block';
  setTimeout(() => {
    toast.style.display = 'none';
  }, 3000);
}

toggleFormBtn.addEventListener('click', () => {
  const isHidden = generatorSection.style.display === 'none';
  generatorSection.style.display = isHidden ? 'block' : 'none';
});

closeFormBtn.addEventListener('click', () => {
  generatorSection.style.display = 'none';
});

genFieldIds.forEach((id) => {
  const el = document.getElementById(id);
  el.addEventListener('input', updateGenPreview);
  el.addEventListener('change', updateGenPreview);
});

genResetBtn.addEventListener('click', resetGenForm);

genCopyBtn.addEventListener('click', () => {
  navigator.clipboard.writeText(genOutput.textContent);
  genCopyBtn.textContent = 'Copied!';
  setTimeout(() => {
    genCopyBtn.textContent = 'Copy JSON';
  }, 1800);
});

genSaveLocalBtn.addEventListener('click', () => {
  const entry = buildEntry();
  if (!validateEntry(entry)) return;

  const existing = getLocalGames();
  entry._localId = Date.now();
  existing.unshift(entry);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));

  showToast(`Saved "${entry.gameId} - ${entry.title}" to Local DB!`);
  resetGenForm();
  refreshUI();
});

genSubmitGithubBtn.addEventListener('click', () => {
  const entry = buildEntry();
  if (!validateEntry(entry)) return;

  const issueTitle = encodeURIComponent(`[Game Submission] ${entry.gameId} - ${entry.title}`);
  const issueBody = encodeURIComponent(
    `### Submitted Game Entry\n\n\`\`\`json\n${JSON.stringify(entry, null, 2)}\n\`\`\``
  );
  const host = window.location.protocol + '//' + 'github.com';
  const targetUrl = `${host}/${GITHUB_REPO}/issues/new?title=${issueTitle}&body=${issueBody}`;
  window.open(targetUrl, '_blank');
});

// Export / Import / Clear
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

clearLocalBtn.addEventListener('click', () => {
  if (confirm('Delete all local entries from this browser?')) {
    localStorage.removeItem(STORAGE_KEY);
    refreshUI();
  }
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
