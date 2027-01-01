/******************************************************************************/
/*                                                                            */
/*                                                        ::::::::  ::::::::  */
/*   app.js                                              :+:       :+:   :+:  */
/*                                                      +:+       +:+   +:+   */
/*   By: Zer01neDev <github.com>                       +#+       +#+   +#+    */
/*                                                    #+#       #+#   #+#     */
/*   Created: 2026/12/31 18:22:00 by Zer01neDev      ########  ######         */
/*   Updated: 2027/01/01 19:15:00 by Zer01neDev                               */
/*                                                                            */
/******************************************************************************/

const g_storage_key = 'ps3_disc_checker_local_db';
const g_github_repo = 'Zer01neDev/ps3-disc-checker';
const g_game_id_regex = /^[A-Z]{4}[0-9]{5}$/;
const g_hex_key_regex = /^[0-9A-Fa-f]{32}$/;

const g_dom = {
	search: document.getElementById('searchInput'),
	status: document.getElementById('statusFilter'),
	network: document.getElementById('networkFilter'),
	source: document.getElementById('sourceFilter'),
	reset_filters: document.getElementById('resetFiltersBtn'),
	export_btn: document.getElementById('exportBtn'),
	import_input: document.getElementById('importInput'),
	clear_local: document.getElementById('clearLocalBtn'),
	table_body: document.getElementById('tableBody'),
	stat_total: document.getElementById('statTotal'),
	stat_ok: document.getElementById('statOk'),
	stat_err: document.getElementById('statErr'),
	stat_local: document.getElementById('statLocal'),
	toggle_form: document.getElementById('toggleFormBtn'),
	close_form: document.getElementById('closeFormBtn'),
	gen_section: document.getElementById('generatorSection'),
	toast: document.getElementById('toast'),
	gen_output: document.getElementById('genOutput'),
	gen_reset: document.getElementById('genResetBtn'),
	gen_copy: document.getElementById('genCopyBtn'),
	gen_save: document.getElementById('genSaveLocalBtn'),
	gen_github: document.getElementById('genSubmitGithubBtn'),
};

const g_gen_defaults = {
	genGameId: '',
	genTitle: '',
	genDiscLaunch: 'OK',
	genWithoutUpdate: 'Launch YES',
	genWithUpdate: 'Launch YES',
	genInstalledStatus: 'Disc only (No HDD install)',
	genConsoleConnected: 'Yes (Internet)',
	genConsoleOnline: 'PSN Signed In',
	genErrorCode: 'None',
	genCustomExplanation: '',
	genUserKey: '',
};

const g_gen_inputs = {};
const g_state = {
	local_games: [],
	remote_games: [],
	all_games: [],
	errors_dict: {},
	toast_timer: 0,
	copy_timer: 0,
};

