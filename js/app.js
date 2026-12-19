"use strict";
(() => {
  const STORE_KEY = "saisie-ik:v2";
  const MONTHS = ["Janv", "Févr", "Mars", "Avr", "Mai", "Juin", "Juil", "Août", "Sept", "Oct", "Nov", "Déc"];
  const LOGO = "assets/logo.jpg";
  const ADDRESS = "CPTS des Coteaux Rhodaniens, 36 avenue des Arondières 69520 GRIGNY";

  // Valeurs de départ : distances aller depuis Mornant, utilisées tant que
  // l'historique ne contient pas encore la destination.
  const PEOPLE = [
    {
      id: "lv", name: "Ludovic VERRIER", file: "L.Verrier", cv: "5", cvLabel: "5 CV", bareme: "5",
      seeds: [
        { dest: "Quai Célestins (HCL)", km: 28 }, { dest: "Quai Célestins", km: 28 },
        { dest: "URPS Lyon 6", km: 30 }, { dest: "ARS Lyon 3", km: 29 },
        { dest: "Faculté Rockefeller", km: 29 }, { dest: "Théâtre Croix-Rousse", km: 28 },
        { dest: "Hôpital Lyon Sud", km: 20 }, { dest: "Givors", km: 10 },
        { dest: "CH Givors", km: 11 }, { dest: "Saint-Étienne", km: 45 }, { dest: "Couzon", km: 42 },
      ],
    },
    { id: "vp", name: "Vanessa POTACSEK", file: "V.Potacsek", cv: "7 et +", cvLabel: "7 CV et +", bareme: "7", seeds: [] },
  ];

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = (n) => String(n).padStart(2, "0");
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const fr = (iso) => iso.split("-").reverse().join("/");
  const byDate = (a, b) => a.date.localeCompare(b.date) || a.id - b.id;

  /* ---------- données ---------- */
  const blank = () => ({ person: null, data: { lv: { current: [], archive: [] }, vp: { current: [], archive: [] } } });

  // Le format ET l'existence de la date sont contrôlés (IK.isValidDate) : un export modifié à la main
  // ne peut pas introduire de mois 13 ni de 31/02.
  function validTrip(t) {
    return t && typeof t === "object" && Number.isFinite(t.id) && IK.isValidDate(t.date)
      && typeof t.dest === "string" && t.dest.trim().length > 0 && t.dest.length <= 120
      && Number.isInteger(t.km) && t.km > 0 && t.km <= 2000 && typeof t.ar === "boolean";
  }

  /** Reconstruit un état valide à partir d'un JSON quelconque ; compte les lignes rejetées. */
  function sanitize(raw) {
    const s = blank();
    const out = { state: s, rejected: 0 };
    if (!raw || typeof raw !== "object") return out;
    if (PEOPLE.some((p) => p.id === raw.person)) s.person = raw.person;
    for (const p of PEOPLE) {
      const d = raw.data && raw.data[p.id];
      if (!d) continue;
      for (const k of ["current", "archive"]) {
        if (!Array.isArray(d[k])) continue;
        for (const t of d[k]) {
          if (validTrip(t)) s.data[p.id][k].push({ id: t.id, date: t.date, dest: t.dest.trim(), km: t.km, ar: t.ar });
          else out.rejected += 1;
        }
      }
    }
    return out;
  }

  function load() {
    try { return sanitize(JSON.parse(localStorage.getItem(STORE_KEY))).state; } catch (e) { return blank(); }
  }
  const store = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* stockage indisponible */ } };

  let state = load();
  let view = "person";
  let ar = true;
  let kmTouched = false;
  let sig = today();

  const P = () => PEOPLE.find((p) => p.id === state.person);
  const bucket = () => state.data[state.person];
  const current = () => bucket().current.slice().sort(byDate);
  const history = () => bucket().archive.concat(bucket().current);

  /* ---------- navigation ---------- */
  const TITLES = { person: "1. Choisir la personne", form: "2. Saisir un déplacement", next: "2. Saisir un déplacement", doc: "3. Éditer le document" };
  function show(v) {
    view = v;
    $("s-person").classList.toggle("hide", v !== "person");
    $("s-form").classList.toggle("hide", v !== "form");
    $("s-next").classList.toggle("hide", v !== "next");
    $("s-list").classList.toggle("hide", v === "person" || v === "doc" || !current().length);
    $("s-doc").classList.toggle("hide", v !== "doc");
    $("band").textContent = TITLES[v];
    if (v === "doc") renderDoc();
  }

  function renderPeople() {
    $("people").innerHTML = PEOPLE.map((p) => {
      const n = state.data[p.id].current.length;
      return `<button type="button" class="person" data-id="${p.id}" aria-pressed="${state.person === p.id}"><b>${esc(p.name)}</b><span>${esc(p.cvLabel)} · 100% électrique · ${n} déplacement(s) en cours</span></button>`;
    }).join("");
  }

  function startForm() {
    $("whoTitle").textContent = `${P().name} · ${P().cvLabel}`;
    $("fDate").max = today();
    if (!$("fDate").value) $("fDate").value = today();
    renderDests();
    renderList();
    updCalc();
    show("form");
    $("fDate").focus();
  }

  /* ---------- saisie ---------- */
  function renderDests() {
    $("dests").innerHTML = IK.knownDestinations(history(), P().seeds).map((d) => `<option value="${esc(d)}">`).join("");
  }

  function setAR(v) {
    ar = v;
    $("tAR").setAttribute("aria-pressed", String(v));
    $("tAS").setAttribute("aria-pressed", String(!v));
    updCalc();
  }

  function updCalc() {
    const k = Number($("fKm").value);
    $("kmCalc").textContent = k > 0 ? `Compté : ${k * (ar ? 2 : 1)} km` : "";
  }

  /** Propose la distance aller d'après l'historique de la personne, sans écraser une saisie manuelle. */
  function suggest() {
    if (!state.person) return;
    const s = IK.suggestKm(history(), $("fDest").value, P().seeds);
    if (!s) { $("kmHint").textContent = ""; return; }
    if (kmTouched && Number($("fKm").value) !== s.km) {
      $("kmHint").textContent = `Distance habituelle pour cette destination : ${s.km} km (valeur saisie conservée).`;
      return;
    }
    $("fKm").value = s.km;
    $("kmHint").textContent = s.source === "historique"
      ? `Distance proposée d'après l'historique (${s.n} déplacement${s.n > 1 ? "s" : ""}), modifiable.`
      : "Distance habituelle de départ, modifiable.";
    updCalc();
  }

  function addTrip(e) {
    e.preventDefault();
    const date = $("fDate").value;
    const typed = $("fDest").value.trim();
    // Reprend l'orthographe déjà connue (casse, accents) pour garder un historique propre.
    const dest = IK.knownDestinations(history(), P().seeds).find((d) => IK.norm(d) === IK.norm(typed)) || typed;
    const km = Math.round(Number($("fKm").value));
    const dateError = IK.checkTripDate(date, today());
    if (dateError) { $("fErr").textContent = dateError; $("fDate").focus(); return; }
    // L'horodatage sert d'identifiant : une seule saisie par envoi de formulaire, donc unique en pratique.
    const t = { id: Date.now(), date, dest, km, ar };
    if (!validTrip(t)) { $("fErr").textContent = "Renseignez la date, la destination et une distance aller entre 1 et 2000 km."; return; }
    $("fErr").textContent = "";
    bucket().current.push(t);
    store();
    $("nextTxt").textContent = `${fr(date)} · ${tripLabel(t)} · ${IK.tripKm(t)} km. Total : ${IK.totalKm(current())} km, soit ${amount()} €.`;
    $("fDest").value = "";
    $("fKm").value = "";
    $("kmHint").textContent = "";
    kmTouched = false;
    updCalc();
    renderDests();
    renderList();
    show("next");
    $("more").focus();
  }

  /* ---------- liste ---------- */
  const tripLabel = (t) => t.dest + (t.ar ? " A/R" : " (aller simple)");
  const amount = () => IK.compensation(IK.totalKm(current()), P().bareme);

  function renderList() {
    const t = current();
    if (!t.length) { $("list").innerHTML = ""; return; }
    const years = [...new Set(t.map((x) => x.date.slice(0, 4)))];
    const heavy = years.filter((y) => IK.yearKm(history(), y) > 5000);
    $("list").innerHTML = `<table><thead><tr><th>Date</th><th>Déplacement</th><th class="n">Km</th><th></th></tr></thead><tbody>${
      t.map((x) => `<tr><td>${fr(x.date)}</td><td>${esc(tripLabel(x))}</td><td class="n">${IK.tripKm(x)}</td><td class="n"><button class="x" data-id="${x.id}" aria-label="Supprimer ce déplacement">×</button></td></tr>`).join("")
    }</tbody></table><div class="tot"><span>Total : ${IK.totalKm(t)} km</span><span>${amount()} € (${IK.ratePerKm(P().bareme).toFixed(4).replace(".", ",")} €/km)</span></div>${
      heavy.length ? `<p class="warn">Plus de 5 000 km saisis en ${esc(heavy.join(", "))} : le barème change de tranche, le montant est calculé sur le total de cette demande uniquement. Vérifiez-le.</p>` : ""
    }`;
  }

  /* ---------- document ---------- */
  function fileName() {
    const t = current();
    let per = "";
    if (t.length) {
      const a = t[0].date.split("-"), b = t[t.length - 1].date.split("-");
      const ma = MONTHS[+a[1] - 1], mb = MONTHS[+b[1] - 1];
      per = a[0] === b[0] ? (a[1] === b[1] ? `${ma} ${a[0]}` : `${ma}-${mb} ${a[0]}`) : `${ma} ${a[0]}-${mb} ${b[0]}`;
    }
    return `Demande IK - CPTS Coteaux - ${P().file} ${per}`.trim();
  }

  function renderDoc() {
    if (!$("sigDate").value) $("sigDate").value = sig;
    const p = P(), t = current(), L = IKPdf.layout(t.length), s = L.end + 38;
    const rows = t.map((x) => [fr(x.date), IK.tripKm(x), tripLabel(x)]).concat([["", "", ""]]);
    const tri = '<span style="font-size:6px;margin-left:3px">▼</span>';
    $("sheet").innerHTML = `
 <div class="a" style="left:31px;top:28px;width:525px;height:63px;background:#6aa84f"></div>
 <img class="a" src="${LOGO}" alt="" style="left:41px;top:32px;height:54px">
 <div class="a" style="left:51px;width:525px;top:47px;text-align:center;font:bold 21px Arial,sans-serif;color:#fff">CPTS DES COTEAUX RHODANIENS</div>
 <div class="a" style="left:31px;top:91px;width:525px;height:29px;background:#ff9900;border:.6px solid #6aa84f;text-align:center;font:bold 13px/28px Arial,sans-serif;color:#fff">Demande Indemnités kilométriques</div>
 <div class="a f" style="left:31px;top:144px"><b>Nom :</b></div>
 <div class="a f" style="left:80px;top:144px">${esc(p.name)}${tri}</div>
 <div class="a f" style="left:31px;top:162.5px"><b>Type de véhicule :</b>&nbsp; 100% électrique${tri}</div>
 <div class="a f" style="left:382px;top:144px"><b>CV :</b></div>
 <div class="a f" style="left:431px;top:144px">${esc(p.cv)}${tri}</div>
 <div class="a f" style="left:382px;top:162.5px">➜ <span style="color:#1155cc;text-decoration:underline">Calcul des IK</span></div>
 <table style="top:197px"><tr><th style="width:80px">Date</th><th style="width:110px">Distance (Km)</th><th style="width:250px">Déplacement</th><th class="c4" style="width:85px">Montant</th></tr>
 ${rows.map((r, i) => {
      // Même règle que le PDF : une seule ligne par déplacement, texte réduit si le libellé est long.
      const f = IKPdf.rowFont(String(r[2]), L.rh);
      return `<tr style="background:${i % 2 ? "#d9ead3" : "#fff"};height:${L.rh}px;font-size:${f.size}px"><td>${r[0]}</td><td>${r[1]}</td><td style="white-space:nowrap;font-size:${f.labelSize}px">${esc(r[2])}</td><td></td></tr>`;
    }).join("")}</table>
 <div class="a f" style="left:31px;top:${s}px"><b>TOTAL KM : ${IK.totalKm(t)}</b></div>
 <div class="a f" style="left:382px;top:${s}px"><b>TOTAL en EUR : ${amount()}</b></div>
 <div class="a" style="left:33px;top:${s + 48}px;width:521px;border-top:.8px solid #888"></div>
 <div class="a f" style="left:31px;top:${s + 66}px">Transmis au Trésorier de la CPTS</div>
 <div class="a f" style="left:31px;top:${s + 110}px"><b>Date et signature :</b></div>
 <div class="a f" style="left:31px;top:${s + 136}px">Le ${fr(sig)}</div>
 <div class="a" style="left:0;width:596px;top:806px;text-align:center;font:bold 10px Roboto,Arial,sans-serif">${esc(ADDRESS)}</div>`;
    fit();
  }

  function fit() {
    const k = Math.min(1.4, ($("pv").clientWidth - 28) / 596);
    $("sheet").style.transform = `scale(${k})`;
    $("pv").style.height = `${842 * k + 28}px`;
  }

  /** Génère le PDF (même mise en page que l'aperçu) et le télécharge, sans passer par l'impression. */
  function downloadPdf() {
    const t = current();
    const model = {
      name: P().name, cv: P().cv,
      rows: t.map((x) => [fr(x.date), String(IK.tripKm(x)), tripLabel(x)]),
      totalKm: IK.totalKm(t), amount: amount(), sigDate: fr(sig), address: ADDRESS, title: fileName(),
    };
    try {
      const jpeg = Uint8Array.from(atob(window.IK_LOGO_B64), (c) => c.charCodeAt(0));
      const blob = new Blob([IKPdf.build(model, jpeg)], { type: "application/pdf" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${fileName()}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      $("pdfMsg").textContent = `PDF généré : ${fileName()}.pdf`;
    } catch (e) {
      $("pdfMsg").textContent = "Le PDF n'a pas pu être généré : utilisez « Imprimer » à la place.";
    }
  }

  // Le titre de la page devient le nom de fichier proposé par « Enregistrer au format PDF » ;
  // il est restauré après l'impression, annulée ou non (événement afterprint).
  function printDoc() {
    const prev = document.title;
    document.title = fileName();
    const restore = () => { document.title = prev; window.removeEventListener("afterprint", restore); };
    window.addEventListener("afterprint", restore);
    window.print();
  }

  /* ---------- export / import de l'historique ---------- */
  function exportData() {
    const blob = new Blob([JSON.stringify({ app: "saisie-ik", version: 2, person: state.person, data: state.data }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `saisie-ik-historique-${today()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    $("dataMsg").textContent = "Historique exporté.";
  }

  async function importData(file) {
    if (!file) return;
    if (file.size > 1_000_000) { $("dataMsg").textContent = "Fichier trop volumineux."; return; }
    let raw;
    try { raw = JSON.parse(await file.text()); } catch (e) { $("dataMsg").textContent = "Fichier illisible : ce n'est pas un JSON valide."; return; }
    if (!raw || raw.app !== "saisie-ik") { $("dataMsg").textContent = "Ce fichier n'est pas un export de Saisie IK."; return; }
    const { state: inc, rejected } = sanitize(raw);
    let added = 0;
    for (const p of PEOPLE) {
      for (const k of ["current", "archive"]) {
        const known = new Set(state.data[p.id].current.concat(state.data[p.id].archive).map((t) => `${t.date}|${t.dest}|${t.km}|${t.ar}`));
        for (const t of inc.data[p.id][k]) {
          const key = `${t.date}|${t.dest}|${t.km}|${t.ar}`;
          if (known.has(key)) continue;
          known.add(key);
          state.data[p.id][k].push(t);
          added += 1;
        }
      }
    }
    store();
    renderPeople();
    $("dataMsg").textContent = `${added} déplacement(s) importé(s)` + (rejected ? `, ${rejected} ligne(s) invalide(s) ignorée(s).` : ".");
  }

  /* ---------- événements ---------- */
  $("people").addEventListener("click", (e) => {
    const b = e.target.closest(".person");
    if (!b) return;
    state.person = b.dataset.id;
    kmTouched = false;
    store();
    renderPeople();
    startForm();
  });
  $("chg").onclick = () => { renderPeople(); show("person"); };
  $("tAR").onclick = () => setAR(true);
  $("tAS").onclick = () => setAR(false);
  $("fKm").addEventListener("input", () => { kmTouched = $("fKm").value !== ""; if (!kmTouched) suggest(); updCalc(); });
  $("fDest").addEventListener("input", suggest);
  $("f").addEventListener("submit", addTrip);
  $("more").onclick = () => { show("form"); $("fDate").focus(); };
  $("edit").onclick = () => show("doc");
  $("edit2").onclick = () => show("doc");
  $("back").onclick = () => { renderList(); show("form"); };
  $("list").addEventListener("click", (e) => {
    const b = e.target.closest(".x");
    if (!b) return;
    bucket().current = bucket().current.filter((t) => String(t.id) !== b.dataset.id);
    store();
    renderDests();
    renderList();
    if (!current().length) $("s-list").classList.add("hide");
  });
  $("archive").onclick = () => {
    if (!window.confirm("Vider la liste ? Les déplacements restent dans l'historique des distances.")) return;
    bucket().archive.push(...bucket().current);
    bucket().current = [];
    store();
    renderList();
    show("form");
  };
  $("sigDate").addEventListener("input", () => {
    const v = $("sigDate").value;
    const err = v ? IK.checkTripDate(v, "2100-12-31") : null; // la signature peut être ultérieure à aujourd'hui
    $("sigErr").textContent = err ? "Date de signature invalide." : "";
    sig = v && !err ? v : today();
    renderDoc();
  });
  $("pdf").onclick = downloadPdf;
  $("print").onclick = printDoc;
  $("export").onclick = exportData;
  $("importBtn").onclick = () => $("importFile").click();
  $("importFile").addEventListener("change", (e) => { importData(e.target.files[0]); e.target.value = ""; });
  new ResizeObserver(() => { if (view === "doc") fit(); }).observe($("pv"));

  renderPeople();
  show("person");
})();
