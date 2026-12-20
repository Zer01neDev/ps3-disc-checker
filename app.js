const searchInput = document.getElementById('searchInput');
const statusFilter = document.getElementById('statusFilter');
const networkFilter = document.getElementById('networkFilter');
const resetFiltersBtn = document.getElementById('resetFiltersBtn');
const tableBody = document.getElementById('tableBody');

const statTotal = document.getElementById('statTotal');
const statOk = document.getElementById('statOk');
const statErr = document.getElementById('statErr');
const statShown = document.getElementById('statShown');

let gamesData = [];
let errorsDict = {};

async function init() {
  const [gamesRes, errorsRes] = await Promise.all([
    fetch('./games.json'),
    fetch('./errors.json'),
  ]);
  gamesData = await gamesRes.json();
  errorsDict = await errorsRes.json();

  updateGlobalStats();
  renderTable(gamesData);
}

function updateGlobalStats() {
  const total = gamesData.length;
  const okCount = gamesData.filter((g) => g.discLaunch.toUpperCase() === 'OK').length;
  const errCount = gamesData.filter((g) => g.discLaunch.toUpperCase() !== 'OK').length;

  statTotal.textContent = total;
  statOk.textContent = okCount;
  statErr.textContent = errCount;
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
  statShown.textContent = list.length;

  if (list.length === 0) {
    tableBody.innerHTML = `<tr><td colspan="9" class="empty-state">No matching Game ID, title, or error code found.</td></tr>`;
    return;
  }

  list.forEach((game) => {
    const isOk = game.discLaunch.toUpperCase() === 'OK';
    const badgeClass = isOk ? 'badge-ok' : 'badge-err';
    const isNoError = !game.errorCode || game.errorCode.toLowerCase() === 'none';

    const errorHTML = isNoError
      ? `<span class="error-none">None</span>`
      : `<code class="error-pill">${game.errorCode}</code>`;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><span class="game-id">${game.gameId}</span></td>
      <td class="game-title">${game.title}</td>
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
    `;
    tableBody.appendChild(tr);
  });
}

function filterGames() {
  const query = searchInput.value.trim().toUpperCase();
  const status = statusFilter.value;
  const network = networkFilter.value;

  const filtered = gamesData.filter((game) => {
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

    return matchesText && matchesStatus && matchesNetwork;
  });

  renderTable(filtered);
}

resetFiltersBtn.addEventListener('click', () => {
  searchInput.value = '';
  statusFilter.value = 'ALL';
  networkFilter.value = 'ALL';
  renderTable(gamesData);
});

searchInput.addEventListener('input', filterGames);
statusFilter.addEventListener('change', filterGames);
networkFilter.addEventListener('change', filterGames);

init();