function escape_html_internal(value)
{
	const text = String(value ?? '');

	return (text
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&#39;'));
}

function load_local_storage_internal()
{
	try
	{
		const parsed = JSON.parse(localStorage.getItem(g_storage_key) || '[]');

		return (Array.isArray(parsed) ? parsed : []);
	}
	catch
	{
		return [];
	}
}

function save_local_storage_internal(entries)
{
	g_state.local_games = entries;
	localStorage.setItem(g_storage_key, JSON.stringify(entries));
}

function index_game_internal(game, is_local)
{
	const launch_up = (game.discLaunch || '').toUpperCase();
	const connected_up = (game.consoleConnected || '').toUpperCase();
	const online_up = (game.consoleOnline || '').toUpperCase();
	const search_blob = [
		game.gameId || '',
		game.title || '',
		game.errorCode || '',
		game.UserKey || '',
	].join('\n').toUpperCase();

	return {
		raw: game,
		is_local,
		launch_up,
		connected_up,
		online_up,
		search_blob,
	};
}

function rebuild_index_internal()
{
	const combined = [];
	let i;

	for (i = 0; i < g_state.local_games.length; i++)
	{
		combined.push(index_game_internal(g_state.local_games[i], true));
	}
	for (i = 0; i < g_state.remote_games.length; i++)
	{
		combined.push(index_game_internal(g_state.remote_games[i], false));
	}
	g_state.all_games = combined;
}

function format_badge_internal(value)
{
	const safe = escape_html_internal(value);
	const upper = (value || '').toUpperCase();
	const is_yes = upper.includes('YES') || upper === 'OK';
	const cls = is_yes ? 'badge-ok' : 'badge-err';

	return (`<span class="badge ${cls}">${safe}</span>`);
}

function format_note_internal(value)
{
	const clean = String(value ?? '').trim();

	if (!g_hex_key_regex.test(clean))
	{
		return '—';
	}
	return (`<span class="badge badge-ok">${clean.toUpperCase()}</span>`);
}

function build_explanation_internal(game)
{
	const info = g_state.errors_dict[game.errorCode];
	const parts = [];
	let i;

	if (info)
	{
		parts.push(
			`<div class="explanation-summary">${escape_html_internal(info.summary)}</div>`
		);
		if (Array.isArray(info.causes) && info.causes.length > 0)
		{
			const items = [];

			for (i = 0; i < info.causes.length; i++)
			{
				items.push(`<li>${escape_html_internal(info.causes[i])}</li>`);
			}
			parts.push(`<ul class="causes-list">${items.join('')}</ul>`);
		}
	}
	if (game.customExplanation)
	{
		const note = escape_html_internal(game.customExplanation);

		parts.push(`<div class="custom-note">${note}</div>`);
	}
	return (parts.length > 0 ? parts.join('') : '—');
}

function build_row_internal(item)
{
	const g = item.raw;
	const tr = document.createElement('tr');
	const is_ok = item.launch_up === 'OK';
	const badge_cls = is_ok ? 'badge-ok' : 'badge-err';
	const no_err = !g.errorCode || g.errorCode.toLowerCase() === 'none';
	const err_html = no_err
		? '<span class="error-none">None</span>'
		: `<code class="error-pill">${escape_html_internal(g.errorCode)}</code>`;
	const tag = item.is_local ? '<span class="local-tag">Local</span>' : '';
	const del = item.is_local
		? `<button class="btn-del" data-local-id="${escape_html_internal(g._localId)}"`
			+ ' title="Remove from Local DB">×</button>'
		: '';

	tr.innerHTML = `
		<td><span class="game-id">${escape_html_internal(g.gameId)}</span></td>
		<td class="game-title">${escape_html_internal(g.title)}${tag}</td>
		<td><span class="badge ${badge_cls}">${escape_html_internal(g.discLaunch)}</span></td>
		<td>${format_badge_internal(g.withoutUpdate)}</td>
		<td>${format_badge_internal(g.withUpdate)}</td>
		<td>${escape_html_internal(g.installedStatus)}</td>
		<td>
			<div class="net-stack">
				<span class="net-pill">${escape_html_internal(g.consoleConnected || '—')}</span>
				<span class="net-pill">${escape_html_internal(g.consoleOnline || '—')}</span>
			</div>
		</td>
		<td>${err_html}</td>
		<td class="explanation-cell">${build_explanation_internal(g)}</td>
		<td class="note-col">${format_note_internal(g.UserKey)}</td>
		<td>${del}</td>
	`;
	return tr;
}

function render_table_internal(list)
{
	const fragment = document.createDocumentFragment();
	let i;

	if (list.length === 0)
	{
		g_dom.table_body.innerHTML = '<tr><td colspan="11" class="empty-state">'
			+ 'No entries found. Click <strong>+ Add Entry</strong> to add '
			+ 'the first game.</td></tr>';
	}
	else
	{
		for (i = 0; i < list.length; i++)
		{
			fragment.appendChild(build_row_internal(list[i]));
		}
		g_dom.table_body.replaceChildren(fragment);
	}
}

function matches_network_internal(item, network)
{
	switch (network)
	{
		case 'CONNECTED':
			return item.connected_up.startsWith('YES');
		case 'OFFLINE':
			return (item.connected_up.startsWith('NO')
				|| item.connected_up.includes('OFFLINE'));
		case 'ONLINE':
			return (item.online_up.includes('SIGNED IN')
				|| item.online_up.startsWith('YES'));
		default:
			return true;
	}
}

function filter_games_internal()
{
	const query = g_dom.search.value.trim().toUpperCase();
	const status = g_dom.status.value;
	const network = g_dom.network.value;
	const source = g_dom.source.value;
	const filtered = [];
	let i;

	for (i = 0; i < g_state.all_games.length; i++)
	{
		const item = g_state.all_games[i];
		const ok_source = (source === 'ALL')
			|| (source === 'LOCAL' && item.is_local)
			|| (source === 'REMOTE' && !item.is_local);
		const ok_status = (status === 'ALL') || (item.launch_up === status);
		const ok_text = !query || item.search_blob.includes(query);

		if ((ok_source && ok_status)
			&& (ok_text && matches_network_internal(item, network)))
		{
			filtered.push(item);
		}
	}
	render_table_internal(filtered);
}

function refresh_ui_internal()
{
	let ok_count = 0;
	let i;

	rebuild_index_internal();
	for (i = 0; i < g_state.all_games.length; i++)
	{
		if (g_state.all_games[i].launch_up === 'OK')
		{
			ok_count++;
		}
	}
	g_dom.stat_total.textContent = g_state.all_games.length;
	g_dom.stat_ok.textContent = ok_count;
	g_dom.stat_err.textContent = g_state.all_games.length - ok_count;
	g_dom.stat_local.textContent = g_state.local_games.length;
	g_dom.clear_local.style.display = g_state.local_games.length > 0
		? 'inline-block'
		: 'none';
	filter_games_internal();
}

function sanitize_game_id_internal(value)
{
	return value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 9);
}

