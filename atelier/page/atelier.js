'use strict';
const $ = (id) => document.getElementById(id);
const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const etiquette = (t, c = '') => `<span class="tag ${c}">${esc(t)}</span>`;
const heure = (d) => new Date(d).toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' });
const jour = (d) => new Date(d).toLocaleString('fr-CA', { dateStyle: 'medium', timeStyle: 'short' });

const EQUIPE = {
  camille: ['Camille', 'Orchestration', 'CEO', 'Cadre ta demande, confie le travail, vérifie et te fait signer.'],
  victor: ['Victor', 'Offres et ventes', 'OV', 'Cadrage, offre, proposition.'],
  clara: ['Clara', 'Opérations, BI et formation', 'BI', 'Diagnostic, mesures avant et après, formation.'],
  ines: ['Inès', 'Rentabilité et relation client', 'RC', 'Fiche de mandat, coûts, marge, bilan.'],
  iris: ['Iris', 'Veille et analyse', 'VA', 'Nouveautés vérifiées, sujets du Brief IA.'],
  leo: ['Léo', 'Studio vidéo et image', 'ST', 'Script, storyboard, montage.'],
  maya: ['Maya', 'Contenu et réseaux', 'CR', 'Publications en brouillon, calendrier.'],
  nadia: ['Nadia', 'Automatisation et agents', 'AA', 'Workflows et intégrations, hors production.'],
  sam: ['Sam', 'Applications et sites', 'DEV', 'Applications, sites, calculateurs.'],
  hugo: ['Hugo', 'Infrastructure et sécurité', 'IS', 'Mise en service, sauvegardes, alertes.'],
  otto: ['Otto', 'Qualité et choix des modèles', 'QA', 'Cas réservés, contrôle indépendant, défauts.'],
};
const qui = (id) => EQUIPE[id] ?? [id, 'Agent', '·', ''];
const nomPoste = (id) => `${qui(id)[0]} — ${qui(id)[1]}`;

let etat = null, choisi = null, detail = null, vue = null, page = 'mandat', ajouts = null, flux = null, revisionLue = '', minuterie, retourFocus = null;
const lus = {}; // livrables déjà chargés, par mandat, fichier et révision

