import { cfg } from './firebase-config.js';
const $ = (s, r = document) => r.querySelector(s), root = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const N = n => (+n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const ymd = d => d.toLocaleDateString('en-CA'), today = () => ymd(new Date());
const addDays = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return ymd(d) };
const mStart = s => s.slice(0, 8) + '01', mEnd = s => ymd(new Date(+s.slice(0, 4), +s.slice(5, 7), 0));
const toast = (m, err) => { const t = $('#toast'); t.textContent = m; t.className = 'on' + (err ? ' err' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => t.className = '', 3000) };
const loadJS = u => new Promise((ok, no) => { if (loadJS[u]) return ok(); const s = document.createElement('script'); s.src = u; s.onload = () => { loadJS[u] = 1; ok() }; s.onerror = () => no(new Error('Could not load ' + u + ' (needs internet the first time)')); document.head.append(s) });
const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/';
const LIB = { chart: CDN + 'Chart.js/4.4.1/chart.umd.min.js', pdf: [CDN + 'jspdf/2.5.1/jspdf.umd.min.js', CDN + 'jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js'], xlsx: CDN + 'xlsx/0.18.5/xlsx.full.min.js' };

if (!cfg.apiKey || cfg.apiKey.startsWith('YOUR')) {
  root.innerHTML = `<div class="auth"><div class="box"><h1>Production Hub</h1><h3>Cloud setup needed</h3>
  <p>Cloud sync is <b>not active</b>: no Firebase credentials were found, so nothing is saved or shared between phones.</p>
  <ol><li>Create a project at console.firebase.google.com.</li><li>Enable <b>Authentication → Email/Password</b> and create <b>Firestore Database</b>.</li>
  <li>Add a Web app and copy its config into <code>firebase-config.js</code>.</li><li>Publish <code>firestore.rules</code>.</li>
  <li>Create your admin user and its <code>users/&lt;uid&gt;</code> document (see README.md).</li></ol></div></div>`;
} else await main();

