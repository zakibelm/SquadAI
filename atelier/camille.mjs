// Une conversation avec Camille : lance Claude Code tel quel, lui écrit et lit ses réponses.
// Ses demandes de permission arrivent par un canal privé entre les deux programmes. Rien n'est accepté ici tout seul.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';

const REPOS_MS = 30 * 60e3, MAX_MESSAGES = 400, MAX_ACTIVITE = 200;
const OPTIONS = ['-p', '--agent', 'camille', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--permission-mode', 'manual', '--permission-prompt-tool', 'stdio', '--strict-mcp-config'];
const court = (t, n = 160) => { const x = String(t ?? '').replace(/\s+/g, ' ').trim(); return x.length > n ? `${x.slice(0, n - 1)}…` : x; };

export class Camille extends EventEmitter {
  constructor({ claude, racine, env, dossier, connecteurs, reposMs = REPOS_MS }) {
    super();
    Object.assign(this, { claude, racine, env, connecteurs, reposMs, fichier: path.join(dossier, 'conversation.json') });
    this.processus = null; this.occupee = false; this.aRelancer = false;
    this.demandes = new Map(); this.postes = new Map(); this.activite = [];
    try { const d = JSON.parse(fs.readFileSync(this.fichier, 'utf8')); this.session = d.session ?? null; this.messages = d.messages ?? []; }
    catch { this.session = null; this.messages = []; }
  }

  etat() {
    return {
      occupee: this.occupee, demarree: Boolean(this.processus), messages: this.messages.slice(-120), activite: this.activite.slice(-80),
      postes: [...this.postes.values()],
      demandes: [...this.demandes.values()].map(({ id, outil, entree, raison, poste, date }) => ({ id, outil, entree, raison, poste, date })),
    };
  }

  #change() { this.emit('change'); }
  #sauver() {
    const tmp = `${this.fichier}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ session: this.session, messages: this.messages }), { mode: 0o600 });
    fs.renameSync(tmp, this.fichier);
  }
  noter(de, texte) {
    this.messages.push({ de, texte, date: new Date().toISOString() });
    this.messages.splice(0, Math.max(0, this.messages.length - MAX_MESSAGES));
    this.#sauver(); this.#change();
  }
  #agir(poste, texte) {
    this.activite.push({ poste, texte, date: new Date().toISOString() });
    this.activite.splice(0, Math.max(0, this.activite.length - MAX_ACTIVITE));
  }
  #ecrire(objet) { this.processus?.stdin.write(`${JSON.stringify(objet)}\n`); }

  envoyer(texte) {
    if (!this.processus) this.#demarrer();
    clearTimeout(this.repos);
    this.occupee = true;
    this.#ecrire({ type: 'user', message: { role: 'user', content: texte } });
    this.noter('zaki', texte);
  }

  #demarrer() {
    const [programme, ...avant] = [].concat(this.claude);
    // Seuls les connecteurs choisis par l'administrateur du serveur sont chargés. Le garde-fou décide ensuite de chaque usage.
    const connecteurs = this.connecteurs && fs.existsSync(this.connecteurs) ? [`--mcp-config=${this.connecteurs}`] : [];
    const p = spawn(programme, [...avant, ...OPTIONS, ...connecteurs, ...(this.session ? ['--resume', this.session] : [])], { cwd: this.racine, env: this.env, stdio: ['pipe', 'pipe', 'pipe'] });
    this.processus = p;
    let tampon = '', erreurs = '';
    p.stdout.setEncoding('utf8'); p.stderr.setEncoding('utf8');
    p.stdout.on('data', (d) => {
      tampon += d;
      for (let i; (i = tampon.indexOf('\n')) >= 0;) {
        const ligne = tampon.slice(0, i); tampon = tampon.slice(i + 1);
        let e; try { e = JSON.parse(ligne); } catch { continue; }
        if (this.processus === p) this.#recevoir(e);
      }
    });
    p.stderr.on('data', (d) => { erreurs = (erreurs + d).slice(-2000); });
    p.stdin.on('error', () => {});
    let fini = false;
    const fin = (motif) => {
      if (fini) return; fini = true;
      if (this.processus !== p) return;
      const travaillait = this.occupee || this.demandes.size;
      this.#vider();
      if (travaillait) this.noter('systeme', `Claude Code s'est arrêté pendant le travail${motif ? ` : ${court(motif, 400)}` : ''}. Écris à Camille pour reprendre.`);
      this.#change();
    };
    p.on('error', (e) => fin(e.code === 'ENOENT' ? 'programme introuvable sur le serveur' : e.message));
    p.on('close', () => fin(erreurs));
  }

  #vider() { this.processus = null; this.occupee = false; this.demandes.clear(); this.postes.clear(); clearTimeout(this.repos); }

  #recevoir(e) {
    if (e.session_id && e.session_id !== this.session && e.type === 'system' && e.subtype === 'init') { this.session = e.session_id; this.#sauver(); }
    const qui = e.parent_tool_use_id ? this.postes.get(e.parent_tool_use_id)?.poste ?? 'poste' : 'camille';
    if (e.type === 'assistant') {
      this.occupee = true;
      for (const b of e.message?.content ?? []) {
        if (b.type === 'text' && b.text.trim() && qui === 'camille') this.noter('camille', b.text);
        if (b.type === 'tool_use') this.#outil(qui, b);
      }
    } else if (e.type === 'user' && Array.isArray(e.message?.content)) {
      for (const b of e.message.content) if (b.type === 'tool_result' && !/async|background/i.test(e.tool_use_result?.status ?? '') && !e.tool_use_result?.isAsync) this.postes.delete(b.tool_use_id);
    } else if (e.type === 'system' && e.subtype === 'task_notification') {
      this.postes.delete(e.tool_use_id);
    } else if (e.type === 'control_request' && e.request?.subtype === 'can_use_tool') {
      const r = e.request;
      const poste = this.#posteDe(r);
      this.demandes.set(e.request_id, { id: e.request_id, outil: r.tool_name, entree: r.input ?? {}, raison: r.decision_reason ?? r.description ?? '', poste, date: new Date().toISOString() });
    } else if (e.type === 'control_request') {
      this.#ecrire({ type: 'control_response', response: { subtype: 'error', request_id: e.request_id, error: 'non pris en charge par l\'atelier' } });
    } else if (e.type === 'control_cancel_request') {
      this.demandes.delete(e.request_id);
    } else if (e.type === 'result') {
      this.occupee = false;
      if (e.is_error) {
        const t = court(e.result ?? e.errors?.join(' ') ?? e.subtype, 600);
        if (!this.messages.at(-1)?.texte.includes(t)) this.noter('systeme', `Claude Code signale une erreur : ${t}`);
      }
      this.#auRepos();
    } else return;
    this.#change();
  }

  #posteDe(r) {
    const a = r.agent_id && [...this.postes.values()].find((p) => p.agent === r.agent_id);
    return a?.poste ?? this.outils?.get(r.tool_use_id) ?? 'camille';
  }

  #outil(qui, b) {
    const i = b.input ?? {}, f = i.file_path ?? i.path ?? i.pattern;
    this.outils ??= new Map(); this.outils.set(b.id, qui);
    if (this.outils.size > 500) this.outils.delete(this.outils.keys().next().value);
    const fichier = f ? path.relative(this.racine, path.resolve(this.racine, f)) : '';
    if (b.name === 'Agent' || b.name === 'Task') {
      this.postes.set(b.id, { poste: i.subagent_type ?? 'poste', tache: court(i.description), depuis: new Date().toISOString() });
      this.#agir(qui, `confie à ${i.subagent_type ?? 'un poste'} : ${court(i.description)}`);
    } else if (['Write', 'Edit', 'MultiEdit'].includes(b.name)) this.#agir(qui, `écrit ${fichier}`);
    else if (['Read', 'Grep', 'Glob'].includes(b.name)) this.#agir(qui, `lit ${fichier}`);
    else if (['Bash', 'PowerShell'].includes(b.name)) this.#agir(qui, `lance ${court(i.command, 200)}`);
    else if (b.name === 'Skill') this.#agir(qui, `utilise le skill ${i.skill ?? ''}`);
    else if (b.name === 'AskUserQuestion') this.#agir(qui, 'te pose une question');
    else this.#agir(qui, `utilise ${b.name}`);
  }

  // Seul appelant : le serveur, après avoir vérifié la signature ou reçu un refus.
  repondre(id, reponse) {
    if (!this.demandes.delete(id)) return false;
    this.#ecrire({ type: 'control_response', response: { subtype: 'success', request_id: id, response: reponse } });
    this.#change();
    return true;
  }

  interrompre() {
    if (!this.processus) return;
    for (const id of [...this.demandes.keys()]) this.repondre(id, { behavior: 'deny', message: 'Zaki a interrompu le travail.', interrupt: true });
    this.#ecrire({ type: 'control_request', request_id: `atelier-${Date.now()}`, request: { subtype: 'interrupt' } });
    this.noter('systeme', 'Travail interrompu à ta demande.');
  }

  #auRepos() {
    clearTimeout(this.repos);
    if (this.aRelancer && !this.postes.size) return this.arreter();
    this.repos = setTimeout(() => { if (!this.occupee && !this.postes.size && !this.demandes.size) this.arreter(); }, this.reposMs);
    this.repos.unref();
  }

  // Les skills et plugins se chargent au démarrage : on relance dès que Camille a fini.
  relancer() { this.aRelancer = true; if (!this.processus) this.aRelancer = false; else if (!this.occupee && !this.postes.size && !this.demandes.size) this.arreter(); }

  arreter() {
    const p = this.processus; this.aRelancer = false;
    if (!p) return;
    this.#vider(); p.stdin.end();
    setTimeout(() => p.exitCode === null && p.kill(), 5000).unref();
    this.#change();
  }

  nouvelle() {
    this.arreter(); this.session = null; this.messages = []; this.activite = []; this.#sauver(); this.#change();
  }
}