function build_entry_internal()
{
	const raw_err = g_gen_inputs.genErrorCode.value.trim();
	const is_empty = !raw_err || raw_err.toLowerCase() === 'none';
	const error_code = is_empty ? 'None' : raw_err.toUpperCase();

	return {
		gameId: sanitize_game_id_internal(g_gen_inputs.genGameId.value),
		title: g_gen_inputs.genTitle.value.trim(),
		discLaunch: g_gen_inputs.genDiscLaunch.value,
		withoutUpdate: g_gen_inputs.genWithoutUpdate.value,
		withUpdate: g_gen_inputs.genWithUpdate.value,
		installedStatus: g_gen_inputs.genInstalledStatus.value,
		consoleConnected: g_gen_inputs.genConsoleConnected.value,
		consoleOnline: g_gen_inputs.genConsoleOnline.value,
		errorCode: error_code,
		customExplanation: g_gen_inputs.genCustomExplanation.value.trim(),
		UserKey: g_gen_inputs.genUserKey.value.trim(),
	};
}

function validate_entry_internal(entry)
{
	if (!g_game_id_regex.test(entry.gameId))
	{
		alert('Game ID must be 4 letters followed by 5 digits (BLES01807).');
		return false;
	}
	if (!entry.title)
	{
		alert('Please enter a Game Title.');
		return false;
	}
	return true;
}

function update_gen_preview_internal()
{
	const id_input = g_gen_inputs.genGameId;

	id_input.value = sanitize_game_id_internal(id_input.value);
	const entry = build_entry_internal();
	const preview = {
		...entry,
		gameId: entry.gameId || 'BLES00000',
		title: entry.title || 'Untitled',
	};

	g_dom.gen_output.textContent = JSON.stringify(preview, null, 2);
}

function reset_gen_form_internal()
{
	const keys = Object.keys(g_gen_defaults);
	let i;

	for (i = 0; i < keys.length; i++)
	{
		const key = keys[i];

		g_gen_inputs[key].value = g_gen_defaults[key];
	}
	update_gen_preview_internal();
}

function show_toast_internal(msg)
{
	clearTimeout(g_state.toast_timer);
	g_dom.toast.textContent = msg;
	g_dom.toast.style.display = 'block';
	g_state.toast_timer = setTimeout(() =>
	{
		g_dom.toast.style.display = 'none';
	}, 3000);
}

function deleteLocalEntry(local_id)
{
	const updated = g_state.local_games.filter((g) => g._localId !== local_id);

	save_local_storage_internal(updated);
	refresh_ui_internal();
}

function bind_generator_events_internal()
{
	const keys = Object.keys(g_gen_defaults);
	let i;

	for (i = 0; i < keys.length; i++)
	{
		const key = keys[i];
		const el = document.getElementById(key);

		g_gen_inputs[key] = el;
		el.addEventListener('input', update_gen_preview_internal);
		el.addEventListener('change', update_gen_preview_internal);
	}
	g_dom.toggle_form.addEventListener('click', () =>
	{
		const hidden = g_dom.gen_section.style.display === 'none';

		g_dom.gen_section.style.display = hidden ? 'block' : 'none';
	});
	g_dom.close_form.addEventListener('click', () =>
	{
		g_dom.gen_section.style.display = 'none';
	});
}