async function main() {
  const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const [{ initializeApp }, A, F] = await Promise.all([import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'), import(FB + 'firebase-firestore.js')]);
  const app = initializeApp(cfg), auth = A.getAuth(app);
  const db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  const { doc, collection, setDoc, getDoc, onSnapshot, query, where, writeBatch, getDocs } = F;
  let me = null, S = { staff: [], prod: [], co: {} }, F0 = { from: '', to: '', staff: '', status: '', q: '' }, D = { from: mStart(today()), to: today() };
  let route = 'dash', cur = null, charts = [], RP = { type: 'monthly', from: mStart(today()), to: today() };
  const live = () => S.prod.filter(p => !p.deleted), staffLive = () => S.staff.filter(s => !s.deleted);
  const sum = l => ({ n: l.length, r: l.reduce((a, p) => a + (+p.rolls || 0), 0), m: l.reduce((a, p) => a + (+p.meters || 0), 0) });
  const group = (l, k) => { const m = new Map(); l.forEach(p => { const x = k(p); (m.get(x) || m.set(x, []).get(x)).push(p) }); return m };
  const filt = (l, f) => l.filter(p => (!f.from || p.date >= f.from) && (!f.to || p.date <= f.to) && (!f.staff || p.staffId === f.staff) && (!f.status || p.status === f.status) &&
    (!f.q || [p.style, p.order, p.fabric, p.colour, p.staffName].join(' ').toLowerCase().includes(f.q.toLowerCase())));
  const badge = s => `<span class="badge ${s}">${s}</span>`, admin = () => me?.role === 'admin';
  const ICON = { dash: '<path d="M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z"/>', prod: '<path d="M4 4h16v4H4zM4 10h16v4H4zM4 16h16v4H4z"/>', styles: '<path d="M4 6h16M4 12h16M4 18h10"/>', staff: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>', reports: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7"/>', settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>' };
  const img = (file, max) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => { const i = new Image(); i.onload = () => { const k = Math.min(1, max / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); ok(c.toDataURL('image/png')) }; i.onerror = () => no(new Error('Not an image')); i.src = r.result }; r.readAsDataURL(file) });
  const save = (ref, data) => setDoc(ref, data, { merge: true }).catch(e => toast(e.message, 1)); // not awaited: works offline, syncs later

  function modal(title, body, ok, onOk) {
    const d = $('#dlg'); d.innerHTML = `<form id="mf"><h3>${title}</h3>${body}<div class="row"><button type="button" data-act="close">Cancel</button>${ok ? `<button class="gold">${ok}</button>` : ''}</div></form>`;
    $('#mf').onsubmit = async e => { e.preventDefault(); try { if (await onOk?.(new FormData(e.target), e.target) !== false) d.close() } catch (x) { toast(x.message, 1) } };
    d.showModal();
  }
  const ask = (msg, ok) => new Promise(res => { modal('Please confirm', `<p>${msg}</p>`, ok, () => { res(true) }); $('#dlg').addEventListener('close', () => res(false), { once: true }) });

  // ---------- auth ----------
  A.onAuthStateChanged(auth, async u => {
    if (!u) return loginScreen();
    try {
      const s = await getDoc(doc(db, 'users', u.uid));
      if (!s.exists()) return blocked('This login has no role assigned yet. Ask the admin to add it.');
      me = { uid: u.uid, email: u.email, ...s.data() }; start();
    } catch (e) { blocked('Could not load your profile: ' + e.message) }
  });
  function blocked(m) { root.innerHTML = `<div class="auth"><div class="box"><h3>Access not ready</h3><p>${esc(m)}</p><button data-act="logout">Sign out</button></div></div>` }
  function loginScreen() {
    root.innerHTML = `<div class="auth"><img src="icons/icon-192.png" width="72" style="border-radius:16px" alt=""><h1>Production Hub</h1>
    <form id="lf"><label>Email</label><input name="e" type="email" required autocomplete="username"><label>Password</label><input name="p" type="password" required autocomplete="current-password">
    <div class="row"><button class="gold" style="width:100%">Sign in</button></div></form></div>`;
    $('#lf').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target); try { await A.signInWithEmailAndPassword(auth, f.get('e'), f.get('p')) } catch (x) { toast('Sign-in failed: check email and password', 1) } };
  }

  // ---------- data ----------
  function start() {
    const on = () => cur && render();
    onSnapshot(doc(db, 'settings', 'company'), s => { S.co = s.data() || {}; brand(); on() });
    if (admin()) {
      onSnapshot(collection(db, 'staff'), s => { S.staff = s.docs.map(d => d.data()); on() });
      onSnapshot(collection(db, 'production'), s => { S.prod = s.docs.map(d => d.data()); on() });
    } else {
      onSnapshot(doc(db, 'staff', me.staffId), s => { S.staff = s.exists() ? [s.data()] : []; on() });
      onSnapshot(query(collection(db, 'production'), where('staffId', '==', me.staffId)), s => { S.prod = s.docs.map(d => d.data()); on() });
    }
    const nav = admin() ? [['dash', 'Dashboard'], ['prod', 'Production'], ['styles', 'Styles'], ['staff', 'Staff'], ['reports', 'Reports'], ['settings', 'Settings']] : [['dash', 'Home'], ['prod', 'My work']];
    root.innerHTML = `<nav>${nav.map(([k, l]) => `<a href="#${k}" data-r="${k}"><svg viewBox="0 0 24 24">${ICON[k]}</svg>${l}</a>`).join('')}</nav>
    <div class="wrap"><header class="top"><span id="logo"></span><b id="cname">Production Hub</b><span class="sp"></span><span class="dot" id="net"></span><button class="sm" data-act="logout">Sign out</button></header><main id="main"></main></div>`;
    brand(); netDot(); go();
  }
  addEventListener('online', netDot); addEventListener('offline', netDot); addEventListener('hashchange', () => me && go());
  function netDot() { const d = $('#net'); if (d) { d.className = 'dot' + (navigator.onLine ? '' : ' off'); d.title = navigator.onLine ? 'Online' : 'Offline: changes sync when back online' } }
  function brand() { if ($('#cname')) { $('#cname').textContent = S.co.name || 'Production Hub'; $('#logo').innerHTML = S.co.logo ? `<img src="${S.co.logo}" alt="">` : '' } }
  function go() {
    route = (location.hash || '#dash').slice(1); if (!V[route] || (!admin() && !['dash', 'prod'].includes(route))) route = 'dash';
    document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.dataset.r === route));
    charts.forEach(c => c.destroy()); charts = []; cur = V[route]; $('#main').innerHTML = cur.html(); render(); scrollTo(0, 0);
  }
  const render = () => { fillStaffSel(); cur.draw() };
  function fillStaffSel() { const s = $('#fs'); if (!s) return; const v = F0.staff; s.innerHTML = '<option value="">All staff</option>' + S.staff.filter(x => !x.deleted).map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join(''); s.value = v }
  const fbar = (status = true) => `<div class="bar"><div><label>From</label><input type="date" data-f="from" value="${F0.from}"></div><div><label>To</label><input type="date" data-f="to" value="${F0.to}"></div>
    ${admin() ? `<div><label>Staff</label><select id="fs" data-f="staff"></select></div>` : ''}${status ? `<div><label>Status</label><select data-f="status"><option value="">All</option><option ${F0.status === 'PROCESS' ? 'selected' : ''}>PROCESS</option><option ${F0.status === 'FINISHED' ? 'selected' : ''}>FINISHED</option></select></div>` : ''}
    <div><label>Search</label><input data-f="q" placeholder="Style, order, fabric…" value="${esc(F0.q)}"></div></div>`;

  // ---------- views ----------
  const V = {
    dash: {
      html: () => `<h2>${admin() ? 'Dashboard' : 'My dashboard'}</h2><div class="bar"><div><label>Charts from</label><input type="date" data-d="from" value="${D.from}"></div><div><label>to</label><input type="date" data-d="to" value="${D.to}"></div></div><div class="grid" id="cards"></div>
      <div class="grid g2"><div class="card"><h3>${admin() ? 'Staff-wise' : 'My'} meters</h3><canvas id="c1"></canvas></div><div class="card"><h3>Style-wise meters (top 10)</h3><canvas id="c2"></canvas></div><div class="card"><h3>Department-wise meters</h3><canvas id="c3"></canvas></div></div>`,
      async draw() {
        const l = live(), t = today(), td = sum(l.filter(p => p.date === t)), mo = sum(l.filter(p => p.date >= mStart(t) && p.date <= mEnd(t)));
        const st = x => `<div class="card stat"><small>${x[0]}</small><span class="big">${x[1]}</span></div>`;
        $('#cards').innerHTML = [admin() && ['Total staff', staffLive().length], ['Today rolls', N(td.r)], ['Today meters', N(td.m)], ['Month rolls', N(mo.r)], ['Month meters', N(mo.m)], ['In PROCESS', l.filter(p => p.status === 'PROCESS').length], ['FINISHED', l.filter(p => p.status === 'FINISHED').length]].filter(Boolean).map(st).join('');
        try { await loadJS(LIB.chart) } catch (e) { return }
        if (route !== 'dash') return;
        const r = filt(l, D), by = k => [...group(r, k)].map(([a, b]) => [a, sum(b).m]).sort((a, b) => b[1] - a[1]);
        const pal = ['#0B1B33', '#C9A96E', '#2F4B7C', '#E6D3A8', '#6B7585', '#8C6D2F', '#9FB0CC', '#13294B'];
        charts.forEach(c => c.destroy()); charts = [];
        const mk = (id, type, rows) => charts.push(new Chart($(id), { type, data: { labels: rows.map(x => x[0]), datasets: [{ data: rows.map(x => x[1]), backgroundColor: type === 'bar' ? '#C9A96E' : pal, borderColor: '#0B1B33' }] }, options: { plugins: { legend: { display: type !== 'bar' } }, responsive: true } }));
        mk('#c1', 'bar', by(p => p.staffName).slice(0, 10)); mk('#c2', 'bar', by(p => p.style).slice(0, 10)); mk('#c3', 'doughnut', by(p => p.dept || 'Unassigned'));
      }
    },
    prod: {
      html: () => `<div class="row l" style="justify-content:space-between"><h2>${admin() ? 'Production' : 'My work'}</h2>${admin() ? '<button class="gold" data-act="add">+ New entry</button>' : ''}</div>${fbar()}<div id="res"></div>`,
      draw() {
        const l = filt(live(), F0).sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt)), t = sum(l);
        $('#res').innerHTML = `<p class="m">${t.n} entries · <b>${N(t.r)} rolls / ${N(t.m)} m</b></p>` + (l.length ? l.map(p => `<div class="card ent"><div class="h"><b>${esc(p.style)}</b>${badge(p.status)}</div>
        <div>${esc(p.staffName)} · ${esc(p.dept || '')}</div><div><b>${N(p.rolls)} rolls / ${N(p.meters)} m</b> <span class="m">${p.date}${p.order ? ' · Order ' + esc(p.order) : ''}</span></div>
        <div class="row"><button class="sm" data-act="view" data-id="${p.id}">View</button>${admin() ? `<button class="sm" data-act="edit" data-id="${p.id}">Edit</button><button class="sm" data-act="fin" data-id="${p.id}">${p.status === 'PROCESS' ? 'Mark FINISHED' : 'Back to PROCESS'}</button><button class="sm danger" data-act="del" data-id="${p.id}">Delete</button>` : ''}</div></div>`).join('') : '<div class="empty">No entries match. Adjust the filters' + (admin() ? ' or add a new entry.' : '.') + '</div>');
      }
    },
    styles: {
      html: () => `<h2>Style-wise register</h2>${fbar()}<div id="res"></div>`,
      draw() {
        const g = [...group(filt(live(), F0), p => p.style)].sort((a, b) => a[0].localeCompare(b[0]));
        const tb = (h, rows) => `<div class="tw"><table><tr>${h.map((x, i) => `<th class="${i > 0 && i < 5 && h.length > 4 ? 'r' : ''}">${x}</th>`).join('')}</tr>${rows}</table></div>`;
        $('#res').innerHTML = g.length ? g.map(([s, l]) => {
          const t = sum(l), pr = sum(l.filter(p => p.status === 'PROCESS')), fi = sum(l.filter(p => p.status === 'FINISHED'));
          const sw = [...group(l, p => p.staffId)].map(([, x]) => { const a = sum(x); return `<tr><td>${esc(x[0].staffName)}</td><td class="r">${N(a.r)}</td><td class="r">${N(a.m)}</td><td class="r">${N(sum(x.filter(p => p.status === 'PROCESS')).m)}</td><td class="r">${N(sum(x.filter(p => p.status === 'FINISHED')).m)}</td></tr>` }).join('');
          const dw = l.slice().sort((a, b) => b.date.localeCompare(a.date)).map(p => `<tr><td>${p.date}</td><td>${esc(p.staffName)}</td><td class="r">${N(p.rolls)}</td><td class="r">${N(p.meters)}</td><td>${badge(p.status)}</td></tr>`).join('');
          return `<details><summary><b>${esc(s)}</b><span><b>TOTAL: ${N(t.r)} ROLLS / ${N(t.m)} METERS</b></span></summary><div>
          <p class="m">PROCESS: ${N(pr.r)} rolls / ${N(pr.m)} m &nbsp;·&nbsp; FINISHED: ${N(fi.r)} rolls / ${N(fi.m)} m</p>
          ${tb(['Staff', 'Rolls', 'Meters', 'Process m', 'Finished m'], sw + `<tr class="tot"><td>TOTAL</td><td class="r">${N(t.r)}</td><td class="r">${N(t.m)}</td><td class="r">${N(pr.m)}</td><td class="r">${N(fi.m)}</td></tr>`)}
          <p class="m" style="margin-top:12px">Date-wise history</p>${tb(['Date', 'Staff', 'Rolls', 'Meters', 'Status'], dw)}</div></details>`
        }).join('') : '<div class="empty">No styles yet. Totals appear here as soon as production entries are saved.</div>';
      }
    },
    staff: {
      html: () => `<div class="row l" style="justify-content:space-between"><h2>Staff directory</h2><button class="gold" data-act="add-staff">+ Add staff</button></div><div class="bar"><div><input data-f="sq" placeholder="Search name, ID, department" value="${esc(F0.sq || '')}"></div><div><select data-f="sa"><option value="">All</option><option value="1">Active</option><option value="0">Inactive</option></select></div></div><div id="res"></div>`,
      draw() {
        const l = staffLive().filter(s => (!F0.sq || [s.name, s.code, s.dept].join(' ').toLowerCase().includes(F0.sq.toLowerCase())) && (!F0.sa || (s.active ? '1' : '0') === F0.sa)).sort((a, b) => a.name.localeCompare(b.name));
        $('#res').innerHTML = l.length ? l.map(s => { const t = sum(live().filter(p => p.staffId === s.id)); return `<div class="card"><div class="row l"><span>${s.photo ? `<img class="av" src="${s.photo}" alt="">` : `<span class="av">${esc(s.name[0] || '?')}</span>`}</span>
        <div style="flex:1"><b>${esc(s.name)}</b> <span class="badge ${s.active ? 'FINISHED' : 'PROCESS'}">${s.active ? 'Active' : 'Inactive'}</span><div class="m">${esc(s.code)} · ${esc(s.dept || 'No department')} · Joined ${s.joined || '-'}<br>${N(t.r)} rolls / ${N(t.m)} m total</div></div></div>
        <div class="row"><button class="sm" data-act="edit-staff" data-id="${s.id}">Edit</button><button class="sm danger" data-act="del-staff" data-id="${s.id}">Delete</button></div></div>` }).join('') : '<div class="empty">No staff yet. Add a name once and it stays in the production-entry list.</div>';
      }
    },
    reports: {
      html: () => `<h2>Reports</h2><div class="bar"><div><label>Report</label><select data-r2="type">${Object.entries(RT).map(([k, v]) => `<option value="${k}" ${RP.type === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div><label>From</label><input type="date" id="rf" data-r2="from" value="${RP.from}"></div><div><label>To</label><input type="date" id="rt" data-r2="to" value="${RP.to}"></div></div>
      <div class="row l" style="margin-bottom:12px"><button class="gold" data-act="exp" data-id="pdf">PDF</button><button class="gold" data-act="exp" data-id="xlsx">Excel</button><button class="gold" data-act="exp" data-id="csv">CSV</button></div><div id="res" class="card tw"></div>`,
      draw() { const r = build(); $('#res').innerHTML = `<h3>${r.title}</h3><p class="m">${r.period}</p><table><tr>${r.head.map(h => `<th>${h}</th>`).join('')}</tr>${r.rows.map(x => `<tr>${x.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}<tr class="tot">${r.foot.map(c => `<td>${esc(c)}</td>`).join('')}</tr></table>` }
    },
    settings: {
      html: () => `<h2>Company profile</h2><form class="card" id="cf"><label>Company name</label><input name="name" required value="${esc(S.co.name)}"><label>Address</label><textarea name="address" rows="2">${esc(S.co.address)}</textarea>
      <label>Contact number</label><input name="phone" value="${esc(S.co.phone)}"><label>Email</label><input name="email" type="email" value="${esc(S.co.email)}"><label>Logo</label><input name="logo" type="file" accept="image/*">
      <div class="row"><button class="gold">Save profile</button></div></form><h2>Backup and restore</h2><div class="card"><p class="m">Backup saves staff, production records (including deleted-flagged ones, with audit history) and company profile. Restore merges a backup into the database: it never removes records.</p>
      <div class="row l"><button class="gold" data-act="backup">Download backup</button><button data-act="restore">Restore from file</button><input id="rfile" type="file" accept=".json" hidden></div></div>`,
      draw() { const f = $('#cf'); if (f && !f.dataset.b) { f.dataset.b = 1; f.onsubmit = async e => { e.preventDefault(); const fd = new FormData(f), o = { name: fd.get('name').trim(), address: fd.get('address'), phone: fd.get('phone'), email: fd.get('email') }; const lf = fd.get('logo'); if (lf && lf.size) o.logo = await img(lf, 240); save(doc(db, 'settings', 'company'), o); toast('Company profile saved') } } }
    }
  };

  // ---------- reports ----------
  const RT = { daily: 'Daily production report', weekly: 'Weekly production report', monthly: 'Monthly production report', staff: 'Staff-wise report', style: 'Style-wise report', process: 'PROCESS report', finished: 'FINISHED report' };
  function preset(t) { const d = today(); RP.type = t; if (t === 'daily') [RP.from, RP.to] = [d, d]; else if (t === 'weekly') [RP.from, RP.to] = [addDays(d, -6), d]; else if (t === 'process') [RP.from, RP.to] = ['', '']; else [RP.from, RP.to] = [mStart(d), mEnd(d)]; $('#rf').value = RP.from; $('#rt').value = RP.to }
  function build() {
    const st = RP.type === 'process' ? 'PROCESS' : RP.type === 'finished' ? 'FINISHED' : '', l = filt(live(), { from: RP.from, to: RP.to, status: st }).sort((a, b) => a.date.localeCompare(b.date)), t = sum(l);
    const period = RP.from || RP.to ? `Period: ${RP.from || 'start'} to ${RP.to || 'today'}` : 'Period: all dates';
    const mini = x => { const a = sum(x); return [a.n, a.r, a.m, sum(x.filter(p => p.status === 'PROCESS')).m, sum(x.filter(p => p.status === 'FINISHED')).m] };
    if (RP.type === 'staff' || RP.type === 'style') {
      const k = RP.type === 'staff' ? p => p.staffName : p => p.style, g = [...group(l, k)].sort((a, b) => a[0].localeCompare(b[0]));
      return { title: RT[RP.type], period, head: [RP.type === 'staff' ? 'Staff' : 'Style', 'Entries', 'Rolls', 'Meters', 'Process m', 'Finished m'], rows: g.map(([n, x]) => [n, ...mini(x).map(N)]), foot: ['TOTAL', ...mini(l).map(N)] };
    }
    return { title: RT[RP.type], period, head: ['Date', 'Staff', 'Style', 'Order', 'Dept', 'Rolls', 'Meters', 'Status'], rows: l.map(p => [p.date, p.staffName, p.style, p.order || '', p.dept || '', N(p.rolls), N(p.meters), p.status]), foot: ['TOTAL', '', '', '', '', N(t.r), N(t.m), t.n + ' entries'] };
  }
  const dl = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) };
  async function exportRep(kind) {
    const r = build(), name = `${(S.co.name || 'report').replace(/\W+/g, '_')}_${RP.type}_${today()}`;
    if (kind === 'csv') { const q = v => '"' + String(v).replace(/"/g, '""') + '"'; return dl(new Blob(['\ufeff' + [r.head, ...r.rows, r.foot].map(x => x.map(q).join(',')).join('\r\n')], { type: 'text/csv' }), name + '.csv') }
    if (kind === 'xlsx') { await loadJS(LIB.xlsx); const ws = XLSX.utils.aoa_to_sheet([[S.co.name || 'Production Hub'], [r.title], [r.period], [], r.head, ...r.rows, r.foot]), wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Report'); return XLSX.writeFile(wb, name + '.xlsx') }
    for (const u of LIB.pdf) await loadJS(u);
    const d = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), W = 210, ph = d.internal.pageSize.getHeight();
    const band = () => { d.setFillColor(11, 27, 51); d.rect(0, 0, W, 28, 'F'); let x = 10; if (S.co.logo) { try { d.addImage(S.co.logo, 'PNG', 10, 5, 18, 18); x = 32 } catch (e) { } }
      d.setTextColor(255); d.setFont('times', 'bold'); d.setFontSize(16); d.text(S.co.name || 'Production Hub', x, 13); d.setFont('helvetica', 'normal'); d.setFontSize(8); d.setTextColor(201, 169, 110); d.text([S.co.address, [S.co.phone, S.co.email].filter(Boolean).join('  ')].filter(Boolean).join(' | ').slice(0, 95), x, 19);
      d.setTextColor(255); d.setFontSize(11); d.text(r.title, W - 10, 11, { align: 'right' }); d.setFontSize(8); d.text(r.period, W - 10, 17, { align: 'right' }); d.text('Generated ' + new Date().toLocaleString(), W - 10, 22, { align: 'right' }) };
    d.autoTable({ head: [r.head], body: r.rows, foot: [r.foot], showFoot: 'lastPage', theme: 'grid', margin: { top: 34, left: 10, right: 10, bottom: 16 }, styles: { fontSize: 8, cellPadding: 1.8 }, headStyles: { fillColor: [11, 27, 51], textColor: [201, 169, 110] }, footStyles: { fillColor: [201, 169, 110], textColor: [11, 27, 51] },
      didDrawPage: () => { band(); d.setTextColor(107, 117, 133); d.setFontSize(8); d.text('Page ' + d.internal.getCurrentPageInfo().pageNumber, W / 2, ph - 8, { align: 'center' }) } });
    d.save(name + '.pdf');
  }

  // ---------- forms ----------
  function entryForm(e) {
    const act = staffLive().filter(s => s.active || (e && s.id === e.staffId));
    if (!act.length) return toast('Add an active staff member first (Staff tab).', 1);
    const v = e || { date: today() }, depts = ['Weaving', 'Dyeing', 'Printing', 'Processing', 'Finishing', 'Checking', 'Packing'];
    modal(e ? 'Edit entry' : 'New production entry', `<label>Staff name</label><select name="staffId" required>${act.map(s => `<option value="${s.id}" ${s.id === v.staffId ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
    <label>Style number</label><input name="style" required value="${esc(v.style)}"><label>Order number (optional)</label><input name="order" value="${esc(v.order)}"><label>Fabric name (optional)</label><input name="fabric" value="${esc(v.fabric)}"><label>Colour (optional)</label><input name="colour" value="${esc(v.colour)}">
    <div class="bar"><div><label>Rolls</label><input name="rolls" type="number" min="1" step="1" required value="${v.rolls ?? ''}" inputmode="numeric"></div><div><label>Total meters</label><input name="meters" type="number" min="0.01" step="0.01" required value="${v.meters ?? ''}" inputmode="decimal"></div></div>
    <label>Work date</label><input name="date" type="date" required value="${v.date}"><label>Department / process</label><input name="dept" list="dl" value="${esc(v.dept)}"><datalist id="dl">${depts.map(x => `<option>${x}</option>`).join('')}</datalist><label>Remarks</label><textarea name="remarks" rows="2">${esc(v.remarks)}</textarea>`, 'Save entry', fd => {
      const sf = S.staff.find(s => s.id === fd.get('staffId')), rolls = +fd.get('rolls'), meters = +fd.get('meters'), style = fd.get('style').trim().toUpperCase();
      if (!sf || !style) throw new Error('Staff and style are required');
      if (!Number.isInteger(rolls) || rolls < 1) throw new Error('Rolls must be a whole number of 1 or more');
      if (!(meters > 0)) throw new Error('Meters must be greater than 0');
      const now = new Date().toISOString(), data = { staffId: sf.id, staffName: e && e.staffId === sf.id ? e.staffName : sf.name, style, order: fd.get('order').trim(), fabric: fd.get('fabric').trim(), colour: fd.get('colour').trim(), rolls, meters, date: fd.get('date'), dept: fd.get('dept').trim(), remarks: fd.get('remarks').trim(), updatedAt: now };
      if (e) { data.hist = [...(e.hist || []), { at: now, by: me.email, ev: 'Edited' }]; save(doc(db, 'production', e.id), data) }
      else { const id = crypto.randomUUID(); save(doc(db, 'production', id), { ...data, id, status: 'PROCESS', finishedAt: null, deleted: false, createdAt: now, hist: [{ at: now, by: me.email, ev: 'Created', to: 'PROCESS' }] }) }
      toast(navigator.onLine ? 'Entry saved' : 'Saved on this phone: will sync when online');
    });
  }
  function staffForm(s) {
    modal(s ? 'Edit staff' : 'Add staff', `<label>Name</label><input name="name" required value="${esc(s?.name)}"><label>Department</label><input name="dept" value="${esc(s?.dept)}"><label>Joining date</label><input name="joined" type="date" value="${s?.joined || today()}">
    <label>Status</label><select name="active"><option value="1">Active</option><option value="0" ${s && !s.active ? 'selected' : ''}>Inactive</option></select><label>Profile photo (optional)</label><input name="photo" type="file" accept="image/*">
    ${s ? '' : '<p class="m">Optional staff login (so they can see their own work):</p><label>Login email</label><input name="email" type="email"><label>Temporary password (6+ characters)</label><input name="pw" minlength="6">'}`, 'Save staff', async fd => {
      const name = fd.get('name').trim();
      if (staffLive().some(x => x.name.toLowerCase() === name.toLowerCase() && x.id !== s?.id)) throw new Error('A staff member with this name already exists');
      const data = { name, dept: fd.get('dept').trim(), joined: fd.get('joined'), active: fd.get('active') === '1' }, pf = fd.get('photo'); if (pf && pf.size) data.photo = await img(pf, 120);
      if (s) return void (save(doc(db, 'staff', s.id), data), toast('Staff updated'));
      const id = crypto.randomUUID(), mx = Math.max(0, ...S.staff.map(x => +String(x.code).replace(/\D/g, '') || 0));
      save(doc(db, 'staff', id), { ...data, id, code: 'STF-' + String(mx + 1).padStart(4, '0'), deleted: false });
      if (fd.get('email')) {
        const sec = initializeApp(cfg, 'sec' + Date.now()), c = await A.createUserWithEmailAndPassword(A.getAuth(sec), fd.get('email'), fd.get('pw'));
        await setDoc(doc(db, 'users', c.user.uid), { role: 'staff', staffId: id, email: fd.get('email') }); await A.signOut(A.getAuth(sec));
      }
      toast('Staff added: now available in the entry list');
    });
  }
  async function setStatus(e) {
    const to = e.status === 'PROCESS' ? 'FINISHED' : 'PROCESS';
    if (!await ask(`Change <b>${esc(e.style)}</b> (${esc(e.staffName)}) from ${e.status} to <b>${to}</b>?`, 'Yes, change')) return;
    const now = new Date().toISOString(); save(doc(db, 'production', e.id), { status: to, finishedAt: to === 'FINISHED' ? now : null, updatedAt: now, hist: [...(e.hist || []), { at: now, by: me.email, ev: 'Status', from: e.status, to }] });
  }
  const evt = h => `<tr><td>${new Date(h.at).toLocaleString()}</td><td>${esc(h.ev)}${h.from ? ` ${h.from} → ${h.to}` : h.to ? ' → ' + h.to : ''}</td><td>${esc(h.by)}</td></tr>`;
  function viewEntry(p) {
    modal(esc(p.style), `<p>${badge(p.status)} ${esc(p.staffName)} · ${esc(p.dept || '')}</p><p><b>${N(p.rolls)} rolls / ${N(p.meters)} m</b> on ${p.date}</p>
    <p class="m">${[p.order && 'Order ' + esc(p.order), p.fabric && esc(p.fabric), p.colour && esc(p.colour)].filter(Boolean).join(' · ')}<br>${esc(p.remarks)}</p>
    <p class="m">Created ${new Date(p.createdAt).toLocaleString()}<br>Last updated ${new Date(p.updatedAt).toLocaleString()}<br>Completed ${p.finishedAt ? new Date(p.finishedAt).toLocaleString() : 'not yet'}</p>
    <div class="tw"><table><tr><th>When</th><th>Event</th><th>By</th></tr>${(p.hist || []).slice().reverse().map(evt).join('')}</table></div>`);
  }
  async function backup() { dl(new Blob([JSON.stringify({ v: 1, at: new Date().toISOString(), company: S.co, staff: S.staff, production: S.prod })], { type: 'application/json' }), `production-hub-backup-${today()}.json`) }
  async function restore(file) {
    const j = JSON.parse(await file.text()); if (!j.staff || !j.production) throw new Error('Not a Production Hub backup');
    if (!await ask(`Restore ${j.staff.length} staff and ${j.production.length} production records? Records with the same ID are overwritten by the backup; nothing is removed.`, 'Restore')) return;
    const items = [...j.staff.map(x => ['staff', x]), ...j.production.map(x => ['production', x])]; if (j.company?.name) items.push(['settings', j.company, 'company']);
    for (let i = 0; i < items.length; i += 400) { const b = writeBatch(db); items.slice(i, i + 400).forEach(([c, x, id]) => b.set(doc(db, c, id || x.id), x, { merge: true })); await b.commit() }
    toast('Backup restored');
  }

  // ---------- events ----------
  document.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-act]'); if (!b || !me && b.dataset.act !== 'logout') return; const id = b.dataset.id, p = S.prod.find(x => x.id === id);
    try {
      switch (b.dataset.act) {
        case 'close': $('#dlg').close(); break;
        case 'logout': await A.signOut(auth); location.reload(); break;
        case 'add': entryForm(); break; case 'edit': entryForm(p); break; case 'view': viewEntry(p); break; case 'fin': await setStatus(p); break;
        case 'del': if (await ask(`Delete <b>${esc(p.style)}</b> (${N(p.rolls)} rolls / ${N(p.meters)} m, ${esc(p.staffName)})? It is removed from all totals but kept in the audit trail and backups.`, 'Delete')) { const now = new Date().toISOString(); save(doc(db, 'production', id), { deleted: true, updatedAt: now, hist: [...(p.hist || []), { at: now, by: me.email, ev: 'Deleted' }] }); toast('Entry deleted') } break;
        case 'add-staff': staffForm(); break; case 'edit-staff': staffForm(S.staff.find(x => x.id === id)); break;
        case 'del-staff': { const s = S.staff.find(x => x.id === id); if (await ask(`Delete <b>${esc(s.name)}</b>? They disappear from the entry list; all their production history stays.`, 'Delete')) save(doc(db, 'staff', id), { deleted: true, active: false }) } break;
        case 'exp': await exportRep(id); break; case 'backup': backup(); break; case 'restore': $('#rfile').click(); break;
      }
    } catch (e) { toast(e.message, 1) }
  });
  document.addEventListener('input', e => {
    const t = e.target, d = t.dataset; if (!cur) return;
    if (d.f) { F0[d.f] = t.value; cur.draw() } else if (d.d) { D[d.d] = t.value; cur.draw() } else if (d.r2) { if (d.r2 === 'type') preset(t.value); else RP[d.r2] = t.value; cur.draw() }
  });
  document.addEventListener('change', e => { if (e.target.id === 'rfile' && e.target.files[0]) restore(e.target.files[0]).catch(x => toast(x.message, 1)) });
}
