/* International Safeguards Catalogue - static SPA for GitHub Pages.
 * No build step: loads YAML from /data at runtime (js-yaml), renders by hash route.
 * Data model: see docs/DATA_MODEL.md.
 */
(() => {
  'use strict';

  const FILES = {
    frameworks: 'data/frameworks.yml',
    themes: 'data/themes.yml',
    projectTypes: 'data/project-types.yml',
    studies: 'data/studies.yml',
    esia: 'data/esia.yml',
    esdd: 'data/esdd.yml',
    ehs: 'data/ehs.yml',
    ehsSectors: 'data/ehs-sectors.yml',
    exclusions: 'data/exclusions.yml',
    sectorStd: 'data/sector-standards.yml',
    guide: 'data/guide.yml',
    esddQ: 'data/esdd-questions.yml',
  };

  const D = {};          // loaded data
  const IDX = {};        // lookups
  const UI = { fw: new Set(), theme: '', q: '', status: '', sector: '', pt: '', lvl: 'CL', ptSel: null, studyDom: '', ehsQ: '', ehsTheme: '', ehsTables: false, ehsPt: '', ssPt: '', ssTheme: '', ssQ: '', exc: '', excFull: false, open: new Set(), fold: false };

  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const yaml = async p => { const r = await fetch(p, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${p}: HTTP ${r.status}`); return jsyaml.load(await r.text()); };

  /* ---------- load ---------- */
  async function load() {
    const entries = await Promise.all(Object.entries(FILES).map(async ([k, p]) => [k, await yaml(p)]));
    entries.forEach(([k, v]) => (D[k] = v));
    D.standards = {};
    await Promise.all(D.frameworks.frameworks.map(async f => { D.standards[f.id] = (await yaml(f.standards_file)).standards; }));
    buildIndex();
    D.frameworks.frameworks.forEach(f => UI.fw.add(f.id));
    UI.open.add(D.frameworks.frameworks[0].id);
  }

  function buildIndex() {
    IDX.fw = Object.fromEntries(D.frameworks.frameworks.map(f => [f.id, f]));
    IDX.theme = Object.fromEntries(D.themes.themes.map(t => [t.id, t]));
    IDX.cc = Object.fromEntries(D.themes.cross_cutting.map(t => [t.id, t]));
    IDX.study = Object.fromEntries(D.studies.studies.map(s => [s.id, s]));
    IDX.chapter = Object.fromEntries(D.esia.chapters.map(c => [c.id, c]));
    IDX.pt = Object.fromEntries(D.projectTypes.project_types.map(p => [p.id, p]));
    IDX.std = {}; IDX.reqs = [];
    for (const [fid, stds] of Object.entries(D.standards)) {
      for (const s of stds) {
        IDX.std[s.id] = { ...s, framework: fid };
        for (const c of s.categories || []) for (const r of c.requirements || [])
          IDX.reqs.push({ ...r, framework: fid, standard: s.id, category: c.id, theme: r.theme_override || s.theme, stdTheme: s.theme });
      }
    }
    IDX.req = Object.fromEntries(IDX.reqs.map(r => [r.id, r]));
    IDX.ehsByReq = {}; IDX.ssByReq = {};
    for (const d of D.sectorStd.documents) for (const s of d.sections) for (const id of s.requirements || []) (IDX.ssByReq[id] ||= []).push({ ...s, doc: d });
    // Sector guidelines share the shape of the general one: one unnamed chapter.
    D.ehsDocs = [...D.ehs.documents, ...D.ehsSectors.documents.map(d => ({ ...d, chapters: [{ sections: d.sections }] }))];
    for (const d of D.ehsDocs) for (const c of d.chapters) for (const s of c.sections)
      for (const id of s.requirements || []) (IDX.ehsByReq[id] ||= []).push({ ...s, doc: d });
  }

  /* ---------- helpers ---------- */
  const themeTag = id => { const t = IDX.theme[id]; return t ? `<span class="tag theme" style="--c:${t.color}" title="${esc(t.name)}">${t.id} ${esc(t.short)}</span>` : `<span class="tag">${esc(id)}</span>`; };
  const studyTag = id => { const s = IDX.study[id]; return `<a class="tag" href="#studies/${esc(id)}" title="${esc(s?.name || 'unknown')}">${esc(id)}</a>`; };
  const chapTag = id => { const c = IDX.chapter[id]; return `<span class="tag" title="${esc(c?.title || '')}">${esc(id)}</span>`; };
  // Only exceptions get a badge: "source-checked" and "in force" are the normal state.
  const badge = s => s && s !== 'source-checked' && s !== 'in-force' ? `<span class="badge ${esc(s)}">${esc(s === 'in-force' ? 'In force' : s[0].toUpperCase() + s.slice(1))}</span>` : '';
  // Filters fold away on narrow screens; from 861px they are always open (see style.css).
  const WIDE = window.matchMedia('(min-width:861px)');
  const foldOpen = () => `<details class="fold" ${WIDE.matches || UI.fold ? 'open' : ''}><summary>Filters</summary>`;
  const check = (attr, val, on, label) => `<label class="chk"><input type="checkbox" data-${attr}="${esc(val)}" ${on ? 'checked' : ''}> ${esc(label)}</label>`;
  const chip = (attr, val, on, label) => `<button type="button" class="chip ${on ? 'on' : ''}" aria-pressed="${on}" data-${attr}="${esc(val)}">${esc(label)}</button>`;
  const lvColor = l => D.projectTypes.levels[l]?.color || '#fff';
  const lvStyle = l => `background:${lvColor(l)};color:${['C','L'].includes(l) ? '#fff' : '#222'}`;
  const natLink = (pre = '') => { const l = D.frameworks.links?.national_catalogue; return l?.url ? `${pre}<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>` : ''; };
  // The first cell names its row.
  const rowCells = r => r.map((v, i) => i ? `<td>${esc(v)}</td>` : `<th scope="row">${esc(v)}</th>`).join('');
  // From 1100px the section menu is a column on the left, so nothing sticks to the top.
  const SIDE = { matches: false, addEventListener() {} }; // the section menu is always on top
  const navH = () => SIDE.matches ? 0 : $('#tabs').offsetHeight;
  const fwShort = id => IDX.fw[id]?.short || id;
  const stdCodesFor = (themeId, fid) => (IDX.theme[themeId]?.map?.[fid] || []).map(sid => IDX.std[sid]?.code || sid);

  /* ---------- views ---------- */
  const views = {};

  // Sector / project type filter. Applicability is held per theme, so a requirement takes the level of its theme.
  // A sector without a project type uses the highest level among its project types.
  const LEVELS = ['C', 'L', 'S', 'N'];
  const activePts = () => UI.pt ? [IDX.pt[UI.pt]] : UI.sector ? D.projectTypes.project_types.filter(p => p.sector === UI.sector) : [];
  const levelOf = themeId => { const ls = activePts().map(p => p.applicability[themeId] || 'N'); return ls.length ? LEVELS.find(l => ls.includes(l)) : ''; };
  const levelOk = themeId => { const l = levelOf(themeId); return !l || UI.lvl.includes(l); };
  const lvTag = themeId => { const l = levelOf(themeId); return l ? `<span class="badge" style="${lvStyle(l)}" title="Default applicability for ${esc(UI.pt ? IDX.pt[UI.pt].name : UI.sector)}">${esc(D.projectTypes.levels[l].label)}</span>` : ''; };

  views.catalogue = arg => {
    if (IDX.pt[arg]) { UI.pt = arg; UI.sector = IDX.pt[arg].sector; }
    history.replaceState(null, '', `#catalogue${UI.pt ? '/' + UI.pt : ''}`);
    const sectors = [...new Set(D.projectTypes.project_types.map(p => p.sector))];
    const pts = D.projectTypes.project_types.filter(p => !UI.sector || p.sector === UI.sector);
    const fws = D.frameworks.frameworks;
    const html = [];
    html.push(`<h2>Catalogue</h2><p class="lead">What will the lender ask for? Pick a project type, open a standard, and read each requirement with its paragraph reference, the question to ask and the evidence to request.</p>`);
    html.push(`<div class="grid g2"><aside class="panel filters">
      <label for="fQ">Search</label><input type="search" id="fQ" placeholder="e.g. critical habitat, FPIC, ESCP" value="${esc(UI.q)}">
      ${foldOpen()}
      <label for="fSector">Sector</label><select id="fSector"><option value="">All sectors</option>${sectors.map(s => `<option ${UI.sector === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
      <label for="fPt">Project type</label><select id="fPt"><option value="">All project types</option>${pts.map(p => `<option value="${p.id}" ${UI.pt === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
      ${UI.sector ? `<label for="fLvl">Applicability</label><select id="fLvl">${[['C', 'Core only'], ['CL', 'Core and likely'], ['CLS', 'Core, likely and screen']].map(([v, n]) => `<option value="${v}" ${UI.lvl === v ? 'selected' : ''}>${n}</option>`).join('')}</select>` : ''}
      <div class="flabel" id="fwL">Frameworks</div><div class="checks" id="fwchips" role="group" aria-labelledby="fwL"><label class="chk all"><input type="checkbox" id="fwAll"> All</label>${fws.map(f => check('fw', f.id, UI.fw.has(f.id), `${f.short} ${f.edition}`)).join('')}</div>
      <label for="fTheme">Theme</label><select id="fTheme"><option value="">All themes</option>${D.themes.themes.map(t => `<option value="${t.id}" ${UI.theme === t.id ? 'selected' : ''}>${t.id} ${esc(t.short)}</option>`).join('')}</select>
      <label for="fStatus">Status</label><select id="fStatus"><option value="">Any</option>${['draft', 'source-checked', 'reviewed'].filter(s => IDX.reqs.some(r => r.status === s)).map(s => `<option value="${s}" ${UI.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      </details>
      <div class="kv stats">${statsLine()}</div>
    </aside><section id="catList"></section></div>`);
    $('#view').innerHTML = html.join('');
    // "All" is ticked when every framework is, and shows a dash when only some are.
    const syncAll = () => { const a = $('#fwAll'); a.checked = UI.fw.size === fws.length; a.indeterminate = UI.fw.size > 0 && !a.checked; };
    syncAll();
    $('#fwchips').onclick = e => {
      const id = e.target.dataset.fw;
      if (e.target.id === 'fwAll') {
        fws.forEach(f => (e.target.checked ? UI.fw.add(f.id) : UI.fw.delete(f.id)));
        document.querySelectorAll('#fwchips [data-fw]').forEach(c => (c.checked = e.target.checked));
      } else if (id) UI.fw.has(id) ? UI.fw.delete(id) : UI.fw.add(id);
      else return;
      syncAll(); renderCatList();
    };
    $('#fSector').onchange = e => { UI.sector = e.target.value; UI.pt = ''; views.catalogue(); };
    $('#fPt').onchange = e => { UI.pt = e.target.value; if (UI.pt) UI.sector = IDX.pt[UI.pt].sector; views.catalogue(); };
    if ($('#fLvl')) $('#fLvl').onchange = e => { UI.lvl = e.target.value; renderCatList(); };
    $('#fTheme').onchange = e => { UI.theme = e.target.value; renderCatList(); };
    $('#fStatus').onchange = e => { UI.status = e.target.value; renderCatList(); };
    $('#fQ').oninput = e => { UI.q = e.target.value.toLowerCase(); renderCatList(); };
    renderCatList();
  };

  function statsLine() {
    const n = IDX.reqs.length, chk = IDX.reqs.filter(r => r.status !== 'draft').length;
    const nStd = Object.keys(IDX.std).length;
    return `<span class="stat"><b>${nStd}</b>standards</span><span class="stat"><b>${n}</b>requirements</span>${chk < n ? `<span class="stat"><b>${n - chk}</b>not source-checked</span>` : ''}`;
  }

  function reqMatches(r, anyLevel = false) {
    if (UI.theme && r.theme !== UI.theme) return false;
    if (!anyLevel && !levelOk(r.theme)) return false;
    if (UI.status && r.status !== UI.status) return false;
    if (UI.q) { const hay = [r.id, r.title, r.summary, r.esdd_question, r.ref, ...(r.evidence || [])].join(' ').toLowerCase(); if (!hay.includes(UI.q)) return false; }
    return true;
  }

  function renderCatList() {
    const out = [], fwOn = D.frameworks.frameworks.filter(f => UI.fw.has(f.id));
    const count = f => IDX.reqs.filter(r => r.framework === f.id && reqMatches(r)).length;
    const isOpen = f => !!UI.q || fwOn.length === 1 || UI.open.has(f.id);
    const total = fwOn.reduce((n, f) => n + count(f), 0), hits = fwOn.filter(count).length, allOpen = fwOn.every(isOpen);
    out.push(`<div class="resbar"><span role="status">${total} requirement${total === 1 ? '' : 's'} in ${hits} framework${hits === 1 ? '' : 's'}</span>${UI.q || fwOn.length < 2 ? '' : `<button type="button" class="ghost" id="toggleAll">${allOpen ? 'Collapse all' : 'Expand all'}</button>`}</div>`);
    if (UI.sector) out.push(sectorPanel());
    for (const f of D.frameworks.frameworks) {
      if (!UI.fw.has(f.id)) continue;
      const stds = D.standards[f.id] || [];
      const n = count(f);
      out.push(`<details class="panel fw" data-id="${esc(f.id)}" ${isOpen(f) ? 'open' : ''}><summary><h3>${esc(f.institution)}: ${esc(f.name)}, ${esc(f.edition)}</h3>${badge(f.status)}<span class="count">${n ? `${n} item${n === 1 ? '' : 's'}` : 'No matching items'}</span></summary><p class="kv">${esc(f.status_note || '')} <a href="${esc(f.url)}" target="_blank" rel="noopener">Official source</a></p>`);
      if (f.applies_also) out.push(`<div class="note">${esc(f.applies_also_note)}${UI.fw.has(f.applies_also) ? '' : ` <button type="button" data-also="${esc(f.applies_also)}">Show ${esc(fwShort(f.applies_also))}</button>`}</div>`);
      for (const s of stds) {
        const cats = (s.categories || []).map(c => {
          const reqs = (c.requirements || []).map(r => ({ ...r, theme: r.theme_override || s.theme, stdTheme: s.theme, status: r.status })).filter(r => reqMatches(r));
          // Hide a category when its items are filtered out. Show an empty one only if its standard passes the filters.
          const stdOk = (!UI.theme || s.theme === UI.theme) && levelOk(s.theme);
          if (!reqs.length && (c.requirements?.length || UI.q || UI.status || !stdOk)) return '';
          return `<details class="cat" ${UI.q ? 'open' : ''}><summary>${esc(c.name)}<span class="count">${reqs.length} item(s)</span></summary>
            ${reqs.length ? reqs.map(reqHtml).join('') : '<div class="empty">No requirement items yet — to be populated.</div>'}</details>`;
        }).join('');
        if (!cats.trim()) continue;
        out.push(`<div class="std"><h3>${esc(s.code)}. ${esc(s.title)} ${themeTag(s.theme)} ${lvTag(s.theme)}</h3>
          <p class="obj"><b>Objective:</b> ${esc(s.objective)}<br><b>Applies when:</b> ${esc(s.applies_when || '')}</p>${cats}</div>`);
      }
      out.push('</details>');
    }
    $('#catList').onclick = e => {
      const sum = e.target.closest('.fw > summary');
      if (sum && !UI.q) { const { id } = sum.parentElement.dataset; sum.parentElement.open ? UI.open.delete(id) : UI.open.add(id); }
      if (e.target.id === 'toggleAll') { fwOn.forEach(f => (allOpen ? UI.open.delete(f.id) : UI.open.add(f.id))); renderCatList(); return; } if (e.target.id === 'showScreen') { UI.lvl = 'CLS'; views.catalogue(); } if (e.target.dataset.also) { UI.fw.add(e.target.dataset.also); UI.open.add(e.target.dataset.also); views.catalogue(); } };
    $('#catList').innerHTML = UI.fw.size ? out.join('') : '<p class="empty">Select at least one framework.</p>';
  }

  // Summary for the chosen sector or project type: categorization, item count per framework, and what is still missing.
  function sectorPanel() {
    const p = IDX.pt[UI.pt], pts = activePts(), shown = ['C', 'L', 'S'];
    const screen = UI.lvl.includes('S') ? [] : D.themes.themes.filter(t => levelOf(t.id) === 'S' && (!UI.theme || UI.theme === t.id));
    const rows = D.frameworks.frameworks.filter(f => UI.fw.has(f.id)).map(f => {
      const reqs = IDX.reqs.filter(r => r.framework === f.id && reqMatches(r, true));
      const empty = D.standards[f.id].filter(s => levelOk(s.theme) && (!UI.theme || s.theme === UI.theme)).flatMap(s => s.categories || []).filter(c => !c.requirements?.length).length;
      return `<tr><th scope="row">${esc(fwShort(f.id))} ${esc(f.edition)}${f.applies_also ? ` <span class="kv">${esc(f.applies_also_label || 'plus')} ${esc(fwShort(f.applies_also))}</span>` : ''}</th>${p ? `<td>${esc(p.typical_category[f.id] || '—')}</td>` : ''}${shown.map(l => `<td>${reqs.filter(r => levelOf(r.theme) === l).length}</td>`).join('')}<td>${empty || '—'}</td></tr>`;
    });
    return `<div class="panel" id="sectorPanel"><h3>${esc(p ? p.name : UI.sector)}</h3>
      <p class="kv">${p ? `Sector: ${esc(p.sector)}. <a href="#scoping/${p.id}">Studies, timeline and document list</a>` : `Project types: ${pts.map(x => `<a href="#catalogue/${x.id}">${esc(x.name)}</a>`).join(', ')}`}</p>
      <div class="scroll"><table aria-label="Requirements per framework and level"><thead><tr><th scope="col">Framework</th>${p ? '<th scope="col">Typical category</th>' : ''}${shown.map(l => `<th scope="col">${esc(D.projectTypes.levels[l].label)}${UI.lvl.includes(l) ? '' : ' (hidden)'}</th>`).join('')}<th scope="col">Categories not yet filled</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
      ${screen.length ? `<div class="warn"><b>Still to be screened, hidden below:</b> ${screen.map(t => esc(t.short)).join(', ')}. These can apply depending on the site. <button type="button" id="showScreen">Show them</button></div>` : ''}
      <p class="kv">${p ? '' : 'Each level is the highest among the project types in this sector. '}Levels are catalogue defaults per theme, not lender determinations; site context can raise or lower them.</p></div>`;
  }

  function reqHtml(r) {
    // Paragraph reference first, as in a standards document. "PS1 para. 6 - Policy" splits into reference and section.
    const ref = String(r.ref || ''), cut = ref.lastIndexOf(' - ');
    return `<div class="req"><div class="ref"><b>${esc(cut < 0 ? ref : ref.slice(0, cut))}</b><span>${esc(r.id)}</span></div><div class="body">
      <div class="t">${esc(r.title)} ${badge(r.status)} ${r.theme && r.theme !== r.stdTheme ? `${themeTag(r.theme)} ${lvTag(r.theme)}` : ''}</div>
      ${cut < 0 ? '' : `<div class="sec">${esc(ref.slice(cut + 3))}</div>`}
      <p class="text">${esc(r.summary)}</p><dl>
      ${r.esdd_question ? `<dt>ESDD question</dt><dd>${esc(r.esdd_question)}</dd>` : ''}
      ${r.evidence?.length ? `<dt>Evidence</dt><dd>${r.evidence.map(esc).join('; ')}</dd>` : ''}
      ${r.studies?.length ? `<dt>Studies</dt><dd>${r.studies.map(studyTag).join('')}</dd>` : ''}
      ${r.esia_sections?.length ? `<dt>ESIA</dt><dd>${r.esia_sections.map(chapTag).join('')}</dd>` : ''}
      ${r.cross_cutting?.length ? `<dt>Cross-cutting</dt><dd>${r.cross_cutting.map(c => `<span class="tag" title="${esc(IDX.cc[c]?.note)}">${c} ${esc(IDX.cc[c]?.name)}</span>`).join('')}</dd>` : ''}
      ${ehsLinks(r.id)}${ssLinks(r.id)}
      </dl></div></div>`;
  }

  /* ---------- WBG EHS Guidelines: technical reference layer, not a framework ---------- */
  const ehsNo = id => id.replace(/^EHS-[A-Z]+-/, '');
  const ehsLabel = s => s.doc.project_types ? `${s.doc.name} ${ehsNo(s.id)}` : `General ${ehsNo(s.id)}`;
  const ehsDocsFor = ptId => D.ehsSectors.documents.filter(d => d.project_types.includes(ptId));
  // Project types such as manufacturing, and oil and gas, pick a guideline by product or activity; the listed guidelines do not all apply.
  const ehsChoose = ptId => (D.ehsSectors.choose_by_product || []).includes(ptId);
  const ehsSummary = (ptId, edition) => { const l = ehsDocsFor(ptId).map(d => edition ? `${d.name} (${d.edition})` : d.name); return !l.length ? '' : ehsChoose(ptId) ? ` + the guideline(s) that match the project: ${l.join(', ')}` : l.map(n => ` + ${n}`).join(''); };
  // Sector sections are listed on a requirement only when a sector or project type is selected in the catalogue.
  function ehsLinks(reqId) {
    const act = activePts().map(p => p.id), pts = act.filter(id => !ehsChoose(id)), pick = act.find(ehsChoose);
    const secs = (IDX.ehsByReq[reqId] || []).filter(s => !s.doc.project_types || s.doc.project_types.some(id => pts.includes(id))), gen = (D.ehs.general_requirements || []).includes(reqId);
    if (!secs.length && !gen) return '';
    return `<dt>EHS Guidelines</dt><dd>${gen ? '<a class="tag" href="#ehs">How the levels apply</a>' : ''}${secs.map(s => `<a class="tag" href="#ehs/${esc(s.id)}" title="${esc(s.title)}">${esc(ehsLabel(s))} ${esc(s.title)}</a>`).join('')}${pick && (IDX.ehsByReq[reqId] || []).some(s => s.doc.project_types?.includes(pick)) ? `<a class="tag" href="#ehs/${esc(pick)}">Sector guideline: choose the one that matches</a>` : ''}</dd>`;
  }

  // arg: a section id (#ehs/EHS-GEN-1.7), a guideline id (#ehs/EHS-WIND) or a project type (#ehs/PT-WIND).
  views.ehs = arg => {
    const secs = D.ehsDocs.flatMap(d => d.chapters.flatMap(c => c.sections.map(s => ({ ...s, doc: d }))));
    const focus = secs.find(s => s.id === arg), focusDoc = focus ? focus.doc : D.ehsDocs.find(d => d.id === arg);
    if (focusDoc || IDX.pt[arg]) { UI.ehsQ = ''; UI.ehsTheme = ''; UI.ehsTables = false; }
    if (IDX.pt[arg]) UI.ehsPt = arg;
    else if (focusDoc?.project_types && UI.ehsPt && !focusDoc.project_types.includes(UI.ehsPt)) UI.ehsPt = '';
    const themes = D.themes.themes.filter(t => secs.some(s => s.themes.includes(t.id)));
    const pts = D.projectTypes.project_types, sectors = [...new Set(pts.map(p => p.sector))];
    $('#view').innerHTML = `<h2>EHS Guidelines</h2><p class="lead">World Bank Group limits and good practice, not a lender framework. IFC PS, WB ESF, ADB, AIIB, EP and JICA refer to it; EBRD uses EU standards. Apply the general and sector guidelines.</p>
      <div class="grid g2"><aside class="panel filters">
        <label for="eQ">Search</label><input type="search" id="eQ" placeholder="e.g. NOx, noise, nickel, tailings" value="${esc(UI.ehsQ)}">
        ${foldOpen()}
        <label for="ePt">Project type</label><select id="ePt"><option value="">All guidelines</option>${sectors.map(sec => `<optgroup label="${esc(sec)}">${pts.filter(p => p.sector === sec).map(p => `<option value="${p.id}" ${UI.ehsPt === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</optgroup>`).join('')}</select>
        <label for="eTheme">Theme</label><select id="eTheme"><option value="">All themes</option>${themes.map(t => `<option value="${t.id}" ${UI.ehsTheme === t.id ? 'selected' : ''}>${t.id} ${esc(t.short)}</option>`).join('')}</select>
        <label class="check"><input type="checkbox" id="eTables" ${UI.ehsTables ? 'checked' : ''}> Only sections with tables</label>
        <div id="eLimits"></div></details>
      </aside><section id="ehsList"></section></div>`;
    $('#ePt').onchange = e => { UI.ehsPt = e.target.value; renderEhs(); };
    $('#eQ').oninput = e => { UI.ehsQ = e.target.value.toLowerCase(); renderEhs(); };
    $('#eTheme').onchange = e => { UI.ehsTheme = e.target.value; renderEhs(); };
    $('#eTables').onchange = e => { UI.ehsTables = e.target.checked; renderEhs(); };
    renderEhs(focus?.id, focusDoc?.id);
    // After route() has reset the scroll position.
    if (focusDoc) setTimeout(() => { const el = document.getElementById(arg); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - navH() - 12); });
  };

  function renderEhs(focusId, focusDoc) {
    const docs = D.ehsDocs.filter(d => !UI.ehsPt || !d.project_types || d.project_types.includes(UI.ehsPt));
    const filtering = UI.ehsQ || UI.ehsTheme || UI.ehsTables;
    const page = (d, p) => p ? `<a class="kv" href="${esc(d.url)}#page=${p}" target="_blank" rel="noopener">p. ${p}</a>` : '';
    const match = (s, d) => (!UI.ehsTheme || s.themes.includes(UI.ehsTheme)) && (!UI.ehsTables || s.tables?.length)
      && (!UI.ehsQ || JSON.stringify([d.project_types ? d.name : '', s.id, s.title, s.summary, s.points, s.tables]).toLowerCase().includes(UI.ehsQ));
    const table = (d, t) => `<div class="ehs-t"><h4>${esc(t.title)} ${badge(t.status)} ${page(d, t.page)}</h4>${t.unit ? `<div class="kv">Unit: ${esc(t.unit)}</div>` : ''}
      <div class="scroll"><table aria-label="${esc(t.title)}"><thead><tr>${t.columns.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r => `<tr>${rowCells(r)}</tr>`).join('')}</tbody></table></div>
      ${t.note ? `<p class="kv">${esc(t.note)}${t.url ? ` <a href="${esc(t.url)}" target="_blank" rel="noopener">WHO page</a>` : ''}</p>` : ''}</div>`;
    const section = (d, s) => { const nT = (s.tables || []).filter(t => t.page).length; return `<details class="cat" id="${esc(s.id)}" ${UI.ehsQ || UI.ehsTables || focusId === s.id ? 'open' : ''}><summary>${esc(ehsNo(s.id))} ${esc(s.title)}<span class="count">${nT ? `${nT} table${nT > 1 ? 's' : ''}` : ''}</span></summary>
      <div class="req"><div class="t">${badge(s.status)} ${s.themes.map(themeTag).join('')} ${page(d, s.page)}</div><p>${esc(s.summary)}</p>
        ${(s.tables || []).map(t => table(d, t)).join('')}
        ${s.points.length ? `<ul class="tight">${s.points.map(p => `<li>${esc(p.t)} ${page(d, p.p)}</li>`).join('')}</ul>` : ''}
        <dl>${s.studies?.length ? `<dt>Studies</dt><dd>${s.studies.map(studyTag).join('')}</dd>` : ''}
        ${D.frameworks.frameworks.map(f => { const rs = s.requirements.map(id => IDX.req[id]).filter(r => r?.framework === f.id); return rs.length ? `<dt>${esc(f.short)}</dt><dd>${rs.map(r => `<div>${esc(r.title)} <span class="kv">${esc(r.id)}, ${esc(r.ref)}</span></div>`).join('')}</dd>` : ''; }).join('')}</dl></div></details>`; };
    const body = d => d.chapters.map(c => { const l = c.sections.filter(s => match(s, d)); return l.length ? `${c.name ? `<h3>${esc(c.name)}</h3>` : ''}${l.map(s => section(d, s)).join('')}` : ''; }).join('');
    const use = d => `<details class="how"><summary>Before you use a number</summary><ul class="tight">${d.use.map(u => `<li>${esc(u)}</li>`).join('')}</ul></details>`;
    // A guideline is open when it is the target, when a filter is on, or when it belongs to the selected project type.
    const panel = (d, open) => { const b = body(d); if (!b && filtering) return ''; const nT = d.chapters.flatMap(c => c.sections).flatMap(s => s.tables || []).filter(t => t.page).length;
      return `<details class="panel ehs-doc" id="${esc(d.id)}" ${open || filtering || focusDoc === d.id ? 'open' : ''}><summary><b>${esc(d.name)}</b> (${esc(d.edition)}) ${badge(d.status)}<span class="count">${nT ? `${nT} table${nT > 1 ? 's' : ''}` : 'No table'}</span></summary>
        ${d.scope ? `<p>${esc(d.scope)}</p>` : ''}
        <p class="kv"><a href="${esc(d.url)}" target="_blank" rel="noopener">Official PDF</a>${d.project_types ? ` · Used for: ${d.project_types.map(id => `<a href="#ehs/${esc(id)}">${esc(IDX.pt[id].name)}</a>`).join(', ')}` : ` · <a href="${esc(d.page_url)}" target="_blank" rel="noopener">EHS Guidelines page</a>`}</p>
        ${use(d)}${d.status_note ? `<p class="kv">${esc(d.status_note)} <a href="${esc(d.status_url)}" target="_blank" rel="noopener">Update page</a></p>` : ''}
        ${b}${d.omitted ? `<p class="kv">${esc(d.omitted)}</p>` : ''}</details>`; };
    const general = docs.filter(d => !d.project_types), sector = docs.filter(d => d.project_types);
    const note = D.ehsSectors.project_type_notes[UI.ehsPt];
    const others = D.ehsSectors.other_guidelines.map(g => ({ ...g, items: g.items.filter(i => !UI.ehsQ || i.name.toLowerCase().includes(UI.ehsQ)) })).filter(g => g.items.length);
    const secHtml = [...new Set(sector.map(d => d.group))].map(g => { const l = sector.filter(d => d.group === g).map(d => panel(d, !!UI.ehsPt && !ehsChoose(UI.ehsPt))).join(''); return l ? `${UI.ehsPt && !ehsChoose(UI.ehsPt) ? '' : `<h4>${esc(g)}</h4>`}${l}` : ''; }).join('');
    const genHtml = general.map(d => panel(d, false)).join('');
    const showOthers = others.length && !UI.ehsTheme && !UI.ehsTables && (!UI.ehsPt || ehsChoose(UI.ehsPt) || UI.ehsPt === 'PT-FI' || UI.ehsQ);
    $('#ehsList').innerHTML = `${note ? `<div class="note">${esc(note)}</div>` : ''}
      ${genHtml ? `<h3>General, for every project</h3>${genHtml}` : ''}
      ${secHtml ? `<h3>Industry sector guidelines${UI.ehsPt ? `: ${esc(IDX.pt[UI.ehsPt].name)}` : ''}</h3>${secHtml}` : ''}
      ${!genHtml && !secHtml && !showOthers ? '<div class="panel"><p class="empty">No section matches these filters.</p></div>' : ''}
      ${showOthers ? `<div class="panel" id="ehsOthers"><h3>Other official sector guidelines</h3><p class="kv">Linked only. Their limits are not in this catalogue.</p>
        <div class="grid g3">${others.map(g => `<div><b>${esc(g.group)}</b><ul class="tight">${g.items.map(i => `<li><a href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.name)}</a> <span class="kv">${esc(i.edition)}</span></li>`).join('')}</ul></div>`).join('')}</div></div>` : ''}`;
    const lim = docs.map(d => [d, d.chapters.flatMap(c => c.sections).flatMap(s => (s.tables || []).filter(t => t.page).map(t => [s, t]))]).filter(([, l]) => l.length);
    $('#eLimits').innerHTML = `<h3>Tables (limits and benchmarks)</h3>${lim.map(([d, l]) => `<details ${(UI.ehsPt && !ehsChoose(UI.ehsPt)) || !d.project_types ? 'open' : ''}><summary>${esc(d.name)}</summary><ul class="tight">${l.map(([s, t]) => `<li><a href="#ehs/${esc(s.id)}">${esc(t.title)}</a></li>`).join('')}</ul></details>`).join('')}`;
  }

  /* ---------- sector standards ---------- */
  // Voluntary or industry standards for one sector. Not lender frameworks, so they stay out of the crosswalk and the framework filters.
  const ssFor = ptId => D.sectorStd.documents.filter(d => d.project_types.includes(ptId));
  const ssLinks = reqId => { const act = activePts().map(p => p.id), l = (IDX.ssByReq[reqId] || []).filter(s => !act.length || s.doc.project_types.some(id => act.includes(id))); return l.length ? `<dt>Sector standards</dt><dd>${l.map(s => `<a class="tag" href="#sector/${esc(s.id)}">${esc(s.doc.short)} ${esc(s.code)} ${esc(s.title)}</a>`).join('')}</dd>` : ''; };
  const ssPanel = ptId => ssFor(ptId).map(d => `<p><a href="#sector/${esc(d.id)}">${esc(d.name)} (${esc(d.edition)})</a></p><p class="kv">${esc(d.applies_when)}</p>`).join('');

  // arg: a standard id (#sector/GISTM), a section id (#sector/GISTM-P5) or a project type (#sector/PT-NICKEL).
  views.sector = arg => {
    const docs = D.sectorStd.documents, focus = docs.flatMap(d => [d, ...d.sections]).find(x => x.id === arg), pts = D.projectTypes.project_types.filter(p => ssFor(p.id).length);
    if (focus) { UI.ssPt = UI.ssTheme = UI.ssQ = ''; } else if (IDX.pt[arg]) UI.ssPt = ssFor(arg).length ? arg : '';
    const themes = D.themes.themes.filter(t => docs.some(d => d.sections.some(s => s.themes.includes(t.id))));
    $('#view').innerHTML = `<h2>Sector standards</h2><p class="lead">Standards for one sector or facility type, not lender frameworks. They bind a project when a loan agreement, company commitment or national law refers to them.</p>
      <div class="grid g2"><aside class="panel filters">
        <label for="ssQ">Search</label><input type="search" id="ssQ" placeholder="e.g. dam break, disclosure" value="${esc(UI.ssQ)}">
        ${foldOpen()}
        <label for="ssPt">Project type</label><select id="ssPt"><option value="">All</option>${pts.map(p => `<option value="${esc(p.id)}" ${UI.ssPt === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
        <label for="ssTheme">Theme</label><select id="ssTheme"><option value="">All themes</option>${themes.map(t => `<option value="${t.id}" ${UI.ssTheme === t.id ? 'selected' : ''}>${t.id} ${esc(t.short)}</option>`).join('')}</select></details>
      </aside><section id="ssList"></section></div>`;
    $('#ssPt').onchange = e => { UI.ssPt = e.target.value; renderSector(); };
    $('#ssQ').oninput = e => { UI.ssQ = e.target.value.toLowerCase(); renderSector(); };
    $('#ssTheme').onchange = e => { UI.ssTheme = e.target.value; renderSector(); };
    renderSector(focus?.id);
    if (focus) setTimeout(() => { const el = document.getElementById(arg); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - navH() - 12); });
  };

  function renderSector(focusId) {
    const has = o => JSON.stringify(o).toLowerCase().includes(UI.ssQ), pg = (d, p) => `<a class="kv" href="${esc(d.url)}#page=${p}" target="_blank" rel="noopener">p. ${p}</a>`;
    const item = (d, r) => `<div class="req" id="${esc(r.id)}"><div class="t"><b>${esc(r.id)}</b> ${esc(r.title)} ${badge(r.status)} ${pg(d, r.page)}</div><p>${esc(r.summary)}</p><dl><dt>Evidence</dt><dd>${r.evidence.map(esc).join('; ')}</dd><dt>ESDD question</dt><dd>${esc(r.esdd_question)}</dd></dl></div>`;
    const table = (d, t) => `<div class="ehs-t"><h4>${esc(t.title)} ${badge(t.status)} ${pg(t.url ? t : d, t.page)}</h4><div class="scroll"><table aria-label="${esc(t.title)}"><thead><tr>${t.columns.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r => `<tr>${rowCells(r)}</tr>`).join('')}</tbody></table></div>${t.note ? `<p class="kv">${esc(t.note)}</p>` : ''}</div>`;
    const section = (d, s) => {
      const whole = !UI.ssQ || has([s.title, s.summary, s.tables]), rs = s.items.filter(r => whole || has(r));
      if ((UI.ssTheme && !s.themes.includes(UI.ssTheme)) || (!whole && !rs.length)) return '';
      return `<details class="cat" id="${esc(s.id)}" ${UI.ssQ || focusId === s.id ? 'open' : ''}><summary>${esc(s.code)}. ${esc(s.title)}<span class="count">${rs.length} item(s)</span></summary>
        <div class="req"><div class="t">${s.themes.map(themeTag).join('')}</div><p>${esc(s.summary)}</p>${(s.tables || []).map(t => table(d, t)).join('')}
        <dl>${s.studies?.length ? `<dt>Studies</dt><dd>${s.studies.map(studyTag).join('')}</dd>` : ''}${s.esia_sections?.length ? `<dt>ESIA</dt><dd>${s.esia_sections.map(chapTag).join('')}</dd>` : ''}
        ${D.frameworks.frameworks.map(f => { const l = (s.requirements || []).map(id => IDX.req[id]).filter(r => r?.framework === f.id); return l.length ? `<dt>${esc(f.short)}</dt><dd>${l.map(r => `<div>${esc(r.title)} <span class="kv">${esc(r.id)}, ${esc(r.ref)}</span></div>`).join('')}</dd>` : ''; }).join('')}</dl></div>
        ${rs.map(r => item(d, r)).join('')}</details>`;
    };
    $('#ssList').innerHTML = D.sectorStd.documents.filter(d => !UI.ssPt || d.project_types.includes(UI.ssPt)).map(d => {
      const groups = [...new Set(d.sections.map(s => s.group))].map(g => { const b = d.sections.filter(s => s.group === g).map(s => section(d, s)).join(''); return b ? `<h4>${esc(g)}</h4>${b}` : ''; }).join('');
      return groups ? `<div class="panel" id="${esc(d.id)}"><h3>${esc(d.name)} (${esc(d.edition)}) ${badge(d.status)}</h3><p>${esc(d.scope)}</p>
        <p class="kv">${esc(d.publisher)} · <a href="${esc(d.url)}" target="_blank" rel="noopener">Official PDF</a> · Used for: ${d.project_types.map(id => `<a href="#sector/${esc(id)}">${esc(IDX.pt[id].name)}</a>`).join(', ')}</p>
        <p><b>Applies when:</b> ${esc(d.applies_when)}</p><details class="how"><summary>Before you rely on it</summary><ul class="tight">${d.use.map(u => `<li>${esc(u)}</li>`).join('')}</ul></details><p class="kv">${esc(d.status_note)}</p>${groups}</div>` : '';
    }).join('') || '<div class="panel"><p class="empty">Nothing matches these filters.</p></div>';
  }

  /* ---------- exclusions ---------- */
  const excTopics = pt => D.exclusions.topics.filter(t => !pt || t.project_types === 'all' || t.project_types.includes(pt));
  const excSource = id => D.exclusions.sources.find(s => s.id === id);
  const excRef = r => { const s = excSource(r.src); return s ? ` <a class="kv" href="${esc(s.url)}${r.p ? `#page=${r.p}` : ''}" target="_blank" rel="noopener" title="${esc(s.name)}">${r.p ? `p. ${r.p}` : 'source'}</a>` : ''; };
  // Each status has its own shape, so that colour is never the only signal.
  const EXC_ICON = {
    excluded: '<circle cx="8" cy="8" r="6.2"/><path d="M3.7 12.3 12.3 3.7"/>',
    restricted: '<path d="M8 1.8 15 14.2H1Z"/><path d="M8 6.2v3.6M8 11.6v.8"/>',
    intermediaries: '<path d="M1.5 6 8 2l6.5 4ZM3.5 6v6M8 6v6M12.5 6v6M1.5 14h13"/>',
    'policy-loans': '<path d="M3 1.5h7l3 3v10H3ZM5.5 7h5M5.5 10h5"/>',
    'not-listed': '<circle cx="8" cy="8" r="6.2" stroke-dasharray="2.5 2"/><path d="M5.5 8h5"/>',
  };
  const excStatus = s => `<span class="xs x-${esc(s)}"><svg aria-hidden="true" viewBox="0 0 16 16">${EXC_ICON[s] || ''}</svg>${esc(D.exclusions.statuses[s])}</span>`;
  const excBadge = r => excStatus(r.s);
  const excFws = ids => ids.filter(f => !D.exclusions.no_list?.[f]);
  const excNoList = ids => ids.map(f => D.exclusions.no_list?.[f]).filter(Boolean);
  const excGroups = topics => [...new Set(topics.map(t => t.group))].map(g => [g, topics.filter(t => t.group === g)]);
  // Side by side: the lenders picked in the toggles, one column each; rows are activities.
  const XCMP_DEFAULT = ['ifc-ps-2012', 'adb-esf-2024', 'aiib-esf-2024', 'ebrd-esp-2024'];
  const excKey = (t, f) => [...new Set(t.rules[f].map(r => r.s))].sort().join('|');
  const excSrc = r => { const s = excSource(r.src); return s ? `<p class="kv">Source: <a href="${esc(s.url)}${r.p ? `#page=${r.p}` : ''}" target="_blank" rel="noopener">${esc(s.name)}${r.p ? `, p. ${r.p}` : ''}</a></p>` : ''; };
  const excCompare = (topics, ids) => {
    const rows = topics.filter(t => !UI.xDiff || new Set(ids.map(f => excKey(t, f))).size > 1);
    const body = excGroups(rows).map(([g, l]) => `<tr><th scope="colgroup" colspan="${ids.length + 1}">${esc(g)}</th></tr>${l.map(t => `<tr><th scope="row">${esc(t.name)}</th>${ids.map(f => `<td>${t.rules[f].map(r => `<div class="xcell">${excStatus(r.s)}<p>${esc(r.t)}</p>${excSrc(r)}</div>`).join('')}</td>`).join('')}</tr>`).join('')}`).join('');
    return `<div class="scroll tall xcmp" tabindex="0" role="region" aria-label="Exclusions side by side"><table class="cmp" aria-label="Exclusions side by side"><thead><tr><th scope="col">Activity</th>${ids.map(f => `<th scope="col">${esc(IDX.fw[f].short)}<br><span class="kv">${esc(IDX.fw[f].edition)}</span></th>`).join('')}</tr></thead><tbody>${body || `<tr><td colspan="${ids.length + 1}">No activity differs between these lenders.</td></tr>`}</tbody></table></div>`;
  };
  const excTable = (topics, fwIds) => `<div class="scroll tall" tabindex="0" role="region" aria-label="Exclusion rules by activity and lender"><table class="exc pin" style="--cols:${fwIds.length + 1}" aria-label="Exclusion rules by activity and lender"><thead><tr><th scope="col">Activity</th>${fwIds.map(f => `<th scope="col">${esc(fwShort(f))}</th>`).join('')}</tr></thead><tbody>${[...new Set(topics.map(t => t.group))].map(g => `<tr><th scope="colgroup" colspan="${fwIds.length + 1}">${esc(g)}</th></tr>${topics.filter(t => t.group === g).map(t => `<tr id="${esc(t.id)}"><th scope="row">${esc(t.name)}</th>${fwIds.map(f => `<td>${t.rules[f].map(r => `<div class="exc-r">${excBadge(r)} ${esc(r.t)}${excRef(r)}</div>`).join('')}</td>`).join('')}</tr>`).join('')}`).join('')}</tbody></table></div>`;

  views.exclusions = arg => {
    const X = D.exclusions, pt = IDX.pt[arg] ? arg : '', all = D.frameworks.frameworks.map(f => f.id), fws = excFws(all), topics = excTopics(pt);
    $('#view').innerHTML = `<h2>Exclusions</h2><p class="lead">What each lender does not finance. Check this first: an excluded activity stops the project before any standard applies.</p>
      <div class="panel filters"><label for="xPt">Project type</label><select id="xPt" style="max-width:420px"><option value="">All activities</option>${D.projectTypes.project_types.map(p => `<option value="${esc(p.id)}" ${p.id === pt ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
        ${pt ? `<p class="kv">${topics.length} of ${X.topics.length} activities to check first for this project type. The selection was made for this catalogue; the full list always applies.</p>` : ''}</div>
      <p><b>"Not listed" does not mean that the lender will finance it.</b></p>
      <details class="how"><summary>How to read these lists (${[...X.caveats, ...excNoList(all)].length} notes)</summary><ul class="tight">${[...X.caveats, ...excNoList(all)].map(c => `<li>${esc(c)}</li>`).join('')}</ul></details>
      <div class="panel" id="xBox"></div>
      <div class="panel"><h3>Official sources</h3><p class="kv">Last checked: ${esc(X.last_checked)}. Text is paraphrased; the official text decides.</p><div class="scroll"><table aria-label="Official sources"><thead><tr><th scope="col">Source</th><th scope="col">Used for</th><th scope="col">Date</th><th scope="col">Applies to</th></tr></thead><tbody>${X.sources.map(s => `<tr><th scope="row"><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a><br><span class="kv">${s.kind === 'list' ? 'Exclusion list' : 'Policy or legal text'}</span></th><td>${s.frameworks.map(f => esc(fwShort(f))).join(', ')}</td><td>${esc(s.dated)}</td><td>${esc(s.applies)}</td></tr>`).join('')}</tbody></table></div></div>`;
    // Screen: side by side. Print and "Show full text": every lender in one table.
    if (!UI.xCmp) UI.xCmp = XCMP_DEFAULT;
    const draw = () => {
      const ids = fws.filter(f => UI.xCmp.includes(f));
      $('#xBox').innerHTML = `<div class="resbar"><span>${UI.excFull ? 'Every rule in full.' : 'Pick lenders to compare. Each status has a label and an icon, not only a colour.'}</span><button type="button" class="ghost" id="xFull">${UI.excFull ? 'Show side by side' : 'Show full text'}</button></div>
      ${UI.excFull ? '' : `<div class="xbar"><div role="group" aria-label="Lenders to compare" class="xtog">${fws.map(f => check('f', f, UI.xCmp.includes(f), `${IDX.fw[f].short} ${IDX.fw[f].edition}`)).join('')}</div><label class="chk"><input type="checkbox" id="xDiff"${UI.xDiff ? ' checked' : ''}> Only rows where lenders differ</label></div>${excCompare(topics, ids)}`}
      <div class="${UI.excFull ? '' : 'x-print'}">${excTable(topics, fws)}</div>`;
    };
    $('#xBox').onclick = e => {
      if (e.target.id === 'xFull') { UI.excFull = !UI.excFull; draw(); $('#xFull').focus(); return; }
      const b = e.target.closest('[data-f]'); if (!b) return;
      const f = b.dataset.f;
      if (UI.xCmp.includes(f)) { if (UI.xCmp.length > 1) UI.xCmp = UI.xCmp.filter(x => x !== f); } else UI.xCmp = [...UI.xCmp, f];
      draw(); $(`[data-f="${f}"]`)?.focus({ preventScroll: true });
    };
    $('#xBox').onchange = e => { if (e.target.id === 'xDiff') { UI.xDiff = e.target.checked; draw(); $('#xDiff').focus(); } };
    draw();
    $('#xPt').onchange = e => { location.hash = `exclusions${e.target.value ? `/${e.target.value}` : ''}`; };
  };

  views.crosswalk = () => {
    const fws = D.frameworks.frameworks;
    const rows = D.themes.themes.map(t => `<tr><th scope="row">${themeTag(t.id)}<br><span class="kv">${esc(t.name)}</span></th>${fws.map(f => {
      const ids = t.map?.[f.id] || []; const part = t.partial?.[f.id];
      return `<td>${ids.map(id => `<b>${esc(IDX.std[id]?.code || id)}</b> <span class="kv">${esc(IDX.std[id]?.title || '')}</span>`).join('<br>') || '<span class="kv">—</span>'}${part ? '<br><span class="badge draft">Partial</span>' : ''}</td>`;
    }).join('')}<td class="kv">${esc(t.note || '')}</td></tr>`).join('');
    $('#view').innerHTML = `<h2>Crosswalk</h2><p class="lead">See which standard of each framework covers each harmonized theme. Themes also link applicability, studies and ESIA chapters.</p>
      <div class="panel scroll tall" tabindex="0" role="region" aria-label="Scrollable table"><table class="cross pin" aria-label="Themes and the matching standard of each framework"><thead><tr><th scope="col">Theme</th>${fws.map(f => `<th scope="col">${esc(f.short)} ${esc(f.edition)} ${badge(f.status)}</th>`).join('')}<th scope="col">Notes</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="panel"><h3>Categorization systems</h3><div class="scroll"><table aria-label="Categorization systems"><thead><tr><th scope="col">Framework</th><th scope="col">Basis</th><th scope="col">Levels</th></tr></thead><tbody>${fws.map(f => `<tr><th scope="row">${esc(f.short)} ${esc(f.edition)}</th><td>${esc(f.categorization.basis)}</td><td>${f.categorization.levels.map(l => `<b>${esc(l.code)}</b>${l.meaning ? ' — ' + esc(l.meaning) : ''}`).join('<br>')}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="panel"><h3>Cross-cutting lenses</h3><ul class="tight">${D.themes.cross_cutting.map(c => `<li><b>${c.id} ${esc(c.name)}</b> — <span class="kv">${esc(c.note)}</span></li>`).join('')}</ul></div>
      ${(D.frameworks.planned || []).length ? `<div class="panel"><h3>Planned frameworks</h3><ul class="tight">${D.frameworks.planned.map(p => `<li><b>${esc(p.institution)}</b> <span class="tag">${esc(p.id)}</span> — <span class="kv">${esc(p.note)}</span></li>`).join('')}</ul></div>` : ''}`;
  };

  views.esdd = () => {
    const th = D.themes.themes, pts = D.projectTypes.project_types, lv = D.projectTypes.levels;
    const head = `<tr><th scope="col">Project type</th>${th.map(t => `<th scope="col" title="${esc(t.name)}">${t.id}<br><span class="kv">${esc(t.short)}</span></th>`).join('')}</tr>`;
    const body = pts.map(p => `<tr data-pt="${p.id}" class="${UI.ptSel === p.id ? 'sel' : ''}"><th scope="row"><button type="button" class="link" aria-pressed="${UI.ptSel === p.id}">${esc(p.name)}</button><br><span class="kv">${esc(p.sector)}</span></th>${th.map(t => { const l = p.applicability[t.id] || 'N'; return `<td class="lv" style="${lvStyle(l)}" title="${esc(lv[l]?.label)}">${l}</td>`; }).join('')}</tr>`).join('');
    const e = D.esdd;
    $('#view').innerHTML = `<h2>ESDD applicability by project type</h2>
      <p class="lead">Default applicability by theme and project type. Click a row for key risks, red flags, core and optional ESDD questions, typical categorization and the standards per framework.</p>
      <div class="warn">These are <b>priors for scoping</b>, not determinations. Site context (habitat, land history, presence of Indigenous Peoples, security context) overrides the default level. Record the override and the reason in the ESDD report.</div>
      ${levelLegend()}
      <div class="panel scroll tall" tabindex="0" role="region" aria-label="Scrollable table"><table class="matrix pin" aria-label="Applicability of each theme by project type"><thead>${head}</thead><tbody id="ptBody">${body}</tbody></table></div>
      <div id="ptDetail"></div>
      <h3>ESDD method</h3>
      <div class="grid g3">
        <div class="panel"><h4>Stages</h4><table aria-label="ESDD stages"><tr><th scope="col">Stage</th><th scope="col">Weeks</th><th scope="col">Outputs</th></tr>${e.stages.map(s => `<tr><th scope="row">${esc(s.id)} ${esc(s.name)}</th><td>${esc(s.weeks)}</td><td>${s.outputs.map(esc).join('; ')}</td></tr>`).join('')}</table></div>
        <div class="panel"><h4>Compliance rating</h4>${e.rating_scale.map(r => `<div><span class="badge" style="background:${r.color};color:${['PC', 'NA'].includes(r.code) ? '#222' : '#fff'}">${esc(r.code)}</span> ${esc(r.label)}</div>`).join('')}
          <h4>ESAP fields</h4><ul class="tight">${e.esap_fields.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>
        <div class="panel"><h4>Report outline</h4><ol class="tight">${e.report_outline.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>
      </div>`;
    $('#ptBody').onclick = ev => { const tr = ev.target.closest('tr[data-pt]'); if (!tr) return; UI.ptSel = tr.dataset.pt; views.esdd(); $('#ptDetail').scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); };
    if (UI.ptSel) renderPtDetail(UI.ptSel);
  };

  // Core and optional ESDD questions (IFC PS) for one project type. Rules: header of data/esdd-questions.yml.
  function esddQuestions(p) {
    const lv = r => p.applicability[r.theme] || 'N';
    const rows = D.esddQ.questions.filter(q => (!q.only || q.only.includes(p.id)) && !(q.not_for || []).includes(p.id)).map(q => {
      const r = IDX.req[q.req], l = lv(r);
      return { q, r, l, core: l === 'S' ? !!q.screen : l !== 'N' && (!q.when || (q.core_for || []).includes(p.id)) };
    }).filter(x => x.l !== 'N' || x.q.screen);
    const item = ({ q, r, l, core }) => {
      const cut = r.ref.lastIndexOf(' - ');
      const when = core ? '' : q.when ? `Ask if ${q.when}.` : l === 'S' ? 'Ask if screening shows that this topic applies.' : '';
      return `<div class="req"><div class="ref"><b>${esc(cut < 0 ? r.ref : r.ref.slice(0, cut))}</b><span>${esc(r.id)}</span></div><div class="body">
        <div class="t">${esc(r.title)}</div>${when ? `<div class="when">${esc(when)}</div>` : ''}<dl>
        <dt>ESDD question</dt><dd>${esc(r.esdd_question)}</dd>
        ${q.checks ? `<dt>Also check</dt><dd><ul>${q.checks.map(c => `<li>${esc(c)}</li>`).join('')}</ul></dd>` : ''}
        <dt>Evidence</dt><dd>${[...r.evidence, ...(q.evidence || [])].map(esc).join('; ')}</dd>
        ${q.if_missing ? `<dt>If missing</dt><dd>${esc(q.if_missing)}</dd>` : ''}
        ${q.specialist ? '<dt>Specialist</dt><dd>Use a qualified consultant for this topic.</dd>' : ''}</dl></div></div>`;
    };
    const stds = [...new Set(rows.map(x => x.r.standard))].map(sid => {
      const s = IDX.std[sid], l = p.applicability[s.theme] || 'N', all = rows.filter(x => x.r.standard === sid), core = all.filter(x => x.core), opt = all.filter(x => !x.core);
      const note = l === 'N' ? 'Not typical for this project type. Ask the screening question once and record why the topic does not apply.' : l === 'S' ? 'Screen this topic first. Ask the rest only if it applies.' : '';
      return `<details class="cat"><summary>${esc(s.code)}. ${esc(s.title)} <span class="count">${core.length} core, ${opt.length} optional${l === 'S' ? ', screen first' : l === 'N' ? ', not typical' : ''}</span></summary>
        ${note ? `<p class="kv">${note}</p>` : ''}${core.length ? `<h5>Core questions</h5>${core.map(item).join('')}` : ''}
        ${!opt.length ? '' : core.length ? `<details class="opt"><summary>Optional questions (${opt.length})</summary>${opt.map(item).join('')}</details>` : opt.map(item).join('')}</details>`;
    }).join('');
    const n = rows.filter(x => x.core).length, src = D.esddQ.source;
    return `<section class="esddq" aria-labelledby="esddqH"><h4 id="esddqH">ESDD questions and evidence, IFC Performance Standards <span class="kv">${n} core, ${rows.length - n} optional</span></h4>
      <p>Ask the core questions by default for this project type. Ask an optional question when its condition is met. This split is a judgement of this catalogue, not an IFC rule.</p>
      ${D.esddQ.notes[p.id] ? `<p>${esc(D.esddQ.notes[p.id])}</p>` : ''}${stds}
      <p class="kv">Source of the extra checks: ${esc(src.name)}. ${esc(src.note)}</p></section>`;
  }

  function renderPtDetail(id) {
    const p = D.projectTypes.project_types.find(x => x.id === id); if (!p) return;
    const fws = D.frameworks.frameworks;
    const trig = D.themes.themes.filter(t => ['C', 'L', 'S'].includes(p.applicability[t.id]));
    $('#ptDetail').innerHTML = `<div class="panel"><h3>${esc(p.name)}</h3>
      <div class="grid g3">
        <div><b>Key risks</b><ul class="tight">${p.key_risks.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
        <div><b>Red flags</b><ul class="tight">${p.red_flags.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
        <div><b>Typical categorization</b> <span class="kv">(indicative)</span><ul class="tight">${Object.entries(p.typical_category).map(([f, c]) => `<li>${esc(fwShort(f))}: <b>${esc(c)}</b></li>`).join('')}</ul>
        <b>Studies</b><div>Core: ${p.studies.core.map(studyTag).join('') || '—'}</div><div>Conditional: ${p.studies.conditional.map(studyTag).join('') || '—'}</div></div>
      </div>
      ${esddQuestions(p)}
      <h4>Applicable standards by framework</h4>
      <div class="scroll"><table aria-label="Applicable standards by framework"><thead><tr><th scope="col">Theme</th><th scope="col">Level</th>${fws.map(f => `<th scope="col">${esc(f.short)}</th>`).join('')}</tr></thead><tbody>
      ${trig.map(t => `<tr><th scope="row">${themeTag(t.id)}</th><td class="lv" style="${lvStyle(p.applicability[t.id])};text-align:center;font-weight:700">${p.applicability[t.id]}</td>${fws.map(f => `<td>${stdCodesFor(t.id, f.id).join(', ')}</td>`).join('')}</tr>`).join('')}
      </tbody></table></div>
      <h4>WBG EHS Guidelines</h4><p><a href="#ehs/${esc(p.id)}">General${esc(ehsSummary(p.id))}</a></p>${D.ehsSectors.project_type_notes[p.id] ? `<p class="kv">${esc(D.ehsSectors.project_type_notes[p.id])}</p>` : ''}
      ${ssFor(p.id).length ? `<h4>Sector standards</h4>${ssPanel(p.id)}` : ''}
      <p style="margin-top:10px"><a href="#scoping/${esc(p.id)}">Build a proposal scope for this project type</a></p></div>`;
  }

  views.esia = () => {
    const E = D.esia;
    $('#view').innerHTML = `<h2>ESIA structure mapped to standards and studies</h2>
      <p class="lead">Lender-grade ESIA outline: themes and studies for each chapter. National EIA requirements and gaps are in a separate catalogue.${natLink(' See: ')}</p>
      <div class="panel scroll"><table class="wide" aria-label="ESIA chapters"><thead><tr><th scope="col">#</th><th scope="col">Chapter</th><th scope="col">Content</th><th scope="col">Themes</th><th scope="col">Fed by studies</th></tr></thead><tbody>
      ${E.chapters.map(c => { const st = D.studies.studies.filter(s => (s.esia_sections || []).includes(c.id)); return `<tr><td>${esc(c.no)}</td><th scope="row">${esc(c.title)}<br><span class="kv">${esc(c.id)}</span></th><td>${esc(c.content)}</td><td>${c.themes.map(themeTag).join('')}</td><td>${st.map(s => studyTag(s.id)).join('')}</td></tr>`; }).join('')}
      </tbody></table></div>
      <div class="grid g3">
        <div class="panel"><h3>ESMP sub-plans</h3><table aria-label="ESMP sub-plans and themes">${E.management_plans.map(m => `<tr><th scope="row">${esc(m.name)}</th><td>${m.themes.map(themeTag).join('')}</td></tr>`).join('')}</table></div>
        <div class="panel"><h3>Disclosure timing</h3><table aria-label="Disclosure rule of each framework">${E.disclosure.map(d => `<tr><th scope="row">${esc(fwShort(d.framework))} ${badge(d.status)}</th><td>${esc(d.rule)}</td></tr>`).join('')}</table></div>
      </div>`;
  };

  views.studies = (focusId) => {
    if (focusId) UI.studyDom = ''; // a linked study must not be hidden by an earlier filter
    const doms = D.studies.domains;
    const list = D.studies.studies.filter(s => !UI.studyDom || s.domain === UI.studyDom);
    $('#view').innerHTML = `<h2>Technical studies</h2>
      <p class="lead">Triggers, scope, indicative duration and seasonality of each study. <span class="season">Seasonal</span> studies usually set the ESIA critical path; more staff cannot shorten them.</p>
      <div class="chips" id="domChips" style="margin-bottom:12px">${chip('d', '', !UI.studyDom, 'All')}${doms.map(d => chip('d', d.id, UI.studyDom === d.id, d.name)).join('')}</div>
      <div class="grid g3">${list.map(s => {
        const usedBy = D.projectTypes.project_types.filter(p => p.studies.core.includes(s.id) || p.studies.conditional.includes(s.id)).map(p => p.name);
        return `<div class="panel card" id="st-${s.id}" style="${focusId === s.id ? 'outline:3px solid var(--ink);outline-offset:8px' : ''}"><div class="dom">${esc(s.domain)}, ${esc(s.id)}</div><h3>${esc(s.name)}</h3>
        <div>${s.themes.map(themeTag).join('')}</div>
        <p><b>When:</b> ${esc(s.when)}</p><p><b>Scope:</b> ${esc(s.scope)}</p>
        <p class="kv">Duration: ${s.duration_weeks[0]}–${s.duration_weeks[1]} weeks ${s.season_constraint ? `· <span class="season">seasonal</span>` : ''}${s.season_note ? ` — ${esc(s.season_note)}` : ''}</p>
        <p class="kv">Team: ${s.team.map(esc).join(', ')}</p>
        ${s.depends_on ? `<p class="kv">Depends on: ${s.depends_on.map(studyTag).join('')}</p>` : ''}
        <p class="kv">ESIA: ${(s.esia_sections || []).map(chapTag).join('')}</p>
        ${usedBy.length ? `<details class="kv"><summary>Typical for ${usedBy.length} project type${usedBy.length === 1 ? '' : 's'}</summary>${usedBy.map(esc).join(', ')}</details>` : ''}</div>`;
      }).join('')}</div>`;
    $('#domChips').onclick = e => { if (e.target.dataset.d === undefined) return; UI.studyDom = e.target.dataset.d; views.studies(); };
    if (focusId) $(`#st-${CSS.escape(focusId)}`)?.scrollIntoView({ block: 'center' });
  };

  /* ---------- scoping / proposal ---------- */
  const ASSIGNMENTS = [
    { id: 'esdd', name: 'ESDD (lender due diligence)', studyMode: 'review' },
    { id: 'esia', name: 'Full ESIA (lender standards)', studyMode: 'conduct' },
    { id: 'supp', name: 'Supplementary ESIA (upgrade national EIA to lender standards)', studyMode: 'conduct-gap' },
    { id: 'gap', name: 'Gap analysis only (national EIA vs lender standards)', studyMode: 'review' },
    { id: 'audit', name: 'ESDD with E&S audit and corrective action plan (existing assets)', studyMode: 'review' },
    { id: 'focused', name: 'Focused assessment or IEE (limited impacts)', studyMode: 'focused' },
    { id: 'monitor', name: 'Independent E&S monitoring for lenders (ESAP, after financial close)', studyMode: 'monitor' },
  ];

  // Which assignment fits: [situation, assignment id (none = not offered by the builder), label, basis].
  const WHICH = [
    ['A lender is deciding whether to finance. Runs alongside the client work below.', 'esdd', 'ESDD', 'EP4 Principle 7: independent review for Category A and, as appropriate, B'],
    ['New project or major expansion with potentially significant impacts (Category A), not yet assessed', 'esia', 'Full ESIA', 'IFC PS1 para. 7; AIIB ESP sec. 20; EBRD Policy para. 7.4–7.8'],
    ['A national EIA is approved, permits are issued or works have started before the lender joins', 'gap', 'Gap analysis first', 'ADB ESS1 para. 39; AIIB ESP sec. 28; EBRD ESR1 para. 5'],
    ['The gap analysis shows missing studies, consultation or disclosure', 'supp', 'Supplementary ESIA', 'ADB ESS1 para. 39; WB ESS1 para. 17'],
    ['Existing assets, no major new expansion', 'audit', 'ESDD with E&S audit and corrective action plan', 'ADB ESS1 para. 20; ADB SPS SR1 para. 10; IFC PS1 para. 7'],
    ['Limited, site-specific impacts (Category B). Category C needs screening or a short review only.', 'focused', 'Focused assessment or IEE, scope agreed with the lender', 'IFC PS1 para. 7; ADB SPS paras. 49–52; JICA sec. 1.3'],
    ['The loan is signed and the client is carrying out the ESAP', 'monitor', 'Independent E&S monitoring for the lenders', 'EP4 Principle 9; IFC PS1 para. 22; AIIB ESP sec. 83.5; EBRD Policy para. 7.23'],
  ];
  // What each piece of work involves: [name, question, commissioned by, main work, output, not enough when]. Consulting practice, not lender definitions.
  const WORK = [
    ['ESDD', 'Can the lender finance this, and on what conditions?', 'Lender, or an independent consultant acceptable to it', 'Document review, site visit, interviews; test against the lender standards; set the categorization view', 'ESDD report, risk rating, environmental and social action plan for the loan documents', 'The assessment the project needs does not exist yet: ESDD reviews it, it does not replace it'],
    ['Gap analysis', 'What is missing from the existing assessment, design or system?', 'Client or lender', 'Compare the national EIA, permits, plans and consultation records with each applicable standard', 'Gap table with the action, owner and timing to close each gap; a scope for further studies', 'Gaps need new surveys or consultation: the table only names them'],
    ['Supplementary ESIA', 'How are those gaps closed to the lender standard?', 'Client', 'Further baseline studies, impact assessment, consultation and disclosure for the missing parts; reuse what is adequate', 'Supplementary ESIA with an updated management plan and any resettlement or Indigenous Peoples plan', 'The existing assessment is too weak or the design has changed so much that little can be reused'],
    ['Full ESIA', 'What impacts will the project have, and how are they avoided, reduced or compensated?', 'Client', 'Scoping, baseline (with seasons where needed), alternatives, impact and cumulative assessment, consultation, disclosure', 'ESIA report, management plan and thematic plans', 'The assets already operate and nothing major is added: an audit fits better'],
    ['E&S audit', 'Is the existing operation compliant, and what damage or liability is already there?', 'Client, often at the lender\'s request', 'Site inspection, records of monitoring and incidents, permits, interviews, sampling where contamination is suspected', 'Findings and a costed, dated corrective action plan', 'New or expanded components have significant impacts: they need their own assessment'],
    ['Independent monitoring', 'Does the client do what the ESAP and the loan agreement require?', 'Lenders, usually paid by the borrower', 'Site visits, client reports, evidence for each ESAP item, incident and grievance records, interviews with contractors and communities', 'Monitoring report with the status of each ESAP item, non-compliances and dated actions', 'The project changes or an impact was never assessed: the client needs a further assessment'],
  ];
  const STEPS = [
    ['Screen', 'check the lender exclusion lists and set a provisional category (A, B or C).'],
    ['Check what exists', 'a national EIA, permits, works on site, or operating assets.'],
    ['Choose the work', 'nothing yet: full or focused assessment. An assessment exists: gap analysis, then a supplementary ESIA if needed. Assets operate: E&S audit.'],
    ['Disclose and consult', 'allow for the lender disclosure period before its Board or signing (see the ESIA tab).'],
    ['Lender decision', 'ESDD confirms the category and turns open gaps into dated actions in the loan documents.'],
    ['Monitor', 'the client reports against the action plan and management plans. For Category A, and Category B where appropriate, EP4 banks also require independent monitoring.'],
  ];
  const workHtml = () => `<details class="how"><summary>Typical order and what each piece of work involves</summary><h3>Typical order</h3>
      <ol class="tight">${STEPS.map(([a, b]) => `<li><b>${esc(a)}:</b> ${esc(b)}</li>`).join('')}</ol>
      <h3>What each piece of work involves</h3>
      <div class="grid g3 work">${WORK.map(([n, q, who, work, out, not]) => `<section><h4>${esc(n)}</h4><p><b>${esc(q)}</b></p><dl><dt>Commissioned by</dt><dd>${esc(who)}</dd><dt>Main work</dt><dd>${esc(work)}</dd><dt>Output</dt><dd>${esc(out)}</dd><dt>Not enough when</dt><dd>${esc(not)}</dd></dl></section>`).join('')}</div></details>`;

  const levelLegend = () => `<div class="legend">${Object.entries(D.projectTypes.levels).map(([k, v]) => `<span><i style="background:${v.color}"></i>${k} — ${esc(v.label)}</span>`).join('')}</div>`;

  const whichHtml = () => `<details class="panel which"><summary><b>Which assignment does the client need?</b></summary>
      <div class="scroll"><table aria-label="Which assignment fits which situation"><thead><tr><th scope="col">Situation</th><th scope="col">Assignment</th><th scope="col">Basis</th></tr></thead><tbody>${WHICH.map(([w, id, label, basis]) => `<tr><th scope="row">${esc(w)}</th><td>${id ? `<button type="button" class="link" data-as="${id}">${esc(label)}</button>` : esc(label)}</td><td class="kv">${esc(basis)}</td></tr>`).join('')}</tbody></table></div>
      <p class="kv">A working guide, not a lender rule: the lender sets the category and the type of assessment. "Gap analysis" and "Supplementary ESIA" are consulting names for the check and the further assessment the lenders describe. Lenders also call the check of a completed assessment an audit (ADB ESS1 para. 39). Select an assignment to load it below.</p>
      ${workHtml()}</details>`;

  views.scoping = (presetPt) => {
    const pts = D.projectTypes.project_types, fws = D.frameworks.frameworks;
    $('#view').innerHTML = `<h2>Use Case</h2>
      <p class="lead">Choose lenders, project type and assignment to get standards, studies, plans, document requests and an indicative timeline. Export the scope as markdown.</p>
      ${whichHtml()}
      <div class="grid g2"><aside class="panel filters">
        <div class="flabel" id="sFwL">Lender framework(s)</div><div class="checks" id="sFw" role="group" aria-labelledby="sFwL">${fws.map(f => check('fw', f.id, ['ifc-ps-2012', 'adb-esf-2024'].includes(f.id), `${f.short} ${f.edition}`)).join('')}</div>
        <label for="sPt">Project type</label><select id="sPt">${pts.map(p => `<option value="${p.id}" ${presetPt === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
        <label for="sAs">Assignment</label><select id="sAs">${ASSIGNMENTS.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select>
        <label for="sS">Include "Screen" (S) themes</label><select id="sS"><option value="flag">Yes, flagged for confirmation</option><option value="no">No</option></select>
        <label for="sName">Project name (optional)</label><input type="text" id="sName" placeholder="e.g. 100 MWp Solar PV, NTB">
        <label for="sBg">Project background (optional)</label><textarea id="sBg" rows="5" aria-describedby="sBgHint" placeholder="Owner, location, capacity, status of permits and works, lender timetable">${esc(UI.bg || '')}</textarea>
        <p class="kv" id="sBgHint">Stays in your browser and is cleared when you reload the page.</p>
      </aside><section id="sOut"></section></div>`;
    $('#sBg').addEventListener('input', e => { UI.bg = e.target.value; renderScope(); });
    ['sPt', 'sAs', 'sS', 'sName'].forEach(i => $('#' + i).addEventListener('input', renderScope));
    $('#sFw').onclick = e => { if (e.target.dataset.fw) renderScope(); };
    $('.which').onclick = e => { const id = e.target.dataset.as; if (!id) return; $('#sAs').value = id; renderScope(); $('#sAs').focus(); };
    // The button is redrawn with the summary card, so the click is handled on the container.
    $('#sOut').onclick = e => { const b = e.target.closest('#sCopy'); if (b) navigator.clipboard?.writeText(window.__scopeMd || '').then(() => { b.textContent = 'Copied'; setTimeout(() => (b.textContent = 'Copy markdown'), 1500); }); };
    renderScope();
  };

  const SCOPE_NOTE = 'Compiled from the lender standards in this catalogue. Applicability levels, study lists and durations are indicative defaults of the catalogue, not lender requirements.';
  const NO_STUDIES = 'None by default. If monitoring finds a project change or an impact that was never assessed, the client commissions the study.';
  const ANALYSIS_WEEKS = [6, 10]; // impact assessment, ESMP and reporting after the last core study; excludes disclosure

  // Longest chain of core studies, honouring depends_on. i = 0 for min durations, 1 for max.
  function longestChain(coreS, i) {
    const core = new Map(coreS.map(s => [s.id, s])), memo = {};
    const walk = (s, seen) => {
      if (memo[s.id]) return memo[s.id];
      const prev = (s.depends_on || []).filter(d => core.has(d) && !seen.has(d)).map(d => walk(core.get(d), new Set([...seen, d])));
      const best = prev.reduce((m, c) => (c.weeks > m.weeks ? c : m), { weeks: 0, path: [] });
      return (memo[s.id] = { weeks: best.weeks + s.duration_weeks[i], path: [...best.path, s] });
    };
    return coreS.map(s => walk(s, new Set([s.id]))).reduce((m, c) => (c.weeks > m.weeks ? c : m), { weeks: 0, path: [] });
  }

  // Disclosure weeks [min, max] per lender, from the days per category in esia.yml.
  function disclosureFor(fid, p) {
    const { days, timeline_note: note } = D.esia.disclosure.find(d => d.framework === fid) || {};
    if (!days) return { fid, weeks: null };
    const proxy = !p.typical_category[fid];
    const cats = String(p.typical_category[fid] || p.typical_category['ifc-ps-2012'] || '').match(/\b[ABC]\b|\bFI\b|High|Substantial|Moderate|Low/g);
    if (!cats) return { fid, weeks: null };
    if (!cats.some(c => days[c])) return { fid, weeks: null }; // category without a fixed period
    const w = cats.flatMap(c => days[c] || 0).map(n => Math.ceil(n / 7));
    return { fid, weeks: [Math.min(...w), Math.max(...w)], proxy, note };
  }

  const range = ([a, b]) => (a === b ? `${a}` : `${a}–${b}`);

  function buildTimeline(as, p, fwIds, coreS) {
    if (as.studyMode === 'review') return { min: 5, max: 9, steps: [], notes: ['Desk review + 1 site visit + reporting; excludes client document delays and lender comment rounds beyond one.'] };
    if (as.studyMode === 'focused') return { min: null, max: null, steps: [], notes: ['No duration is given: it depends on the scope agreed with the lender. See the disclosure rules in the ESIA tab.'] };
    if (as.studyMode === 'monitor') return { min: null, max: null, steps: [], notes: ['No duration is given: the loan agreement sets the visits and reports. Under EP4 the client reports at least once a year, and independent monitoring lasts as long as the loan (Principles 8 and 9).'] };
    const red = as.studyMode === 'conduct-gap' ? 0.7 : 1; // reuse of national EIA baseline where adequate
    const lo = longestChain(coreS, 0), hi = longestChain(coreS, 1);
    const studies = [Math.round(lo.weeks * red), Math.round(hi.weeks * red)];
    const disc = fwIds.map(f => disclosureFor(f, p)), known = disc.filter(d => d.weeks), unknown = disc.filter(d => !d.weeks);
    const dw = [0, 1].map(i => Math.max(0, ...known.map(d => d.weeks[i]))); // lenders disclose in parallel
    const steps = [
      `Studies: ${range(studies)} weeks${hi.path.length ? ` (longest chain: ${hi.path.map(s => s.name).join(' → ')})` : ''}`,
      `Impact assessment, ESMP and reporting: ${range(ANALYSIS_WEEKS)} weeks`,
      ...(known.length ? [`Disclosure before lender Board or signing: ${range(dw)} weeks (${known.map(d => `${fwShort(d.fid)} ${range(d.weeks)}`).join('; ')})`] : []),
    ];
    const notes = [];
    if (unknown.length) notes.push(`Disclosure period NOT included for ${unknown.map(d => fwShort(d.fid)).join(', ')}: no fixed number of days recorded for this category. See the disclosure rules in the ESIA tab and confirm with the lender.`);
    if (known.some(d => d.proxy)) notes.push(`No typical category recorded for ${known.filter(d => d.proxy).map(d => fwShort(d.fid)).join(', ')}; the IFC category is used as a proxy.`);
    known.filter(d => d.note).forEach(d => notes.push(`${fwShort(d.fid)}: ${d.note}`));
    if (known.length) notes.push('Disclosure periods come from the lender documents cited in the ESIA tab; confirm that the policy is still current.');
    if (as.studyMode === 'conduct-gap') notes.push('Assumes the national EIA baseline is reused where adequate; seasonal gaps still need new surveys.');
    notes.push('The minimum assumes survey seasons are open at mobilization. Conditional studies are not included and can extend the total.');
    return { min: studies[0] + ANALYSIS_WEEKS[0] + dw[0], max: studies[1] + ANALYSIS_WEEKS[1] + dw[1], steps, notes, crit: coreS.filter(s => s.season_constraint).map(s => s.name) };
  }

  function renderScope() {
    const fwIds = [...document.querySelectorAll('#sFw input:checked')].map(c => c.dataset.fw);
    const p = D.projectTypes.project_types.find(x => x.id === $('#sPt').value);
    const as = ASSIGNMENTS.find(a => a.id === $('#sAs').value);
    const incS = $('#sS').value === 'flag';
    const name = $('#sName').value.trim() || p.name;
    const bg = $('#sBg').value.trim();
    const themes = D.themes.themes.filter(t => { const l = p.applicability[t.id]; return l === 'C' || l === 'L' || (incS && l === 'S'); });
    const coreS = p.studies.core.map(id => IDX.study[id]).filter(Boolean);
    const condS = p.studies.conditional.map(id => IDX.study[id]).filter(Boolean);
    const plans = D.esia.management_plans.filter(m => m.themes.some(t => ['C', 'L'].includes(p.applicability[t])));
    // Request what fits the assignment and the project type: a planned project has no operating records yet.
    const planned = ['esia', 'focused'].includes(as.id), reviewing = as.studyMode === 'review', monitoring = as.id === 'monitor';
    const withScreen = !reviewing || incS; // A review must not miss a risk only because its theme is rated "Screen" by default.
    const extra = monitoring ? D.esdd.monitoring_inputs : reviewing ? D.esdd.review_inputs : D.esdd.design_inputs;
    // References of the selected lenders. EP4 applies the IFC PS; a lender without references falls back to the World Bank text.
    const basis = Object.fromEntries(Object.entries(D.esdd.esia_basis).filter(([, b]) => !b.only || b.only.includes(as.id))), picked = Object.keys(basis).filter(f => fwIds.includes(f) || (f === 'ifc-ps-2012' && fwIds.includes('ep4-2020')));
    const refFw = picked.length ? picked : ['wb-esf-2018'], noRef = fwIds.filter(f => !basis[f] && f !== 'ep4-2020').map(fwShort);
    // A financial intermediary builds nothing itself, so its monitoring has no phases.
    const phased = monitoring && p.id !== 'PT-FI';
    const refOf = x => refFw.filter(f => x.refs?.[f]).map(f => `${{ 'World Bank': 'WB', 'Equator Principles': 'EP4' }[IDX.fw[f].institution] || IDX.fw[f].institution} ${x.refs[f]}`).join('; ');
    // ESIA work also asks for "Screen" themes: the baseline must cover them before they can be ruled out.
    const wanted = themes.filter(t => withScreen || p.applicability[t.id] !== 'S').flatMap(t => [...(extra[t.id] || []), ...(D.esdd.document_requests[t.id] || []).filter(x => !monitoring || x.records || x.monitor)]
      .map(x => ({ t: t.id, ...(typeof x === 'string' ? { d: x } : x) }))).filter(x => (!x.types || x.types.includes(p.id)) && (!x.for || x.for.includes(as.id)) && (reviewing || !x.review_only) && !(monitoring && !phased && !x.records && x.phase))
      .map(x => ({ ...x, d: !reviewing && x.output ? `${x.d} (if already available)` : x.d, ref: [reviewing && x.first && `FIRST ${x.first}`, refOf(x)].filter(Boolean).join('; ') }));
    const screened = x => p.applicability[x.t] === 'S';
    // A supplementary ESIA builds on what exists, so that comes first.
    const supp = as.id === 'supp', onlyScreened = reviewing || supp, opening = wanted.filter(x => !x.records && !screened(x));
    // An audit covers assets that already operate, so their records come first and carry no condition.
    const docGroups = (monitoring ? [
      ['What was agreed', wanted.filter(x => x.agreed)],
      [phased ? 'Performance since the last report: both phases' : 'Performance since the last report', wanted.filter(x => !x.agreed && !screened(x) && !(phased && x.phase))],
      ['During construction', phased ? wanted.filter(x => x.phase === 'construction' && !screened(x)) : []],
      ['During operation', phased ? wanted.filter(x => x.phase === 'operation' && !screened(x)) : []],
      ['Only if the theme applies to this project ("Screen" themes)', wanted.filter(x => !x.agreed && screened(x)).map(x => (phased && x.phase ? { ...x, d: `${x.d} (${x.phase} only)` } : x))],
    ] : as.id === 'audit' ? [
      ['Operating records', wanted.filter(x => x.records && !screened(x))],
      ['Other documents', wanted.filter(x => !x.records && !screened(x))],
      ['To confirm during scoping ("Screen" themes)', wanted.filter(screened)],
    ] : as.id === 'focused' ? [
      ['First request: confirm the category and the scope', wanted.filter(x => x.scope && !x.records)],
      ['Only for topics in the agreed scope', wanted.filter(x => !x.scope && !x.records)],
    ] : [
      ...(supp ? [['Existing assessment', opening.filter(x => x.existing)], ['For the further studies: keep what the gap analysis calls for', opening.filter(x => !x.existing)]] : [[null, opening]]),
      ['To confirm during scoping ("Screen" themes)', wanted.filter(x => !x.records && screened(x))],
      ['Only if the project is already operating or under construction', planned ? [] : wanted.filter(x => x.records && !(onlyScreened && screened(x)))],
      ['To confirm during scoping, and only if already operating or under construction', onlyScreened ? wanted.filter(x => x.records && screened(x)) : []],
    ]).filter(([, l]) => l.length);
    const docList = l => `<ul class="tight">${l.map(x => `<li><span class="tag">${x.t}</span> ${esc(x.d)}${x.ref ? ` <span class="kv">${esc(x.ref)}</span>` : ''}</li>`).join('')}</ul>`;
    const docNote = link => `Indicative list, not a lender requirement. ${phased ? 'Ask only for the current phase, or for both when part of the project already operates while the rest is being built. The split by phase is catalogue judgement. ' : ''}${reviewing ? `FIRST marks items from ${link(D.esdd.request_guideline)}, a practice guide written for Category A projects (the number is its section). ` : ''}`
      + `${reviewing ? 'Lender references' : 'References'} show the paragraph or section that covers the topic in the ${refFw.map(f => link(basis[f])).join(' and the ').replace(/ and the (?=.* and the )/g, ', ')}. These texts do not list documents to request.`
      + `${noRef.length ? ` ${noRef.join(' and ')} has no references here yet${picked.length ? '' : ', so the World Bank text is shown for comparison'}.` : ''} Items without a reference are catalogue judgement.${reviewing ? ` So are the Core, Likely and Screen levels${withScreen ? '' : '; documents of "Screen" themes are not listed'}.` : ''}`;

    const timeline = buildTimeline(as, p, fwIds, coreS);

    // Shown on screen and written into the export, so that the two cannot differ.
    const warnings = [
      ['supp', 'gap'].includes(as.id) && { national: true, text: 'National requirements are not in this catalogue. Pair this scope with the national regulation gap table.' },
      fwIds.includes('adb-sps-2009') && fwIds.includes('adb-esf-2024') && { text: 'Both ADB SPS and ADB ESF selected. Only one applies: SPS if the concept note was approved before 1 Jan 2026, ESF otherwise. Confirm with ADB.' },
      fwIds.includes('aiib-esf-2024') && fwIds.length > 1 && { text: 'AIIB can apply the policy of a cofinancing multilateral development bank, bilateral development organization (such as JICA) or development finance institution instead of its own ESF. Ask AIIB which policy governs the project. The AIIB disclosure rules apply in both cases.' },
      as.id === 'audit' && { text: 'Audit scope: site inspection, monitoring and incident records, permits, interviews, and sampling where contamination is suspected. Output: findings with a costed, dated corrective action plan.' },
      as.id === 'audit' && { text: 'New or expanded components with significant impacts are not covered by an audit. They need their own assessment.' },
      p.id === 'PT-MFG' && { text: 'This project type assumes an existing site, so the lists leave out land documents. For a new site, or an expansion onto new land, choose Manufacturing / industrial (greenfield).' },
      monitoring && { text: 'Covers the time after financial close. Reviewing the assessment and proposing the action plan before that is an ESDD.' },
      monitoring && { text: 'Independence: under EP4 the consultant is not directly tied to the client and must be acceptable to the bank. Check conflicts before bidding, for example if your firm prepared the ESIA or the management plans.' },
      monitoring && { text: 'Agree in the contract to whom the duty of care is owed, who sees the draft report first and who pays. Common practice is a duty to the lenders and a fee paid by the borrower; this is not a lender rule.' },
      as.id === 'focused' && { text: 'Agree the scope with the lender first. The study and document lists below are the full defaults for this project type, so narrow them to the impacts that apply.' },
      as.id === 'focused' && { text: 'If the first documents show critical habitat, significant resettlement or impacts on Indigenous Peoples, the project may not be Category B and may need a full ESIA. Go back to the lender before continuing.' },
      as.id === 'focused' && fwIds.length && !fwIds.some(f => /\bB\b|Moderate|Low/.test(p.typical_category[f] || '')) && { text: 'The catalogue lists no Category B or Moderate case for this project type under the selected lenders. A focused assessment is unlikely to be accepted: check the category first.' },
    ].filter(Boolean);

    const verb = { review: 'Review / confirm adequacy', focused: 'Agree scope with the lender' }[as.studyMode] || 'Conduct';
    const span = timeline.min ? `${timeline.min}–${timeline.max} weeks` : 'Not estimated';
    const out = [];
    out.push(`<div class="warn"><b>${esc(SCOPE_NOTE)}</b></div>`);
    out.push(`<div class="panel"><div class="scopehead"><h3>${esc(name)}: ${esc(as.name)}</h3><button type="button" id="sCopy">Copy markdown</button></div><p><span class="tag">Sector: ${esc(p.sector)}</span> <span class="tag">Project type: ${esc(p.name)}</span></p>${bg ? `<p class="bg">${esc(bg)}</p>` : ''}<p class="kv">Frameworks: ${fwIds.map(fwShort).join(', ') || '<b>none selected</b>'}<br>Indicative categorization: ${fwIds.map(f => `${fwShort(f)} ${esc(p.typical_category[f] || '—')}`).join('; ')}</p>
      ${warnings.map(w => `<div class="warn">${esc(w.text)}${w.national ? natLink(' ') : ''}</div>`).join('')}</div>`);
    const exc = excTopics(p.id);
    if (fwIds.length) out.push(`<div class="panel" id="sExc"><h4>Exclusions to check first</h4><p class="kv">An excluded activity stops the project before any standard applies. "Not listed" does not mean that the lender will finance it. <a href="#exclusions">Full list and sources</a></p>${excNoList(fwIds).map(x => `<p>${esc(x)}</p>`).join('')}${excFws(fwIds).length ? excTable(exc, excFws(fwIds)) : ''}</div>`);
    out.push(`<div class="panel"><h4>Applicable standards</h4>${levelLegend()}<div class="scroll"><table aria-label="Applicable standards by framework"><thead><tr><th scope="col">Theme</th><th scope="col">Level</th>${fwIds.map(f => `<th scope="col">${esc(fwShort(f))}</th>`).join('')}</tr></thead><tbody>${themes.map(t => `<tr><th scope="row">${themeTag(t.id)}</th><td style="${lvStyle(p.applicability[t.id])};text-align:center;font-weight:700">${p.applicability[t.id]}</td>${fwIds.map(f => `<td>${stdCodesFor(t.id, f).join(', ')}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`);
    out.push(`<div class="grid g3">
      ${monitoring ? `<div class="panel"><h4>Studies</h4><p>${esc(NO_STUDIES)}</p></div>` : `<div class="panel"><h4>Studies: ${esc(verb)}</h4><b>Core</b><ul class="tight">${coreS.map(s => `<li>${esc(s.name)} <span class="kv">(${s.duration_weeks[0]}–${s.duration_weeks[1]} wk${s.season_constraint ? ', <span class="season">seasonal</span>' : ''})</span></li>`).join('')}</ul>
        <b>Conditional (if screening triggers)</b><ul class="tight">${condS.map(s => `<li>${esc(s.name)}</li>`).join('')}</ul></div>`}
      <div class="panel"><h4>Indicative timeline</h4><p><b>${span}</b></p>${timeline.steps.length ? `<ul class="tight">${timeline.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${timeline.crit?.length ? `<p class="kv">Seasonal drivers: ${timeline.crit.map(esc).join('; ')}</p>` : ''}${timeline.notes.map(x => `<p class="kv">${esc(x)}</p>`).join('')}
        <h4>ESMP sub-plans</h4><ul class="tight">${plans.map(m => `<li>${esc(m.name)}</li>`).join('')}</ul></div>
      <div class="panel"><h4>Red flags to test early</h4><ul class="tight">${p.red_flags.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
    </div>`);
    const ehsNote = D.ehsSectors.project_type_notes[p.id];
    out.push(`<div class="panel"><h4>WBG EHS Guidelines</h4><p><a href="#ehs/${esc(p.id)}">General${esc(ehsSummary(p.id, true))}</a></p>${ehsNote ? `<p class="kv">${esc(ehsNote)}</p>` : ''}</div>`);
    if (ssFor(p.id).length) out.push(`<div class="panel" id="sSector"><h4>Sector standards</h4>${ssPanel(p.id)}</div>`);
    out.push(`<div class="panel"><h4>Document request list${withScreen ? '' : ' (C/L themes)'}</h4><p class="kv">${docNote(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a>`)}</p>${docGroups.map(([h, l]) => (h ? `<p><b>${esc(h)}</b></p>` : '') + docList(l)).join('')}</div>`);

    const trk = D.esdd.esap_tracker;
    if (monitoring) out.push(`<div class="panel" id="sEsap"><h4>ESAP tracking table</h4><p class="kv">Blank template of this catalogue, not a lender form. The markdown export adds empty rows.</p><div class="scroll"><table aria-label="ESAP tracking table"><thead><tr>${trk.columns.map(c => `<th scope="col">${esc(c.name)}</th>`).join('')}</tr></thead><tbody><tr>${trk.columns.map(c => `<td class="kv">${esc(c.fill)}</td>`).join('')}</tr></tbody></table></div>
      <p><b>Status key</b></p><ul class="tight">${trk.statuses.map(s => `<li><b>${esc(s.name)}:</b> ${esc(s.means)}</li>`).join('')}</ul><p><b>How to use it</b></p><ul class="tight">${trk.notes.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`);

    // markdown
    const md = [];
    md.push(`# Scope of Work — ${name}`, '', `> **${SCOPE_NOTE}**`, '', `**Assignment:** ${as.name}  `, `**Sector:** ${p.sector}  `, `**Project type:** ${p.name}  `, `**Lender framework(s):** ${fwIds.map(f => `${IDX.fw[f].institution} ${IDX.fw[f].short} ${IDX.fw[f].edition}`).join('; ')}  `, `**Indicative categorization:** ${fwIds.map(f => `${fwShort(f)}: ${p.typical_category[f] || 'n/a'}`).join('; ')}`, '');
    if (bg) md.push('## Project background', '', bg, '');
    if (warnings.length) md.push('## Confirm before use', '', ...warnings.map(w => `- ${w.text}`), '');
    if (fwIds.length) {
      md.push('## Exclusions to check first', '', `_Paraphrased from the lender sources, last checked ${D.exclusions.last_checked}. "Not listed" does not mean that the lender will finance it._`, '');
      excNoList(fwIds).forEach(x => md.push(`- ${x}`));
      if (excFws(fwIds).length) exc.forEach(t => { md.push(`- **${t.name}**`); excFws(fwIds).forEach(f => t.rules[f].forEach(r => md.push(`  - ${fwShort(f)}: ${D.exclusions.statuses[r.s]}. ${r.t}${r.src ? ` (${excSource(r.src).name}${r.p ? `, p. ${r.p}` : ''})` : ''}`))); });
      md.push('');
    }
    md.push('## 1. Applicable standards', '', `| Theme | Level | ${fwIds.map(fwShort).join(' | ')} |`, `|---|---|${fwIds.map(() => '---').join('|')}|`);
    themes.forEach(t => md.push(`| ${t.id} ${t.short} | ${p.applicability[t.id]} | ${fwIds.map(f => stdCodesFor(t.id, f).join(', ')).join(' | ')} |`));
    md.push('', '_Level: C core, L likely, S screen (to be confirmed at scoping)._', '', `**WBG EHS Guidelines:** General EHS Guidelines (2007)${ehsSummary(p.id, true)}`, ...(ehsNote ? ['', ehsNote] : []), ...ssFor(p.id).flatMap(d => ['', `**Sector standard:** ${d.name} (${d.edition}). ${d.applies_when}`]), '', ...(monitoring ? ['## 2. Technical studies', '', NO_STUDIES] : [`## 2. Technical studies (${verb.toLowerCase()})`, '', '**Core**']));
    if (!monitoring) coreS.forEach(s => md.push(`- ${s.name} — ${s.scope} _(${s.duration_weeks[0]}–${s.duration_weeks[1]} weeks${s.season_constraint ? ', seasonal' : ''})_`));
    if (!monitoring) { md.push('', '**Conditional (subject to screening)**'); condS.forEach(s => md.push(`- ${s.name}`)); }
    md.push('', '## 3. Management plans', ''); plans.forEach(m => md.push(`- ${m.name}`));
    md.push('', '## 4. Indicative timeline', '', `**${span}**`, '', ...timeline.steps.map(x => `- ${x}`), ...timeline.notes.map(x => `- _${x}_`));
    if (timeline.crit?.length) md.push(`- Seasonal drivers: ${timeline.crit.join('; ')}.`);
    md.push('', '## 5. Key risks and red flags', ''); p.key_risks.forEach(k => md.push(`- ${k}`)); p.red_flags.forEach(k => md.push(`- **Red flag:** ${k}`));
    md.push('', '## 6. Document request list', '', docNote(x => `[${x.name}](${x.url})`));
    docGroups.forEach(([h, l]) => md.push('', ...(h ? [`**${h}**`, ''] : []), ...l.map(x => `- [${x.t}] ${x.d}${x.ref ? ` (${x.ref})` : ''}`)));
    if (monitoring) {
      const row = cells => `| ${cells.join(' | ')} |`;
      md.push('', '## 7. ESAP tracking table', '', '_Blank template of this catalogue, not a lender form. The first row says what to write; delete it before use._', '', row(trk.columns.map(c => c.name)), row(trk.columns.map(() => '---')), row(trk.columns.map(c => `_${c.fill}_`)), ...Array(5).fill(row(trk.columns.map(() => ' '))), '', '**Status key**', '', ...trk.statuses.map(s => `- **${s.name}:** ${s.means}`), '', '**How to use it**', '', ...trk.notes.map(x => `- ${x}`));
    }
    md.push('', `## ${monitoring ? 8 : 7}. Assumptions`, '', '- Applicability levels are defaults for this project type and will be confirmed at screening.', ...(['supp', 'gap'].includes(as.id) ? ['- National regulatory requirements are scoped separately from the national regulation catalogue.'] : []), '- Durations are indicative and exclude client document delays and permit timelines.');
    window.__scopeMd = md.join('\n');
    out.push(`<div class="panel"><h4>Markdown export</h4><pre class="md">${esc(window.__scopeMd)}</pre></div>`);
    $('#sOut').innerHTML = out.join('');
  }

  views.guide = arg => {
    if (D.guide[arg]) UI.guide = arg;
    const lang = UI.guide || 'en', g = D.guide[lang];
    const list = (tag, l) => `<${tag} class="tight">${l.map(x => `<li>${esc(x)}</li>`).join('')}</${tag}>`;
    const table = s => `<div class="scroll"><table aria-label="${esc(s.h)}"><thead><tr>${s.head.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${s.rows.map((r, i) => `<tr><th scope="row">${s.links ? `<a href="#${s.links[i]}">${esc(r[0])}</a>` : esc(r[0])}</th>${r.slice(1).map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    $('#view').innerHTML = `<div class="guide" lang="${lang}"><h2>${esc(g.title)}</h2>
      <div class="xtog" role="group" aria-label="Language / Bahasa">${[['en', 'English'], ['id', 'Bahasa Indonesia']].map(([v, n]) => `<button type="button" class="ghost" lang="${v}" data-lang="${v}" aria-pressed="${v === lang}">${n}</button>`).join('')}</div>
      <p class="lead">${esc(g.lead)}</p>${g.sections.map(s => `<section class="panel"><h3>${esc(s.h)}</h3>${s.p ? `<p>${esc(s.p)}</p>` : ''}${s.ul ? list('ul', s.ul) : ''}${s.ol ? list('ol', s.ol) : ''}${s.rows ? table(s) : ''}${s.after ? `<p>${esc(s.after)}</p>` : ''}</section>`).join('')}</div>`;
    $('.guide .xtog').onclick = e => {
      const v = e.target.dataset.lang;
      if (!v || v === lang) return;
      history.replaceState(null, '', `#guide/${v}`);
      views.guide(v);
      $(`.guide [data-lang="${v}"]`).focus();
    };
  };

  views.about = () => {
    $('#view').innerHTML = `<h2>About this catalogue</h2><div class="panel">
      <p>Static site served from GitHub Pages. All content lives in YAML files under <code>/data</code>; the page renders them in the browser. Edit the YAML, open a pull request, and the validation workflow checks cross-references before merge.</p>
      <h3>Frameworks and editions</h3><div class="scroll"><table aria-label="Frameworks and editions"><tr><th scope="col">Framework</th><th scope="col">Edition</th><th scope="col">Effective</th><th scope="col">Status</th><th scope="col">Note</th></tr>${D.frameworks.frameworks.map(f => `<tr><th scope="row">${esc(f.institution)}: ${esc(f.name)}</th><td>${esc(f.edition)}</td><td class="nw">${esc(f.effective)}</td><td>${f.status === 'in-force' ? '<span class="badge in-force">In force</span>' : badge(f.status)}</td><td class="kv">${esc(f.status_note)}</td></tr>`).join('')}</table></div>
      <h3>Content rules</h3><ul class="tight"><li>Paraphrase; do not paste the standards' text. Link to the official source.</li><li><b>source-checked</b>: the requirement text and paragraph reference were matched to the official document. <b>draft</b>: not matched yet.</li><li>ESDD questions, evidence lists and study links are guidance written for this catalogue, not lender text.</li><li>EHS Guidelines: limits are shown as published, with the page of the official PDF. They are a technical reference used by the lender standards, not a separate framework. The link between a project type and its sector guidelines was made for this catalogue.</li><li>Sector standards, such as the tailings standard, are not lender frameworks. They are kept apart and linked to the lender requirements; the links were made for this catalogue.</li><li>Applicability levels are defaults; the project's context decides.</li><li>This catalogue is lender-only and country-neutral. National regulation is maintained separately, linked by the shared theme ids.${natLink(' ')}</li></ul></div>`;
  };

  /* ---------- router ---------- */
  function route() {
    const [tab, arg] = (location.hash.slice(1) || 'catalogue').split('/');
    document.querySelectorAll('#tabs a').forEach(a => {
      const on = a.dataset.tab === (views[tab] ? tab : 'catalogue');
      a.classList.toggle('active', on);
      if (on) { a.setAttribute('aria-current', 'page'); const nav = $('#tabs'); nav.scrollLeft = a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2; } else a.removeAttribute('aria-current');
    });
    window.scrollTo(0, 0); // before the view renders, so that a view can scroll to its target
    (views[tab] || views.catalogue)(arg);
    document.title = `${$('#tabs a.active').textContent} | International Safeguards Catalogue`;
  }

  // Only the tab row stays on screen while scrolling; the title row scrolls away.
  const measure = () => {
    const nav = navH(), st = document.documentElement.style;
    st.setProperty('--nav-h', `${nav}px`); st.setProperty('--head-top', SIDE.matches ? '0px' : `${nav - $('.top').offsetHeight}px`);
  };
  new ResizeObserver(measure).observe($('.top')); measure();
  WIDE.addEventListener('change', () => document.querySelectorAll('.fold').forEach(d => { d.open = WIDE.matches || UI.fold; }));
  document.addEventListener('toggle', e => { if (e.target.classList?.contains('fold') && !WIDE.matches) UI.fold = e.target.open; }, true);

  // The hash is the router's, so the skip link moves the focus itself.
  $('.skip').onclick = e => { e.preventDefault(); $('#view').focus(); };

  load().then(() => {
    $('#build-info').textContent = `${D.frameworks.frameworks.length} frameworks, ${Object.keys(IDX.std).length} standards, ${IDX.reqs.length} requirements, ${D.studies.studies.length} studies, ${D.projectTypes.project_types.length} project types`;
    window.addEventListener('hashchange', route); route();
  }).catch(err => { $('#view').innerHTML = `<div class="warn"><b>Could not load data.</b> ${esc(err.message)}<br>If you opened index.html directly from disk, serve the folder instead (e.g. <code>python3 -m http.server</code>) — browsers block fetch() from file://.</div>`; console.error(err); });
})();
