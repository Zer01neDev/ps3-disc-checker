const searchInput = document.getElementById('searchInput');
const statusFilter = document.getElementById('statusFilter');
const networkFilter = document.getElementById('networkFilter');
const tableBody = document.getElementById('tableBody');

let gamesData = [];
let errorsDict = {};

async function init() {
  const [gamesRes, errorsRes] = await Promise.all([
    fetch('./games.json'),
    fetch('./errors.json'),
  ]);
  gamesData = await gamesRes.json();
  errorsDict = await errorsRes.json();
  renderTable(gamesData);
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
    tableBody.innerHTML = `<tr><td colspan="10">No matching Game ID found.</td></tr>`;
    return;
  }

  list.forEach((game) => {
    const isOk = game.discLaunch.toUpperCase() === 'OK';
    const badgeClass = isOk ? 'badge-ok' : 'badge-err';

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${game.gameId}</strong></td>
      <td>${game.title}</td>
      <td><span class="${badgeClass}">${game.discLaunch}</span></td>
      <td>${game.withoutUpdate}</td>
      <td>${game.withUpdate}</td>
      <td>${game.installedStatus}</td>
      <td>${game.consoleConnected || '—'}</td>
      <td>${game.consoleOnline || '—'}</td>
      <td><code>${game.errorCode}</code></td>
      <td>${buildExplanationHTML(game)}</td>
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

searchInput.addEventListener('input', filterGames);
statusFilter.addEventListener('change', filterGames);
networkFilter.addEventListener('change', filterGames);

init();