function bind_action_events_internal()
{
	g_dom.gen_reset.addEventListener('click', reset_gen_form_internal);
	g_dom.gen_copy.addEventListener('click', () =>
	{
		navigator.clipboard.writeText(g_dom.gen_output.textContent);
		clearTimeout(g_state.copy_timer);
		g_dom.gen_copy.textContent = 'Copied!';
		g_state.copy_timer = setTimeout(() =>
		{
			g_dom.gen_copy.textContent = 'Copy JSON';
		}, 1800);
	});
	g_dom.gen_save.addEventListener('click', () =>
	{
		const entry = build_entry_internal();

		if (validate_entry_internal(entry))
		{
			entry._localId = Date.now();
			save_local_storage_internal([entry, ...g_state.local_games]);
			show_toast_internal(`Saved "${entry.gameId} - ${entry.title}"!`);
			reset_gen_form_internal();
			refresh_ui_internal();
		}
	});
	g_dom.gen_github.addEventListener('click', () =>
	{
		const entry = build_entry_internal();

		if (validate_entry_internal(entry))
		{
			const title = encodeURIComponent(
				`[Game Submission] ${entry.gameId} - ${entry.title}`
			);
			const json = JSON.stringify(entry, null, 2);
			const body = encodeURIComponent(
				`### Submitted Game Entry\n\n\`\`\`json\n${json}\n\`\`\``
			);
			const host = `${window.location.protocol}//github.com`;
			const url = `${host}/${g_github_repo}/issues/new?title=${title}&body=${body}`;

			window.open(url, '_blank');
		}
	});
}

function bind_storage_and_filter_events_internal()
{
	g_dom.table_body.addEventListener('click', (evt) =>
	{
		const btn = evt.target.closest('.btn-del');

		if (btn)
		{
			deleteLocalEntry(Number(btn.dataset.localId));
		}
	});
	g_dom.export_btn.addEventListener('click', () =>
	{
		const clean = g_state.all_games.map((item) =>
		{
			const { _isLocal, _localId, ...rest } = item.raw;

			return rest;
		});
		const blob = new Blob([JSON.stringify(clean, null, 2)], {
			type: 'application/json',
		});
		const url = URL.createObjectURL(blob);
		const link = document.createElement('a');

		link.href = url;
		link.download = 'games.json';
		link.click();
		URL.revokeObjectURL(url);
	});
	g_dom.import_input.addEventListener('change', async (evt) =>
	{
		const file = evt.target.files[0];

		if (file)
		{
			try
			{
				const imported = JSON.parse(await file.text());

				if (!Array.isArray(imported))
				{
					throw new Error('Invalid JSON array');
				}
				const now = Date.now();
				const stamped = imported.map((item, idx) => ({
					...item,
					_localId: now + idx,
				}));

				save_local_storage_internal([...stamped, ...g_state.local_games]);
				refresh_ui_internal();
			}
			catch
			{
				alert('Invalid JSON file.');
			}
			evt.target.value = '';
		}
	});
	g_dom.clear_local.addEventListener('click', () =>
	{
		if (confirm('Delete all local entries from this browser?'))
		{
			g_state.local_games = [];
			localStorage.removeItem(g_storage_key);
			refresh_ui_internal();
		}
	});
	g_dom.reset_filters.addEventListener('click', () =>
	{
		g_dom.search.value = '';
		g_dom.status.value = 'ALL';
		g_dom.network.value = 'ALL';
		g_dom.source.value = 'ALL';
		filter_games_internal();
	});
	g_dom.search.addEventListener('input', filter_games_internal);
	g_dom.status.addEventListener('change', filter_games_internal);
	g_dom.network.addEventListener('change', filter_games_internal);
	g_dom.source.addEventListener('change', filter_games_internal);
}

async function init_internal()
{
	g_state.local_games = load_local_storage_internal();
	bind_generator_events_internal();
	bind_action_events_internal();
	bind_storage_and_filter_events_internal();
	try
	{
		const [games_res, errors_res] = await Promise.all([
			fetch('./games.json'),
			fetch('./errors.json'),
		]);

		if (!games_res.ok || !errors_res.ok)
		{
			throw new Error('Failed to load JSON data');
		}
		g_state.remote_games = await games_res.json();
		g_state.errors_dict = await errors_res.json();
	}
	catch
	{
		show_toast_internal('Failed to load remote database.');
	}
	update_gen_preview_internal();
	refresh_ui_internal();
}

init_internal();
