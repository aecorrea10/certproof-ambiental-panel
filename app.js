/* CertProof Ambiental — interactive demo. All data is fictitious development data. */
(() => {
  'use strict';

  const STORAGE_KEY = 'certproof-acumar-demo-v2';
  const WELCOME_KEY = 'certproof-acumar-welcome';
  const ACCESS_UNTIL = typeof window.CERTPROOF_ACCESS_UNTIL === 'string' ? window.CERTPROOF_ACCESS_UNTIL : null;

  const titles = {
    operation: 'Operación territorial',
    'mobile-orders': 'Mis órdenes',
    'mobile-execute': 'Ejecutar orden',
    'mobile-sync': 'Revisar y sincronizar',
    dossier: 'Expediente de orden',
    review: 'Bandeja de revisión'
  };
  const fieldViews = ['mobile-orders', 'mobile-execute', 'mobile-sync'];
  const categories = ['before', 'during', 'after'];
  const labelByCategory = { before: 'Antes de intervenir', during: 'Durante la limpieza', after: 'Después de intervenir' };
  const shortByCategory = { before: 'Antes', during: 'Durante', after: 'Después' };
  const labelByStatus = { planned: 'Planificada', assigned: 'Asignada', in_progress: 'En ejecución', ready_for_review: 'Lista para revisión', approved: 'Aprobada', observed: 'Observada', supplement_requested: 'Complemento solicitado' };
  const labelByDecision = { approved: 'Aprobada', observed: 'Observada', supplement_requested: 'Complemento solicitado' };
  const labelByCriticality = { critical: 'Crítica', high: 'Alta', medium: 'Media', low: 'Baja' };
  const criticalityRank = { critical: 0, high: 1, medium: 2, low: 3 };

  const baseOrders = [
    { id: 'OA-ACU-2026-041', point: 'Punto demo Ribera Sur', jurisdiction: 'AR-B', criticality: 'critical', status: 'assigned', sla: 'Hoy · 17:00', slaGroup: 'today', provider: 'Cuadrilla Desarrollo 01', x: 34, y: 62, type: 'Microbasural en margen' },
    { id: 'OA-ACU-2026-040', point: 'Tramo demo Arroyo Este', jurisdiction: 'AR-C', criticality: 'high', status: 'ready_for_review', sla: 'Hoy · 14:30', slaGroup: 'risk', provider: 'Prestador Demo Norte', x: 72, y: 38, type: 'Limpieza de tramo' },
    { id: 'OA-ACU-2026-039', point: 'Microbasural demo Oeste', jurisdiction: 'AR-B', criticality: 'medium', status: 'in_progress', sla: 'Mañana · 10:00', slaGroup: 'all', provider: 'Cuadrilla Desarrollo 02', x: 16, y: 40, type: 'Retiro de residuos' },
    { id: 'OA-ACU-2026-038', point: 'Ribera demo Puente Norte', jurisdiction: 'AR-C', criticality: 'low', status: 'approved', sla: 'Cerrada', slaGroup: 'all', provider: 'Prestador Demo Norte', x: 84, y: 22, type: 'Control posterior' },
    { id: 'OA-ACU-2026-042', point: 'Sector demo Bañado Central', jurisdiction: 'AR-B', criticality: 'high', status: 'planned', sla: 'Viernes · 12:00', slaGroup: 'all', provider: 'Sin asignar', x: 52, y: 74, type: 'Relevamiento inicial' }
  ];

  // Pre-loaded evidence for orders that are already further along (fictitious).
  const seededEvidence = [
    ...categories.map((category, i) => ({ orderId: 'OA-ACU-2026-040', category, capturedAt: `10:${12 + i * 9}`, syncState: 'uploaded' })),
    { orderId: 'OA-ACU-2026-039', category: 'before', capturedAt: '09:05', syncState: 'uploaded' },
    ...categories.map((category, i) => ({ orderId: 'OA-ACU-2026-038', category, capturedAt: `08:${10 + i * 11}`, syncState: 'uploaded' }))
  ];

  // ---------- state ----------
  const memoryStore = {};
  const store = {
    get(key) { try { return window.localStorage.getItem(key); } catch { return memoryStore[key] ?? null; } },
    set(key, value) { try { window.localStorage.setItem(key, value); } catch { memoryStore[key] = value; } }
  };

  function freshState() {
    return {
      online: false,
      orders: structuredCloneSafe(baseOrders),
      activeOrderId: 'OA-ACU-2026-041',
      selectedOrderId: 'OA-ACU-2026-041',
      evidence: seededEvidence.map((item) => ({ ...item, id: `${item.orderId}-${item.category}`, provenance: 'device_camera', assertionClass: 'observed', hash: fakeHash(`${item.orderId}:${item.category}`) })),
      decisions: [{ orderId: 'OA-ACU-2026-038', decision: 'approved', reason: 'Etapas completas y punto despejado en la foto final.', at: 'Ayer · 18:20', reviewer: 'Revisora demo', assertionClass: 'professionally_assessed' }],
      events: [],
      createdExample: false
    };
  }

  function structuredCloneSafe(value) { return JSON.parse(JSON.stringify(value)); }

  let state = freshState();
  try {
    const stored = store.get(STORAGE_KEY);
    if (stored) state = { ...freshState(), ...JSON.parse(stored) };
  } catch { state = freshState(); }

  function persist() { store.set(STORAGE_KEY, JSON.stringify(state)); }

  // ---------- helpers ----------
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const nowLabel = () => new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit' }).format(new Date());
  const orderById = (id) => state.orders.find((order) => order.id === id);
  const activeOrder = () => orderById(state.activeOrderId) || state.orders[0];
  const evidenceFor = (orderId) => state.evidence.filter((item) => item.orderId === orderId);
  const evidenceOf = (orderId, category) => evidenceFor(orderId).filter((item) => item.category === category).at(-1);
  const decisionsFor = (orderId) => state.decisions.filter((item) => item.orderId === orderId);
  const isPhone = () => window.matchMedia('(max-width: 720px)').matches;

  function fakeHash(seed) {
    let h1 = 0x811c9dc5; let out = '';
    for (let round = 0; out.length < 64; round += 1) {
      for (const ch of `${seed}#${round}`) { h1 ^= ch.charCodeAt(0); h1 = Math.imul(h1, 16777619) >>> 0; }
      out += h1.toString(16).padStart(8, '0');
    }
    return out.slice(0, 64);
  }

  async function sha256Hex(text) {
    try {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch { return fakeHash(text); }
  }

  function seeded(seedText) {
    let seed = 0;
    for (const ch of seedText) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  }

  let toastTimer;
  function toast(message) {
    const element = $('#toast');
    element.textContent = message;
    element.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => element.classList.remove('show'), 2800);
  }

  // ---------- simulated scenes (no real photos) ----------
  function scene(orderId, category, { label = true } = {}) {
    const rnd = seeded(`${orderId}:${category}`);
    const sky = category === 'after' ? ['#bfe3f2', '#e9f6fb'] : ['#c9d7dd', '#eef2f2'];
    const ground = category === 'after' ? '#8fbf6a' : '#9a9f74';
    let piles = '';
    const pileCount = category === 'before' ? 7 : category === 'during' ? 3 : 0;
    for (let i = 0; i < pileCount; i += 1) {
      const x = 40 + rnd() * 300; const y = 170 + rnd() * 40; const w = 26 + rnd() * 34;
      const colors = ['#6e6a5f', '#8a7f6b', '#4d6a7a', '#a35d43', '#c9c3b2'];
      piles += `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${w.toFixed(0)}" ry="${(w * 0.45).toFixed(0)}" fill="${colors[i % colors.length]}"/>`;
      piles += `<rect x="${(x - 6).toFixed(0)}" y="${(y - 14).toFixed(0)}" width="12" height="10" rx="2" fill="#e4e0d4" transform="rotate(${(rnd() * 40 - 20).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})"/>`;
    }
    let extra = '';
    if (category === 'during') {
      extra = '<g transform="translate(250 128)"><rect x="0" y="18" width="92" height="40" rx="6" fill="#e2a23a"/><rect x="62" y="0" width="34" height="34" rx="5" fill="#f0b955"/><rect x="68" y="6" width="20" height="14" rx="2" fill="#bfe3f2"/><circle cx="20" cy="62" r="10" fill="#26302b"/><circle cx="76" cy="62" r="10" fill="#26302b"/></g>'
        + '<g fill="#f08c2b"><circle cx="150" cy="150" r="7"/><rect x="144" y="157" width="12" height="22" rx="4"/></g><g fill="#f08c2b"><circle cx="190" cy="146" r="7"/><rect x="184" y="153" width="12" height="22" rx="4"/></g>';
    }
    if (category === 'after') {
      extra = '<g fill="#5d9a45"><circle cx="70" cy="150" r="16"/><circle cx="320" cy="146" r="20"/><circle cx="200" cy="156" r="12"/></g><path d="M40 200 q60 -10 120 0 t120 0 t80 0" stroke="#7fb35c" stroke-width="3" fill="none"/>';
    }
    const caption = label ? `<rect x="10" y="10" rx="8" width="${shortByCategory[category].length * 9 + 22}" height="24" fill="rgba(0,0,0,.45)"/><text x="21" y="27" font-family="sans-serif" font-size="13" font-weight="700" fill="#fff">${shortByCategory[category]}</text>` : '';
    return `<svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Escena simulada: ${labelByCategory[category]}">
      <defs><linearGradient id="s-${orderId}-${category}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient></defs>
      <rect width="400" height="260" fill="url(#s-${orderId}-${category})"/>
      <path d="M0 120 L60 96 L120 112 L190 88 L260 108 L330 92 L400 110 V140 H0Z" fill="#a9b9a8" opacity=".7"/>
      <rect y="130" width="400" height="130" fill="${ground}"/>
      <path d="M0 230 C90 210 180 250 260 228 S400 220 400 220 V260 H0Z" fill="#5a8aa0" opacity=".85"/>
      ${piles}${extra}${caption}
    </svg>`;
  }

  // ---------- map ----------
  function basemap() {
    return `<svg class="basemap" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <defs><pattern id="grid" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M6 0H0V6" fill="none" stroke="#dbe3d4" stroke-width=".3"/></pattern></defs>
      <rect width="100" height="100" fill="#eef2e8"/><rect width="100" height="100" fill="url(#grid)"/>
      <path d="M0 18 L100 30 M0 52 L100 46 M0 86 L100 80 M22 0 L28 100 M58 0 L50 100 M86 0 L80 100" stroke="#fff" stroke-width="1.4" opacity=".9"/>
      <path d="M-2 70 C 15 64, 22 80, 38 70 S 60 48, 72 52 S 92 40, 102 44" fill="none" stroke="#9cc7d8" stroke-width="5" stroke-linecap="round"/>
      <path d="M-2 70 C 15 64, 22 80, 38 70 S 60 48, 72 52 S 92 40, 102 44" fill="none" stroke="#7fb3c9" stroke-width="1.4" stroke-dasharray="2 2"/>
      <path d="M8 26 q10 -6 18 2 q-6 10 -18 -2Z M60 84 q10 -8 20 0 q-8 10 -20 0Z" fill="#cfe2bd"/>
    </svg>`;
  }

  // ---------- rendering ----------
  function renderConnectivity() {
    const button = $('#connectivity');
    button.classList.toggle('offline', !state.online);
    button.classList.toggle('online', state.online);
    button.querySelector('b').textContent = state.online ? 'Con conexión' : 'Sin conexión';
    $$('.net').forEach((element) => {
      element.classList.toggle('online', state.online);
      element.classList.toggle('offline', !state.online);
      element.textContent = state.online ? 'Con señal' : 'Sin señal';
    });
  }

  function renderKpis() {
    const open = state.orders.filter((order) => !['approved'].includes(order.status));
    const today = state.orders.filter((order) => order.slaGroup === 'today' || order.slaGroup === 'risk').filter((order) => order.status !== 'approved');
    const review = state.orders.filter((order) => order.status === 'ready_for_review');
    const queued = state.evidence.filter((item) => item.syncState === 'queued');
    $('#kpis').innerHTML = [
      ['', 'Órdenes abiertas', open.length, `${state.orders.length} en total`],
      ['risk', 'Vencen hoy', today.length, 'Prioridad de la jornada'],
      ['amber', 'Para revisar', review.length, 'Esperan decisión humana'],
      ['ok', 'Fotos en cola', queued.length, state.online ? 'Listas para subir' : 'Guardadas sin señal']
    ].map(([tone, label, value, hint]) => `<div class="kpi ${tone}"><small>${label}</small><strong>${value}</strong><span>${hint}</span></div>`).join('');
    const badge = $('#nav-review-badge');
    badge.hidden = review.length === 0;
    badge.textContent = review.length;
    const count = $('#review-count');
    count.textContent = review.length ? `${review.length} ${review.length === 1 ? 'pendiente' : 'pendientes'}` : 'Sin pendientes';
    count.className = `pill ${review.length ? 'amber' : 'ok'}`;
  }

  function filteredOrders() {
    const status = $('#status-filter').value;
    const jurisdiction = $('#jurisdiction-filter').value;
    const sla = $('#sla-filter').value;
    const query = $('#order-search').value.trim().toLowerCase();
    return state.orders
      .filter((order) => (status === 'all' || order.status === status) && (jurisdiction === 'all' || order.jurisdiction === jurisdiction) && (sla === 'all' || order.slaGroup === sla))
      .filter((order) => !query || `${order.id} ${order.point} ${order.provider}`.toLowerCase().includes(query))
      .sort((a, b) => criticalityRank[a.criticality] - criticalityRank[b.criticality]);
  }

  function orderCard(order) {
    const done = evidenceFor(order.id).length;
    const tags = [`<span class="tag">${order.jurisdiction === 'AR-C' ? 'CABA' : 'Buenos Aires'}</span>`, `<span class="tag ${order.slaGroup !== 'all' ? 'risk' : ''}">${order.sla}</span>`, `<span class="tag">${Math.min(done, 3)}/3 fotos</span>`];
    return `<button class="order-card ${order.criticality} ${order.id === state.selectedOrderId ? 'selected' : ''}" data-order="${order.id}">
      <span class="bar"></span>
      <span><strong>${order.point}</strong><small>${order.id} · ${order.provider}</small><span class="order-meta">${tags.join('')}</span></span>
      <span class="status ${order.status}">${labelByStatus[order.status] ?? order.status}</span>
    </button>`;
  }

  function renderOrders() {
    const visible = filteredOrders();
    $('#order-list').innerHTML = visible.map(orderCard).join('') || '<p class="empty">No hay órdenes para estos filtros.</p>';
    $('#order-count').textContent = `${visible.length} ${visible.length === 1 ? 'orden' : 'órdenes'}`;
    const selected = orderById(state.selectedOrderId);
    const tip = selected ? `<div class="map-tip"><div><strong>${selected.point}</strong>${selected.id} · ${labelByStatus[selected.status]}</div><button class="btn ghost" data-open-dossier="${selected.id}">Expediente</button></div>` : '';
    $('#map').innerHTML = basemap() + state.orders.map((order) => `<button class="map-point ${order.criticality} ${order.id === state.selectedOrderId ? 'selected' : ''}" style="left:${order.x}%;top:${order.y}%" data-order="${order.id}" aria-label="${order.point}">${order.id.slice(-2)}</button>`).join('') + tip;
    renderKpis();
  }

  function renderMobile() {
    const mine = state.orders.filter((order) => order.provider.startsWith('Cuadrilla') && order.status !== 'approved').sort((a, b) => criticalityRank[a.criticality] - criticalityRank[b.criticality]);
    const shots = mine.reduce((sum, order) => sum + Math.min(evidenceFor(order.id).length, 3), 0);
    const queued = state.evidence.filter((item) => item.syncState === 'queued').length;
    $('#day-progress').innerHTML = `<div><strong>${mine.length}</strong><small>Órdenes hoy</small></div><div><strong>${shots}/${mine.length * 3}</strong><small>Fotos</small></div><div><strong>${queued}</strong><small>Sin subir</small></div>`;
    $('#mobile-order-list').innerHTML = mine.map((order) => {
      const done = Math.min(evidenceFor(order.id).length, 3);
      const action = order.status === 'ready_for_review' ? 'Ver envío' : done ? 'Continuar' : 'Iniciar orden';
      return `<button class="m-order" data-start="${order.id}">
        <span class="m-order-top"><span><strong>${order.point}</strong><small>${order.id} · ${order.type}</small></span><span class="priority ${order.criticality}">${labelByCriticality[order.criticality]}</span></span>
        <span class="progress"><i style="width:${(done / 3) * 100}%"></i></span>
        <span class="m-order-foot"><span>${order.sla} · ${done}/3 fotos</span><span class="go">${action} →</span></span>
      </button>`;
    }).join('') || '<p class="empty">No tenés órdenes asignadas.</p>';
    renderExecute();
    renderSync();
    renderConnectivity();
  }

  function renderExecute() {
    const order = activeOrder();
    $('#exec-order-id').textContent = order.id;
    $('#exec-order-point').textContent = `${order.point} · vence ${order.sla.toLowerCase()}`;
    let done = 0;
    for (const category of categories) {
      const item = evidenceOf(order.id, category);
      const check = $(`#${category}-check`);
      const row = $(`[data-row="${category}"]`);
      check.className = `check ${item ? 'done' : 'pending'}`;
      check.innerHTML = item ? '<svg style="width:14px;height:14px"><use href="#i-check"/></svg>' : String(categories.indexOf(category) + 1);
      row.classList.toggle('done', Boolean(item));
      $(`#${category}-thumb`).innerHTML = item ? scene(order.id, category, { label: false }) : '';
      $(`.camera-action[data-category="${category}"]`).textContent = item ? 'Repetir' : 'Usar cámara';
      if (item) done += 1;
    }
    $('#exec-progress').innerHTML = categories.map((category) => `<span class="step ${evidenceOf(order.id, category) ? 'done' : ''}"></span>`).join('');
    const button = $('#review-capture');
    button.textContent = done === 3 ? 'Revisar evidencia' : `Faltan ${3 - done} ${3 - done === 1 ? 'foto' : 'fotos'}`;
  }

  function renderSync() {
    const order = activeOrder();
    $('#mobile-sync .phone-head p').textContent = order.id;
    const items = evidenceFor(order.id);
    const required = categories.filter((category) => evidenceOf(order.id, category)).length;
    const pct = Math.round((required / 3) * 100);
    $('#completeness').innerHTML = `<div class="ring" style="--p:${pct}"><b>${pct}%</b></div><div><strong>${required === 3 ? 'Evidencia completa' : `${required} de 3 etapas`}</strong><small>${required === 3 ? 'Antes, durante y después capturadas.' : 'Completá las etapas faltantes en Captura.'}</small></div>`;
    $('#queue-count').textContent = `${items.length} ${items.length === 1 ? 'archivo' : 'archivos'}`;
    $('#sync-queue').innerHTML = items.map((item) => `<div class="queue-item"><div class="thumb">${scene(order.id, item.category, { label: false })}</div><div><strong>${labelByCategory[item.category]}</strong><code>sha256:${item.hash.slice(0, 16)}…</code></div><span class="q-state ${item.syncState}">${item.syncState === 'uploaded' ? 'Subida' : item.syncState === 'sending' ? 'Enviando' : 'En cola'}</span></div>`).join('') || '<p class="empty">Todavía no hay capturas.</p>';
    const queued = state.evidence.filter((item) => item.syncState === 'queued').length;
    const tab = $('#tab-queue');
    tab.hidden = queued === 0;
    tab.textContent = queued;
    const pending = items.filter((item) => item.syncState === 'queued').length;
    const button = $('#sync-button');
    button.disabled = pending === 0;
    button.textContent = pending === 0 ? (items.length ? 'Todo subido' : 'Nada para sincronizar') : state.online ? `Sincronizar ${pending} ${pending === 1 ? 'archivo' : 'archivos'}` : 'Sincronizar cuando haya conexión';
  }

  function timelineItems(order) {
    const items = [
      { done: true, title: 'Orden creada', detail: `${order.type} · ${order.jurisdiction === 'AR-C' ? 'CABA' : 'Buenos Aires'} (ficticia)` },
      { done: order.status !== 'planned', title: 'Asignada', detail: order.provider }
    ];
    for (const item of evidenceFor(order.id)) items.push({ done: true, title: `Captura · ${labelByCategory[item.category]}`, detail: `${item.capturedAt} · cámara del dispositivo · ${item.syncState === 'uploaded' ? 'subida, pendiente de verificación del servidor' : 'en cola local'}` });
    for (const decision of decisionsFor(order.id)) items.push({ done: true, title: `Decisión: ${labelByDecision[decision.decision]}`, detail: `${decision.at} · ${decision.reviewer} · ${decision.reason}` });
    if (!['approved'].includes(order.status)) items.push({ current: true, title: order.status === 'ready_for_review' ? 'Esperando revisión humana' : 'Esperando evidencia de campo', detail: 'Paso siguiente' });
    return items;
  }

  function renderDossier() {
    const order = orderById(state.selectedOrderId) || activeOrder();
    $('#dossier .hero h2').textContent = `${order.id} · ${order.point}`;
    const status = $('#dossier-status');
    status.className = `status ${order.status}`;
    status.textContent = labelByStatus[order.status];
    $('#timeline').innerHTML = timelineItems(order).map((item) => `<div class="t-item ${item.done ? 'done' : ''} ${item.current ? 'current' : ''}"><span class="t-dot">${item.done ? '<svg><use href="#i-check"/></svg>' : '<svg><use href="#i-clock"/></svg>'}</span><div><strong>${item.title}</strong><small>${item.detail}</small></div></div>`).join('');
    const items = evidenceFor(order.id);
    $('#evidence-list').innerHTML = items.map((item) => `<figure class="ev"><div class="shot">${scene(order.id, item.category)}</div><div class="meta"><strong>${labelByCategory[item.category]}</strong><code>sha256:${item.hash}</code><div class="row"><span class="tag">observed</span><span class="tag">device_camera</span><span class="tag">${item.syncState}</span></div></div></figure>`).join('') || '<p class="empty">La cuadrilla todavía no subió evidencia.</p>';
  }

  function reviewTarget() {
    const ready = state.orders.filter((order) => order.status === 'ready_for_review').sort((a, b) => criticalityRank[a.criticality] - criticalityRank[b.criticality]);
    return ready.find((order) => order.id === state.activeOrderId) || ready[0] || activeOrder();
  }

  function renderReview() {
    const order = reviewTarget();
    $('.review-summary h3').textContent = order.id;
    const facts = $$('.review-summary dd');
    facts[0].textContent = `${order.point.replace('Punto demo ', '').replace('Tramo demo ', '').replace('Microbasural demo ', '')} · demo`;
    facts[1].textContent = `${order.jurisdiction === 'AR-C' ? 'CABA' : 'Buenos Aires'} · ficticia`;
    facts[2].textContent = order.provider;
    facts[3].textContent = order.sla;
    const status = $('#review-status');
    status.className = `status ${order.status === 'assigned' || order.status === 'in_progress' ? 'pending' : order.status}`;
    status.textContent = order.status === 'assigned' || order.status === 'in_progress' ? 'Pendiente de campo' : labelByStatus[order.status];
    $('#review-strip').innerHTML = categories.map((category) => {
      const item = evidenceOf(order.id, category);
      return item ? `<figure>${scene(order.id, category, { label: false })}<figcaption>${shortByCategory[category]}</figcaption></figure>` : `<figure><div class="missing">Falta</div><figcaption>${shortByCategory[category]}</figcaption></figure>`;
    }).join('');
    const items = evidenceFor(order.id);
    const uploaded = items.filter((item) => item.syncState === 'uploaded').length;
    $('#review-evidence-summary').innerHTML = [
      ['Etapas capturadas', `${categories.filter((category) => evidenceOf(order.id, category)).length} de 3`],
      ['Subidas al servidor', `${uploaded} de ${items.length}`],
      ['Procedencia', 'Cámara del dispositivo'],
      ['Integridad', 'Pendiente de verificación del servidor']
    ].map(([key, value]) => `<div class="line"><span>${key}</span><b>${value}</b></div>`).join('');
    const log = state.decisions.slice().reverse();
    $('#decision-log').innerHTML = log.map((entry) => `<div class="log-entry"><header><span class="status ${entry.decision}">${labelByDecision[entry.decision]}</span><small>${entry.orderId} · ${entry.at}</small></header>${entry.reason}<br><small>${entry.reviewer} · professionally_assessed</small></div>`).join('') || '<p>Sin decisiones registradas.</p>';
  }

  function renderAll() {
    renderConnectivity();
    renderOrders();
    renderMobile();
    renderDossier();
    renderReview();
  }

  // ---------- navigation ----------
  let currentView = 'operation';
  function showView(id) {
    currentView = id;
    $$('.view').forEach((view) => view.classList.toggle('active', view.id === id));
    $$('.nav-item').forEach((item) => item.classList.toggle('active', item.dataset.view === id));
    $$('.tab[data-view]').forEach((item) => item.classList.toggle('active', item.dataset.view === id));
    $('#view-title').textContent = titles[id];
    const field = fieldViews.includes(id);
    document.body.dataset.mode = field ? 'field' : 'panel';
    $('#mode-switch span').textContent = field ? 'Panel' : 'App de campo';
    $('#mode-switch use').setAttribute('href', field ? '#i-map' : '#i-phone');
    if (field) renderMobile();
    if (id === 'dossier') renderDossier();
    if (id === 'review') renderReview();
    if (id === 'operation') renderOrders();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ---------- actions ----------
  function selectOrder(id) {
    state.selectedOrderId = id;
    persist();
    renderOrders();
  }

  function startOrder(id) {
    const order = orderById(id);
    state.activeOrderId = id;
    state.selectedOrderId = id;
    if (order.status === 'assigned') {
      order.status = 'in_progress';
      toast('Orden iniciada. Se guarda en el teléfono aunque no haya señal.');
    }
    persist();
    showView(order.status === 'ready_for_review' ? 'mobile-sync' : 'mobile-execute');
  }

  let cameraCategory = null;
  function openCamera(category) {
    cameraCategory = category;
    $('#camera-label').textContent = labelByCategory[category];
    $('#camera-view').innerHTML = scene(activeOrder().id, category, { label: false });
    $('#camera').hidden = false;
  }

  function closeCamera() { $('#camera').hidden = true; cameraCategory = null; }

  async function capture() {
    const category = cameraCategory;
    if (!category) return;
    const flash = $('#flash');
    flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
    const order = activeOrder();
    const hash = await sha256Hex(`${scene(order.id, category, { label: false })}|${order.id}|${category}|${Date.now()}`);
    // Append-only: a repeated capture adds a new record; earlier ones stay in the ledger.
    state.evidence.push({
      id: `${order.id}-${category}-${state.evidence.length + 1}`,
      orderId: order.id,
      category,
      hash,
      capturedAt: nowLabel(),
      provenance: 'device_camera',
      assertionClass: 'observed',
      syncState: 'queued'
    });
    if (order.status === 'assigned' || order.status === 'supplement_requested' || order.status === 'observed') order.status = 'in_progress';
    persist();
    setTimeout(() => {
      closeCamera();
      renderAll();
      toast(`${labelByCategory[category]}: foto guardada y huella calculada.`);
    }, 260);
  }

  function synchronize() {
    const order = activeOrder();
    const pending = evidenceFor(order.id).filter((item) => item.syncState === 'queued');
    const message = $('#sync-message');
    if (!pending.length) return;
    if (!state.online) {
      message.className = 'sync-message warn';
      message.textContent = 'Sin conexión: la evidencia queda en la cola del teléfono y la podés subir cuando vuelva la señal.';
      toast('Sin señal. Nada se pierde: queda en cola.');
      return;
    }
    $('#sync-button').disabled = true;
    pending.forEach((item, index) => {
      setTimeout(() => { item.syncState = 'sending'; renderSync(); }, index * 650);
      setTimeout(() => {
        item.syncState = 'uploaded';
        if (index === pending.length - 1) finishSync(order);
        renderSync();
      }, index * 650 + 550);
    });
    message.className = 'sync-message';
    message.textContent = 'Subiendo con reintento automático…';
  }

  function finishSync(order) {
    const complete = categories.every((category) => evidenceOf(order.id, category)?.syncState === 'uploaded');
    if (complete) order.status = 'ready_for_review';
    persist();
    const message = $('#sync-message');
    message.className = 'sync-message ok';
    message.textContent = complete
      ? 'Subida completa. Queda pendiente la verificación de huellas en el servidor; la orden pasa a revisión humana.'
      : 'Archivos subidos. Faltan etapas para enviar la orden a revisión.';
    renderAll();
    toast(complete ? 'Orden enviada a la bandeja de revisión.' : 'Archivos subidos.');
  }

  function recordDecision(decision) {
    const reasonField = $('#decision-reason');
    const reason = reasonField.value.trim();
    const error = $('#reason-error');
    const order = reviewTarget();
    if (!reason) {
      error.textContent = 'Ingresá un motivo antes de registrar la decisión.';
      error.hidden = false;
      reasonField.focus();
      return;
    }
    if (order.status !== 'ready_for_review') {
      error.textContent = 'Esta orden todavía no tiene evidencia completa y subida para revisar.';
      error.hidden = false;
      return;
    }
    error.hidden = true;
    state.decisions.push({ orderId: order.id, decision, reason, at: nowLabel(), reviewer: 'Revisora demo', assertionClass: 'professionally_assessed' });
    order.status = decision;
    reasonField.value = '';
    persist();
    renderAll();
    toast(`Decisión registrada: ${labelByDecision[decision]}. La evidencia no se modificó.`);
  }

  function createExampleOrder() {
    if (state.createdExample) { toast('La orden de ejemplo ya está creada.'); selectOrder('OA-ACU-2026-043'); return; }
    state.orders.push({ id: 'OA-ACU-2026-043', point: 'Punto demo Costanera Baja', jurisdiction: 'AR-B', criticality: 'high', status: 'assigned', sla: 'Hoy · 19:00', slaGroup: 'today', provider: 'Cuadrilla Desarrollo 01', x: 44, y: 30, type: 'Microbasural nuevo' });
    state.createdExample = true;
    state.selectedOrderId = 'OA-ACU-2026-043';
    persist();
    renderAll();
    toast('Orden de ejemplo creada y asignada a la Cuadrilla Desarrollo 01.');
  }

  // ---------- access window ----------
  function formatDate(iso) {
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
  }

  function checkAccess() {
    if (!ACCESS_UNTIL) return true;
    const end = new Date(`${ACCESS_UNTIL}T23:59:59-03:00`);
    if (Number.isNaN(end.getTime())) return true;
    if (Date.now() > end.getTime()) {
      $('#gate-text').textContent = `El acceso a esta demostración venció el ${formatDate(ACCESS_UNTIL)}. Pedí un nuevo enlace a quien te lo compartió.`;
      $('#gate').hidden = false;
      return false;
    }
    const note = $('#access-note');
    note.hidden = false;
    note.textContent = `Acceso de demostración vigente hasta el ${formatDate(ACCESS_UNTIL)}.`;
    return true;
  }

  // ---------- wiring ----------
  document.addEventListener('click', (event) => {
    const target = event.target.closest('button');
    if (!target) return;
    if (target.dataset.openDossier) { state.selectedOrderId = target.dataset.openDossier; persist(); showView('dossier'); return; }
    if (target.dataset.start) { startOrder(target.dataset.start); return; }
    if (target.dataset.order) { selectOrder(target.dataset.order); return; }
    if (target.dataset.category) { openCamera(target.dataset.category); return; }
    if (target.dataset.decision) { recordDecision(target.dataset.decision); return; }
    if (target.dataset.reason) { $('#decision-reason').value = target.dataset.reason; $('#reason-error').hidden = true; return; }
    if (target.dataset.view) { showView(target.dataset.view); }
  });

  $('#connectivity').addEventListener('click', () => {
    state.online = !state.online;
    persist();
    renderAll();
    toast(state.online ? 'Con conexión: ya podés sincronizar.' : 'Sin conexión: todo sigue funcionando en el teléfono.');
  });
  $('#mode-switch').addEventListener('click', () => showView(fieldViews.includes(currentView) ? 'operation' : 'mobile-orders'));
  $('#reset-demo').addEventListener('click', () => { state = freshState(); persist(); renderAll(); showView('operation'); toast('Demo reiniciada con los datos ficticios iniciales.'); });
  $('#create-order').addEventListener('click', createExampleOrder);
  $('#review-capture').addEventListener('click', () => showView('mobile-sync'));
  $('#sync-button').addEventListener('click', synchronize);
  $('#camera-close').addEventListener('click', closeCamera);
  $('#shutter').addEventListener('click', capture);
  for (const id of ['status-filter', 'jurisdiction-filter', 'sla-filter']) $(`#${id}`).addEventListener('change', renderOrders);
  $('#order-search').addEventListener('input', renderOrders);
  $('#welcome-field').addEventListener('click', () => { store.set(WELCOME_KEY, '1'); $('#welcome').hidden = true; showView('mobile-orders'); });
  $('#welcome-panel').addEventListener('click', () => { store.set(WELCOME_KEY, '1'); $('#welcome').hidden = true; showView('operation'); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !$('#camera').hidden) closeCamera(); });


  // ---------- install on this computer ----------
  const INSTALL_SKIP_KEY = 'certproof-ambiental-install-skip';
  let installPrompt = null;
  window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); installPrompt = event; });
  const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const browserKind = () => {
    const ua = navigator.userAgent;
    if (/Firefox\//.test(ua)) return 'firefox';
    if (/Edg\/|Chrome\/|Chromium\//.test(ua)) return 'chromium';
    if (/Safari\//.test(ua)) return 'safari';
    return 'other';
  };
  function installHint(html) { const hint = $('#install-hint'); hint.innerHTML = html; hint.hidden = false; }
  function leaveInstall() { $('#install').hidden = true; if (!store.get(WELCOME_KEY)) $('#welcome').hidden = false; }
  async function installApp() {
    if (installPrompt) {
      installPrompt.prompt();
      const choice = await installPrompt.userChoice.catch(() => ({ outcome: 'dismissed' }));
      installPrompt = null;
      if (choice.outcome === 'accepted') installHint('<b>Listo.</b> El panel quedó instalado. A partir de ahora abrilo desde su ícono.');
      else installHint('No se instaló. Podés volver a tocar el botón cuando quieras.');
      return;
    }
    const kind = browserKind();
    if (kind === 'safari') installHint('En la barra de menú de arriba, tocá <b>Archivo</b> y después <b>Agregar al Dock</b>. Queda el ícono en el Dock.');
    else if (kind === 'chromium') installHint('Si ya lo instalaste, abrilo desde su ícono. Si no, tocá el ícono <b>Instalar</b> que aparece a la derecha de la barra de direcciones.');
    else installHint('Este navegador no permite instalarlo. Abrí este mismo enlace en <b>Google Chrome</b>, <b>Microsoft Edge</b> o <b>Safari</b>.');
  }
  window.addEventListener('appinstalled', () => installHint('<b>Listo.</b> El panel quedó instalado. A partir de ahora abrilo desde su ícono.'));
  $('#install-btn').addEventListener('click', installApp);
  $('#install-skip').addEventListener('click', () => { store.set(INSTALL_SKIP_KEY, '1'); leaveInstall(); });

  function tickClock() { $$('.clock').forEach((element) => { element.textContent = nowLabel(); }); }

  // ---------- boot ----------
  renderAll();
  tickClock();
  setInterval(tickClock, 30000);
  if (checkAccess()) {
    if (!isInstalled() && !isPhone() && !store.get(INSTALL_SKIP_KEY)) $('#install').hidden = false;
    else if (!store.get(WELCOME_KEY)) $('#welcome').hidden = false;
    showView(isPhone() ? 'mobile-orders' : 'operation');
  }

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* optional offline cache */ });
  }
})();