// ---------- échanges ----------
async function api(adresse, corps) {
  const r = await fetch(`/api/${adresse}`, corps === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
  const x = await r.json().catch(() => ({ erreur: 'Le serveur de l’atelier ne répond pas.' }));
  if (r.status === 401) { ouvrirPorte(); throw Error('Connecte-toi.'); }
  if (!r.ok) throw Error(x.erreur ?? 'Erreur.');
  return x;
}
function aviser(t) { $('avis').textContent = t; $('avis').classList.remove('hidden'); clearTimeout(minuterie); minuterie = setTimeout(() => $('avis').classList.add('hidden'), 6000); }
const essayer = async (f, bouton) => {
  if (bouton) bouton.disabled = true;
  try { return await f(); } catch (e) { aviser(e.name === 'NotAllowedError' ? 'Signature annulée. Rien n’a été accepté.' : e.message); } finally { if (bouton?.isConnected) bouton.disabled = false; }
};

// ---------- clé d'accès ----------
const versOctets = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const versTexte = (b) => btoa(Array.from(new Uint8Array(b), (x) => String.fromCharCode(x)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function signer(d) {
  const c = await navigator.credentials.get({ publicKey: { challenge: versOctets(d.defi), rpId: d.domaine, userVerification: 'required', timeout: 120000, allowCredentials: d.appareils.map((id) => ({ type: 'public-key', id: versOctets(id) })) } });
  return { id: versTexte(c.rawId), authenticatorData: versTexte(c.response.authenticatorData), clientDataJSON: versTexte(c.response.clientDataJSON), signature: versTexte(c.response.signature) };
}
async function enregistrer(nom) {
  const c = await navigator.credentials.create({ publicKey: {
    challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { id: location.hostname, name: 'SquadAI' },
    user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'zaki', displayName: `Zaki · ${nom}` },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], timeout: 120000,
    authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
  } });
  return (await api('appareils', { id: versTexte(c.rawId), cle: versTexte(c.response.getPublicKey()), alg: c.response.getPublicKeyAlgorithm(), nom })).code;
}

async function ouvrirPorte() {
  flux?.close(); flux = null; $('atelier').classList.add('hidden'); $('porte').classList.remove('hidden');
  const s = await api('session').catch((e) => ({ erreur: e.message }));
  if (s.connecte) return ouvrirAtelier();
  $('porte').innerHTML = `<section class="panel"><div class="brand"><div class="mark">Z12</div><div><b>SquadAI</b><small>Atelier de collaboration</small></div></div>
    ${s.erreur ? `<p>${esc(s.erreur)}</p><button data-action="reessayer">Réessayer</button>` : `${s.appareils ? '<p>Connecte-toi avec ton empreinte, ton visage ou ton NIP.</p><button class="primary" data-action="connexion">Me connecter</button><div class="divider"></div>' : ''}
    <h3>${s.appareils ? 'Ajouter cet appareil' : 'Enregistrer ton premier appareil'}</h3><p class="muted">Il servira à te connecter et à signer. Tu l’acceptes ensuite une seule fois depuis la console du serveur.</p>
    <form id="nouvel-appareil" class="recherche"><input id="nom-appareil" required maxlength="40" placeholder="Nom, par exemple PC du bureau" aria-label="Nom de l’appareil"><button ${s.appareils ? '' : 'class="primary"'}>Enregistrer</button></form><div id="code"></div>`}</section>`;
}
function ouvrirAtelier() {
  $('porte').classList.add('hidden'); $('atelier').classList.remove('hidden');
  flux?.close(); flux = new EventSource('/api/flux');
  flux.onmessage = (e) => { etat = JSON.parse(e.data); $('lien').textContent = 'Relié'; $('lien').className = 'tag good'; recevoir(); };
  flux.onerror = () => { $('lien').textContent = 'Reconnexion…'; $('lien').className = 'tag warn'; if (flux?.readyState === 2) setTimeout(ouvrirPorte, 1500); };
}

// ---------- affichage ----------
// Un bloc n'est remplacé que s'il change : la saisie en cours est conservée.
const montre = {};
function poser(id, html) { if (montre[id] === html) return false; $(id).innerHTML = html; montre[id] = html; return true; }

// Markdown minimal : tout est échappé d'abord, puis mis en forme.
function md(texte) {
  const ligne = (t) => t.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  const l = esc(String(texte).replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---\r?\n/, '')).split(/\r?\n/); let s = '', liste = null, para = [];
  const fermer = () => { if (para.length) { s += `<p>${ligne(para.join('<br>'))}</p>`; para = []; } if (liste) { s += `</${liste}>`; liste = null; } };
  for (let i = 0; i < l.length; i++) {
    const t = l[i]; let m;
    if (/^\s*```/.test(t)) { fermer(); const c = []; while (++i < l.length && !/^\s*```/.test(l[i])) c.push(l[i]); s += `<pre>${c.join('\n')}</pre>`; }
    else if ((m = t.match(/^(#{1,6})\s+(.*)/))) { fermer(); const n = Math.min(4, m[1].length + 1); s += `<h${n}>${ligne(m[2])}</h${n}>`; }
    else if (/^\s*\|.*\|\s*$/.test(t)) { fermer(); const r = [t]; while (/^\s*\|.*\|\s*$/.test(l[i + 1] ?? '')) r.push(l[++i]); s += `<table>${r.filter((x) => !/^[\s|:-]+$/.test(x)).map((x, k) => `<tr>${x.trim().slice(1, -1).split('|').map((c) => (k ? `<td>${ligne(c.trim())}</td>` : `<th>${ligne(c.trim())}</th>`)).join('')}</tr>`).join('')}</table>`; }
    else if ((m = t.match(/^\s*(?:([-*])|\d+[.)])\s+(.*)/))) { const g = m[1] ? 'ul' : 'ol'; if (para.length || (liste && liste !== g)) fermer(); if (!liste) { s += `<${g}>`; liste = g; } s += `<li>${ligne(m[2])}</li>`; }
    else if (!t.trim()) fermer(); else { if (liste) fermer(); para.push(t); }
  }
  fermer(); return `<div class="md">${s}</div>`;
}

async function recevoir() {
  const l = etat.mandats;
  if (!l.some((m) => m.id === choisi)) { choisi = (l.find((m) => m.statut !== 'fermé') ?? l[0])?.id ?? null; vue = null; detail = null; }
  // Un nouveau mandat ouvert par Camille devient celui qu'on regarde.
  const cle = `${choisi}:${etat.revision}`;
  afficher();
  if (cle !== revisionLue) { revisionLue = cle; await chargerMandat(); }
}
async function chargerMandat() {
  if (!choisi) { detail = null; return afficher(); }
  const id = choisi;
  await essayer(async () => { const d = await api(`mandat?id=${encodeURIComponent(id)}`); if (id === choisi) detail = d; });
  afficher();
}
const voirEtape = () => Math.min(vue ?? detail.etape, detail.etapes.length - 1);

function afficher() {
  if (!etat) return;
  afficherDemandes(); afficherFil(); afficherActifs(); afficherMandat();
  if (page === 'equipe') poser('equipe', Object.entries(EQUIPE).map(([id, [n, r, a, t]]) => { const actif = etat.camille.postes.find((p) => p.poste === id); return `<article class="panel team-card"><div class="row"><div class="role-icon">${esc(a)}</div><div><h3>${esc(n)}</h3><div class="role">${esc(r)}</div></div></div>${etiquette(actif || (id === 'camille' && etat.camille.occupee) ? 'Au travail' : 'Disponible', actif ? 'good' : '')}<p>${esc(t)}</p>${actif ? `<p class="note">${esc(actif.tache)}</p>` : ''}</article>`; }).join(''));
  if (page === 'dossier') poser('dossier', detail ? `<h2>${esc(detail.titre)}</h2><ul class="liste">${detail.fichiers.map((f) => `<li><div>${esc(f)}</div><button data-fichier="${esc(f)}">Ouvrir</button></li>`).join('') || '<li class="muted">Aucun fichier.</li>'}</ul>` : '<p class="muted">Aucun mandat ouvert.</p>');
  if (page === 'studio') afficherStudio();
  if (page === 'journal') poser('journal', detail?.journal.slice().reverse().map((e) => `<li><span class="bullet"></span><div><time>${esc(jour(e.date))}</time><b>${esc(e.par ?? (e.poste ? qui(e.poste)[0] : 'Moteur'))}</b><br>${esc([e.action, e.etape, e.motif ?? e.note, e.lot && `${e.lot} ${e.reussis}/${e.total}`].filter(Boolean).join(' · '))}</div></li>`).join('') || '<li class="muted">Aucun événement.</li>');
  if (page === 'ajouts') afficherAjouts();
}

function afficherStudio() {
  const src = (p, f) => esc(`/api/studio?nom=${encodeURIComponent(p.nom)}&fichier=${encodeURIComponent(f.nom)}&v=${f.date}`);
  const vue = (p, f) => (f.type.startsWith('video') ? `<video controls playsinline preload="metadata" src="${src(p, f)}"></video>` : f.type.startsWith('audio') ? `<audio controls preload="none" src="${src(p, f)}"></audio>` : `<img loading="lazy" alt="${esc(f.nom)}" src="${src(p, f)}">`);
  poser('studio', etat.studio.filter((p) => p.fichiers.length).map((p) => `<article class="panel studio"><h3>${esc(p.nom)}</h3>${p.fichiers.map((f) => `<figure>${vue(p, f)}<figcaption>${esc(f.nom)} · ${esc(jour(f.date))}</figcaption></figure>`).join('')}</article>`).join('') || '<p class="muted">Aucune vidéo. Demande à Camille, par exemple : « Studio : une vidéo verticale de 15 secondes sur… »</p>');
}

function afficherFil() {
  const c = etat.camille, f = $('fil'), enBas = f.scrollHeight - f.scrollTop - f.clientHeight < 60;
  const change = poser('fil', c.messages.map((m) => `<div class="message ${m.de === 'zaki' ? 'you' : m.de === 'systeme' ? 'systeme' : ''}"><small>${esc({ zaki: 'Toi', camille: 'Camille', systeme: 'Atelier' }[m.de])} · ${esc(heure(m.date))}</small>${md(m.texte)}</div>`).join('') || '<p class="muted">Décris un besoin, le résultat attendu et tes contraintes. Par exemple : « Ouvre un mandat fictif d’automatisation pour suivre les demandes reçues. »</p>');
  if (change && enBas) f.scrollTop = f.scrollHeight;
  $('camille-etat').textContent = c.demandes.length ? 'T’attend' : c.occupee ? 'Au travail' : 'Disponible';
  $('camille-etat').className = `tag ${c.demandes.length ? 'warn' : 'good'}`;
  $('interrompre').disabled = !c.occupee && !c.demandes.length && !c.postes.length;
}
function afficherActifs() {
  const c = etat.camille;
  $('nb-actifs').textContent = `${c.postes.length} en cours`;
  poser('actifs', c.postes.map((p) => `<div class="agent"><div class="role-icon">${esc(qui(p.poste)[2])}</div><div class="info"><div class="name">${esc(qui(p.poste)[0])}<small>${esc(qui(p.poste)[1])}</small></div><p class="muted">${esc(p.tache)}</p><p class="note">Depuis ${esc(heure(p.depuis))}</p></div></div>`).join('') || `<p class="muted">${c.occupee ? 'Camille travaille.' : 'Aucun agent au travail.'}</p>`);
  poser('activite', c.activite.slice(-25).reverse().map((a) => `<li><span class="bullet"></span><div><time>${esc(heure(a.date))}</time><b>${esc(qui(a.poste)[0])}</b> ${esc(a.texte)}</div></li>`).join('') || '<li class="muted">Rien pour l’instant.</li>');
}

function afficherMandat() {
  const l = etat.mandats;
  const choix = $('mandat-choix'); choix.classList.toggle('hidden', !l.length);
  if (poser('mandat-choix', l.map((m) => `<option value="${esc(m.id)}">${esc(m.titre)} · ${esc(m.statut)}</option>`).join('')) || choix.value !== choisi) choix.value = choisi ?? '';
  $('arreter').classList.toggle('hidden', !detail || ['fermé', 'bloqué'].includes(detail.statut));
  if (!detail) {
    $('titre').textContent = 'Aucun mandat ouvert'; $('sous-titre').textContent = etat.douteux.length ? etat.douteux.map((d) => d.erreur).join(' ') : 'Écris à Camille : elle ouvre le mandat avec toi.';
    poser('etapes', ''); $('progres').style.width = '0%'; poser('etape', '<p class="muted">Les étapes et les livrables apparaîtront ici.</p>'); return;
  }
  $('titre').textContent = detail.titre;
  $('sous-titre').textContent = `${detail.id} · mode ${detail.mode === 'reel' ? 'réel' : 'fictif'} · ${detail.statut}${detail.motif ? ` : ${detail.motif}` : ''}`;
  const n = voirEtape(), texteEtape = (e, i) => (e.fait ? 'Acceptée' : i > detail.etape ? 'À venir' : { 'attend approbation': 'À signer', 'bloqué': 'Bloquée' }[detail.statut] ?? 'En cours');
  poser('etapes', detail.etapes.map((e, i) => `<button class="step ${e.fait ? 'done ' : ''}${i === detail.etape && !e.fait ? 'live ' : ''}${i === n ? 'selected' : ''}" data-etape="${i}" aria-current="${i === n ? 'step' : 'false'}"><span class="num">${e.fait ? '✓' : i + 1}</span><span>${esc(e.titre)}<small>${esc(texteEtape(e, i))}</small></span></button>`).join(''));
  $('progres').style.width = `${detail.etapes.filter((e) => e.fait).length / detail.etapes.length * 100}%`;
  const e = detail.etapes[n], courante = n === detail.etape && !e.fait, attend = courante && detail.statut === 'attend approbation', fenetre = etat.camille.demandes.some((d) => d.mandat === detail.id);
  const bloc = (f) => { const t = lus[`${detail.id}/${f}@${etat.revision}`]; if (t === undefined) lireLivrable(f); return t == null ? '<p class="muted">Chargement…</p>' : md(t); };
  poser('etape', `<div class="panel-head"><div><div class="eyebrow">Étape ${n + 1} / ${detail.etapes.length}</div><h2>${esc(e.titre)}</h2><small>${esc(nomPoste(e.poste))}</small></div>${etiquette(texteEtape(e, n), e.fait ? 'good' : attend ? 'warn' : '')}</div>
    <p class="muted">Acceptée quand ${esc(e.accepte)}.</p>
    ${attend ? `<div class="inset"><h4>Cette étape attend ta signature</h4><p>${esc(detail.resume)}</p>${fenetre ? '' : '<button class="primary ecart" data-action="presenter">Demander la signature à Camille</button>'}</div>` : ''}
    ${courante && detail.manques.length ? `<div class="inset"><h4>Il manque encore</h4><ul>${detail.manques.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
    ${courante && detail.statut === 'bloqué' ? '<div class="inset"><h4>Mandat bloqué</h4><p>Demande à Camille la cause et deux options, puis décide.</p></div>' : ''}
    ${courante ? detail.defauts.filter((d) => d.ouvert).map((d) => `<div class="inset"><h4>Défaut ${esc(d.id)} · ${esc(d.gravite)}</h4><p>${esc(d.titre)}</p></div>`).join('') : ''}
    ${e.livrables.map((x) => `<div class="doc"><div class="document-meta"><b>${esc(x.fichier)}</b>${etiquette(x.present ? qui(x.poste)[0] : `Attendu de ${qui(x.poste)[0]}`, x.present ? 'good' : '')}</div>${x.present ? bloc(x.fichier) : `<p class="note">Sections prévues : ${esc(x.sections.join(', '))}</p>`}</div>`).join('')}`);
}
async function lireLivrable(f) {
  const cle = `${detail.id}/${f}@${etat.revision}`; if (cle in lus) return; lus[cle] = null;
  try { lus[cle] = (await api(`fichier?id=${encodeURIComponent(detail.id)}&nom=${encodeURIComponent(f)}`)).texte ?? 'Fichier non lisible comme du texte.'; } catch (e) { lus[cle] = e.message; }
  afficher();
}

// ---------- décisions ----------
const VERBES = { approuver: 'Signer l’étape', refuser: 'Renvoyer l’étape', reprendre: 'Reprendre le mandat', sceller: 'Accepter l’état du registre' };
// Chaque carte est créée une fois : ce que Zaki y écrit ne s'efface pas quand l'état change.
function afficherDemandes() {
  const zone = $('demandes'), ids = new Set(etat.camille.demandes.map((d) => d.id));
  for (const c of [...zone.children]) if (!ids.has(c.dataset.demande)) c.remove();
  for (const d of etat.camille.demandes) {
    if ([...zone.children].some((c) => c.dataset.demande === d.id)) continue;
    const c = document.createElement('section'); c.className = 'alert demande'; c.dataset.demande = d.id; c.dataset.mandat = d.mandat ?? '';
    if (d.genre === 'question') {
      c.innerHTML = `<div class="label">Camille a besoin de ta réponse</div><form class="reponses">${(d.entree.questions ?? []).map((q, i) => `<fieldset data-question="${esc(q.question)}"><legend><b>${esc(q.question)}</b></legend>${(q.options ?? []).map((o) => `<label class="choix"><input type="${q.multiSelect ? 'checkbox' : 'radio'}" name="q${i}" value="${esc(o.label)}"><span>${esc(o.label)}<small>${esc(o.description)}</small></span></label>`).join('')}<input type="text" placeholder="Autre réponse ou précision" aria-label="Autre réponse"></fieldset>`).join('')}<div class="actions ecart"><button class="primary">Répondre</button></div></form>`;
    } else {
      const titre = d.genre === 'decision' ? `${VERBES[d.decision]} · ${d.mandat}` : `${qui(d.poste)[0]} veut utiliser ${d.outil}`;
      // Du code se relit avec ses vrais retours à la ligne, sinon la signature ne veut rien dire.
      const { code, ...reste } = d.entree;
      const contenu = d.entree.command ?? (typeof code === 'string' ? `${JSON.stringify(reste, null, 2)}\n\n${code}` : JSON.stringify(d.entree, null, 2));
      c.innerHTML = `<div class="label">Ta signature est demandée</div><h3>${esc(titre)}</h3><p>${esc(String(d.raison).replace(/^Décision de Zaki\.\s*/, ''))}</p><pre>${esc(contenu)}</pre>
        ${d.pieces?.length ? `<p class="note">Tu signes ces pièces :</p><div class="actions ecart">${d.pieces.map((f) => `<button data-fichier="${esc(f)}">${esc(f)}</button>`).join('')}</div>` : ''}
        <label class="choix"><input type="checkbox" class="relu"><span>${d.pieces?.length ? 'J’ai relu les pièces' : 'J’ai relu la demande'}</span></label>
        <div class="actions"><button class="primary" data-action="signer" disabled>Signer avec mon appareil</button><button data-action="motif">Refuser…</button></div>
        <form class="refus hidden ecart"><textarea aria-label="Motif du refus" placeholder="Dis à Camille ce qui ne va pas"></textarea><div class="actions ecart"><button class="danger">Confirmer le refus</button></div></form>`;
    }
    zone.append(c);
  }
  document.title = `${ids.size ? `(${ids.size}) ` : ''}SquadAI — Atelier Z12`;
}

// ---------- fenêtre ----------
function ouvrir(titre, html) { retourFocus = document.activeElement; $('voile').innerHTML = `<section class="panel"><div class="panel-head"><h2 id="dialogue-titre">${esc(titre)}</h2><button data-action="fermer" aria-label="Fermer">×</button></div>${html}</section>`; $('voile').classList.remove('hidden'); $('voile').querySelector('textarea,button')?.focus(); }
function fermer() { $('voile').classList.add('hidden'); $('voile').innerHTML = ''; if (retourFocus?.isConnected) retourFocus.focus(); }
async function ouvrirFichier(id, nom) { const f = await api(`fichier?id=${encodeURIComponent(id)}&nom=${encodeURIComponent(nom)}`); ouvrir(nom, f.texte === null ? '<p>Ce fichier n’est pas du texte.</p>' : /\.md$/i.test(nom) ? md(f.texte) : `<pre>${esc(f.texte)}</pre>`); }

// ---------- skills et plugins ----------
async function chargerAjouts() { ajouts = await api('ajouts'); afficherAjouts(); }
function afficherAjouts() {
  if (!ajouts) return;
  const f = $('filtre').value.toLowerCase(), l = ajouts.skills.filter((s) => `${s.nom} ${s.description}`.toLowerCase().includes(f));
  $('skills-titre').textContent = `${ajouts.skills.length} skills`;
  poser('skills', l.map((s) => `<li><div><b>${esc(s.nom)}</b> ${etiquette({ atelier: 'Ajouté ici', squad: 'Squad', 'claude.ai': 'Compte claude.ai' }[s.origine])}<br><small>${esc(s.description)}</small></div>${s.origine === 'atelier' ? `<button class="danger" data-retirer-skill="${esc(s.nom)}">Retirer</button>` : ''}</li>`).join('') || '<li class="muted">Aucun skill.</li>');
  poser('plugins', ajouts.erreur ? `<li>${esc(ajouts.erreur)}</li>` : ajouts.installes.map((p) => `<li><div><b>${esc(p.id)}</b><br><small>${esc([p.version, p.actif ? 'actif' : 'désactivé'].filter(Boolean).join(' · '))}</small></div>${p.retirable ? `<button class="danger" data-retirer-plugin="${esc(p.id)}">Retirer</button>` : ''}</li>`).join('') || '<li class="muted">Aucun plugin.</li>');
  poser('catalogues', ajouts.catalogues.map((c) => `<li><div><b>${esc(c.nom)}</b><br><small>${esc(c.source)}</small></div></li>`).join('') || '<li class="muted">Le catalogue officiel seulement.</li>');
}
async function examiner(corps) {
  const a = await api('ajouts/preparer', corps);
  ouvrir(a.titre, `<ul>${a.details.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>${a.avertissement ? `<div class="alert"><p>${esc(a.avertissement)}</p></div>` : ''}${a.apercu ? `<h4>Ce que Camille lira</h4><pre>${esc(a.apercu)}</pre>` : ''}<div class="actions"><button class="primary" id="confirmer-ajout">Confirmer avec mon appareil</button><button data-action="fermer">Annuler</button></div>`);
  $('confirmer-ajout').onclick = (e) => essayer(async () => { const r = await api('ajouts/signer', { id: a.id, signature: await signer(a) }); fermer(); aviser(r.message); await chargerAjouts(); }, e.target);
}

// ---------- événements ----------
const ACTIONS = {
  fermer, reessayer: ouvrirPorte,
  connexion: async () => { await api('connexion', { signature: await signer(await api('connexion/defi', {})) }); ouvrirAtelier(); },
  deconnexion: async () => { await api('deconnexion', {}); ouvrirPorte(); },
  interrompre: () => api('interrompre', {}),
  nouvelle: () => { ouvrir('Nouvelle conversation', '<p>Camille repart sans cet échange. Tes mandats et leurs fichiers restent en place.</p><div class="actions ecart"><button class="primary" data-action="nouvelle-oui">Commencer</button><button data-action="fermer">Annuler</button></div>'); },
  'nouvelle-oui': async () => { await api('conversation/nouvelle', {}); fermer(); },
  arreter: () => ouvrir(`Arrêter ${detail.titre}`, '<p>Le mandat est bloqué tout de suite. Il faudra ta signature pour le reprendre.</p><form id="arret" class="ecart"><textarea id="arret-motif" required placeholder="Motif de l’arrêt" aria-label="Motif de l’arrêt"></textarea><div class="actions ecart"><button class="danger">Arrêter le mandat</button><button type="button" data-action="fermer">Annuler</button></div></form>'),
  presenter: () => api('message', { texte: `Présente-moi la signature de l'étape en cours du mandat ${detail.id}.` }),
  signer: async (b) => { const id = b.closest('.demande').dataset.demande; await api('demande/signer', { id, signature: await signer(await api('demande/defi', { id })) }); aviser('Signé.'); },
  motif: (b) => { const f = b.closest('.demande').querySelector('.refus'); f.classList.toggle('hidden'); f.querySelector('textarea').focus(); },
};
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
  if (d.page) { page = d.page; for (const p of ['mandat', 'equipe', 'dossier', 'studio', 'journal', 'ajouts']) $(`page-${p}`).classList.toggle('hidden', p !== page); document.querySelectorAll('.nav button').forEach((x) => x.setAttribute('aria-current', x.dataset.page === page ? 'page' : 'false')); if (page === 'ajouts') essayer(chargerAjouts); afficher(); }
  else if (d.etape !== undefined) { vue = Number(d.etape) === detail.etape ? null : Number(d.etape); afficher(); }
  else if (d.fichier) essayer(() => ouvrirFichier(b.closest('.demande')?.dataset.mandat || choisi, d.fichier), b);
  else if (d.installer) essayer(() => examiner({ type: 'plugin-ajouter', id: d.installer }), b);
  else if (d.retirerSkill) essayer(() => examiner({ type: 'skill-retirer', nom: d.retirerSkill }), b);
  else if (d.retirerPlugin) essayer(() => examiner({ type: 'plugin-retirer', id: d.retirerPlugin }), b);
  else if (ACTIONS[d.action]) essayer(async () => ACTIONS[d.action](b), b);
});
document.addEventListener('change', (ev) => {
  if (ev.target.id === 'mandat-choix') { choisi = ev.target.value; vue = null; detail = null; revisionLue = ''; recevoir(); }
  if (ev.target.classList.contains('relu')) ev.target.closest('.demande').querySelector('[data-action=signer]').disabled = !ev.target.checked;
});
$('filtre').addEventListener('input', afficherAjouts);
$('message').addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) $('ecrire').requestSubmit(); });
document.addEventListener('keydown', (ev) => {
  if ($('voile').classList.contains('hidden')) return;
  if (ev.key === 'Escape') fermer();
  if (ev.key === 'Tab') { const n = [...$('voile').querySelectorAll('button:not(:disabled),input,textarea')]; if (ev.shiftKey && document.activeElement === n[0]) { ev.preventDefault(); n.at(-1).focus(); } else if (!ev.shiftKey && document.activeElement === n.at(-1)) { ev.preventDefault(); n[0].focus(); } }
});
const FORMULAIRES = {
  ecrire: async () => { const t = $('message').value.trim(); if (!t) return; await api('message', { texte: t }); $('message').value = ''; $('fil').scrollTop = $('fil').scrollHeight; },
  arret: async () => { const r = await api('arreter', { id: detail.id, motif: $('arret-motif').value }); fermer(); aviser(r.message); },
  'nouvel-appareil': async () => { const code = await enregistrer($('nom-appareil').value.trim()); $('code').innerHTML = `<div class="inset"><h4>Dernier pas, dans la console du serveur</h4><p>Colle cette commande, puis reviens te connecter :</p><p class="code">squad-appareil accepter ${esc(code)}</p><button class="ecart" data-action="reessayer">C’est fait</button></div>`; },
  'skill-fichier': async () => {
    const f = $('fichier').files[0]; if (!f) throw Error('Choisis un fichier.'); if (f.size > 20e6) throw Error('Fichier trop gros : 20 Mo au plus.');
    const contenu = await new Promise((ok, non) => { const l = new FileReader(); l.onload = () => ok(l.result.split(',')[1] ?? ''); l.onerror = () => non(Error('Fichier illisible.')); l.readAsDataURL(f); });
    await examiner({ type: 'skill-ajouter', nomFichier: f.name, contenu });
  },
  'plugin-recherche': async () => {
    const t = $('mots').value.trim(); if (/^\S+@\S+$/.test(t)) return examiner({ type: 'plugin-ajouter', id: t });
    const { resultats } = await api(`ajouts/chercher?mots=${encodeURIComponent(t)}`);
    poser('resultats', resultats.map((p) => `<li><div><b>${esc(p.id)}</b><br><small>${esc(p.description)}</small></div><button data-installer="${esc(p.id)}">Examiner</button></li>`).join('') || '<li class="muted">Aucun plugin trouvé. Ajoute son catalogue plus bas, ou écris nom@catalogue.</li>');
  },
  catalogue: () => examiner({ type: 'catalogue-ajouter', source: $('source').value.trim() }),
};
document.addEventListener('submit', (ev) => {
  ev.preventDefault(); const f = ev.target, b = f.querySelector('button:not([type=button])'), carte = f.closest('.demande');
  if (f.classList.contains('refus')) essayer(() => api('demande/refuser', { id: carte.dataset.demande, motif: f.querySelector('textarea').value }), b);
  else if (f.classList.contains('reponses')) essayer(() => {
    const reponses = {};
    for (const q of f.querySelectorAll('fieldset')) { const x = [...q.querySelectorAll('input:checked')].map((i) => i.value), libre = q.querySelector('input[type=text]').value.trim(); if (libre) x.push(libre); if (!x.length) throw Error(`Réponds à : ${q.dataset.question}`); reponses[q.dataset.question] = x.join(', '); }
    return api('demande/repondre', { id: carte.dataset.demande, reponses });
  }, b);
  else if (FORMULAIRES[f.id]) essayer(FORMULAIRES[f.id], b);
});
ouvrirPorte();
