# SquadAI Z12 — Architecture collaborative, SOP et plan directeur V2

**Date : 1er janvier 2027 · Auteur du projet : Z12 · Statut : prototype local à valider**

**Domaine réservé pour le futur : `squadai.z12.agency`. Aucun déploiement demandé ou autorisé à ce stade.**

## 1. Décision de conception

SquadAI est l'atelier d'une entreprise composée de spécialistes IA, et non une conversation qui simule des tâches terminées. Zakaria reste le décideur. Le rôle **CEO** reçoit les mandats, organise le travail, crée les passations et rend les décisions visibles. Le CEO n'a ni prénom, ni genre, ni avatar humain. Il ne se substitue pas aux spécialistes.

### Ce que le prototype initial a révélé

| Constat lors de l'essai de Zakaria | Cause / conséquence | Exigence V2 |
|---|---|---|
| Diagnostic, Fiche et Bilan annoncent une validation, mais son bouton reste invisible | L'étape réellement active et l'étape affichée sont confondues au niveau de la présentation | Séparer état d'exécution et sélection. Suivi automatique par défaut; alerte globale persistante |
| Parcours terminé, aucun résultat concret | Tâches et compteurs sont affichés sans artefacts | Chaque étape possède un rapport, ses entrées, une conclusion, une passation |
| Agent affiché par prénom uniquement | Impossible de situer sa compétence et la contribution attendue | Fonction + nom secondaire + tâche + livrable + état d'activité |
| Approuver ou réviser sans contenu | La décision ne porte sur aucune version de document | Approbation d'une version précise, discussion et révision avant décision |
| Texte de saisie noir sur bleu pétrole | Contraste insuffisant | Texte blanc explicite, placeholder clair, focus menthe, contrôles responsive |

**Choix majeur :** conserver le moteur de contrôle Node déjà présent dans le dépôt; construire une interface d'atelier autour de lui. Ne pas remplacer ce moteur par un automate graphique. La V2 interactive livrée est une maquette fonctionnelle autonome, séparée du moteur réel. Elle a pour objectif de valider le contrat d'interaction et les états avant l'intégration.

### Livré dans cette itération

- Prototype HTML autonome, sans services externes, reprenant bleu pétrole/noir/blanc/menthe.
- Parcours de sept étapes pour un mandat d'automatisation fictif; rapports structurés, hypothèses financières recalculables, contrôles déterministes d'une mini-règle de routage, versions, décisions, questions et export Markdown.
- Atelier manuel pour une demande différente de l'exemple, sans contenu inventé. Toute révision libre de texte bascule en rédaction manuelle; les gabarits fictifs ne sont pas capables de comprendre ni d'appliquer cette nouvelle instruction.
- Tests unitaires du modèle local. Le prototype ne constitue ni un serveur, ni un agent IA autonome, ni un système d'authentification, ni un coffre à secrets.
- Les workflows réels pour application, formation et Brief IA restent définis dans le projet initial; leur intégration graphique viendra dans la phase suivante.

## 2. L'expérience de travail

```mermaid
flowchart LR
    U[Zakaria : objectif et décisions] --> C[CEO : qualification et plan]
    C --> W[Atelier du mandat]
    W --> A[Spécialiste responsable]
    A --> R[Rapport versionné]
    R --> V[Contrôles et examen]
    V -->|Réviser| A
    V -->|Accepter| H[Passation validée]
    H -->|Étape suivante| W
    H -->|Dernière étape| F[Dossier final]
    U <-->|Questions, alternatives, décisions| W
```

### Pages

| Page | Contenu et interaction |
|---|---|
| Mandat | Dialogue CEO compact, parcours horizontal cliquable sous l'en-tête, aire de production, rapport et décision, agents réellement actifs ou en attente, journal récent |
| Équipe | 11 fiches de poste; fonction, mission, tâches, livrables, limites, affectations, disponibilité, compétences liées, historique des mandats |
| Livrables | Documents par étape, origine, version, validation, dépendances, téléchargement, comparaison et dossier consolidé |
| Journal | Événements d'exécution, délégation, refus, erreurs, décisions, horodatage, auteur et référence d'artefact |
| Portefeuille (à développer) | Plusieurs mandats, priorités, demandes d'approbation intermandats, temps et coûts; aucune fuite entre clients |
| Paramètres (à développer) | Modèles, fournisseurs, accès, budgets, compétences, versions des prompts, conservation, sécurité; réservés à l'administrateur |

### Règles d'interface

- L'état **réel** d'exécution est déterminé par le moteur. L'étape **consultée** appartient à l'interface. Cliquer sur une étape n'est jamais une commande d'exécution.
- Sur une étape future, afficher le plan et les entrées attendues, pas un rapport inventé ni un agent déclaré en cours.
- Par défaut, suivre l'étape active. Si Zakaria consulte volontairement une autre étape, conserver sa sélection et afficher un bouton de retour à l'activité.
- Les demandes de validation sont visibles globalement, même dans les pages Équipe et Livrables.
- Expliciter le statut : assigné, planifié, en exécution, bloqué, rendu, en contrôle, à approuver, accepté, périmé, annulé. Un agent en attente d'une décision n'est pas en train d'exécuter.
- Un rapport possède sa propre zone de discussion. Une question ne déclenche pas silencieusement une révision ou un effet externe.
- Un rapport doit pouvoir être comparé, téléchargé et relié à ses sources. Ne pas exposer le raisonnement interne privé des modèles : présenter les motifs professionnels vérifiables, les hypothèses, les calculs, les sources, les limites et les alternatives.
- La maquette contient une seule mission locale. On exporte avant de remplacer le mandat. Ne pas saisir de données sensibles : le stockage navigateur n'est pas chiffré par l'application.

## 3. Organigramme et contrats de poste

| Poste | Responsabilité et tâches | Livrable principal | Limite |
|---|---|---|---|
| **CEO** | Qualifie l'objectif; choisit la chaîne; attribue les tâches; coordonne les décisions, dépendances et passations | Plan, état, synthèse, dossier final | Ne produit pas ou n'approuve pas à la place des spécialistes et du décideur |
| Victor — Offres et ventes | Besoin, périmètre, segmentation, valeur, proposition, préparation de la vente | Cadrage et offre chiffrée | Aucun engagement de prix ou envoi sans autorisation |
| Clara — Opérations, BI et formation | Cartographie, pertes, mesure de référence, KPI, mesure finale, formation | Diagnostic, mesures sourcées, tableau de bord, support | Ne fabrique pas de chiffres; sépare origine mesurée/fournie/estimée |
| Inès — Rentabilité et relation client | Estimation, coûts complets, marge, prix plancher, suivi des résultats, réception et fidélisation | Fiche financière, alternatives, bilan | Aucun tarif ou engagement client modifié sans accord |
| Iris — Veille et analyse | Qualification et vérification des sources, veille utile, priorisation | Brief sourcé et recommandations | Identifie rumeurs et incertitudes |
| Léo — Studio vidéo et image | Script, storyboard, fabrication média, montage et formats | Livrables média et sources | Droits et budget à contrôler |
| Maya — Contenu et réseaux | Déclinaisons, calendrier, diffusion préparée, mesure d'impact | Brouillons et calendrier | Pas de publication sans accord |
| Nadia — Automatisation et agents | Contrats, workflows, erreurs, tests de réglage, entretien | Workflow testé et guide | Pas de mise en production |
| Sam — Applications et sites | Spécification, interface, développement, tests, dépôt | Code, application et tests | Revue humaine renforcée pour paiements et données |
| Hugo — Infrastructure et sécurité | Inventaire, accès, sauvegardes, observabilité et retour arrière | Plans, alertes et preuves de récupération | Production interdite sans action autorisée |
| Otto — Qualité et choix des modèles | Cas réservés, critères indépendants, reproductibilité, verdict, comparaison modèles | Verdict, preuves, corrections attendues | Séparation producteur/contrôleur |

Les 39 skills d'origine restent sous leur responsabilité existante. Le nom technique historique `camille` du moteur CLI est conservé temporairement pour la compatibilité; migration contrôlée vers `ceo` lors de l'intégration, avec correspondance des identifiants des anciens mandats. L'interface affiche exclusivement CEO. Les dix compétences Z12 plus récentes doivent être rapprochées du registre privé des compétences, avec versions, empreintes, habilitations, résultats de tests et responsables; elles ne sont pas supposées disponibles au runtime parce qu'elles existent dans ChatGPT. Aucun contenu privé de skill n'est copié dans un dépôt public.

Les lacunes déjà recensées (diagnostic BI formalisé, fiscalité/comptabilité, contrats, conformité, support et cybersécurité avancée, acquisition/SEO) sont des compétences à approfondir **après preuve du besoin**, plutôt que créer des postes supplémentaires immédiatement. Les décisions qui exigent une qualification humaine sont escaladées.

## 4. Workflow d'automatisation : contrat de chaque étape

| Étape | Responsable et contributions | Entrées obligatoires | Sortie et décision |
|---|---|---|---|
| 1 Cadrage | Victor, CEO | Objectif, contexte, contraintes, données permises | Besoin, périmètre et exclusions, critères. **Zakaria valide** |
| 2 Diagnostic | Clara | Cadrage approuvé | Carte du processus, causes, mesures de référence, origines, alternatives. **Zakaria confirme** |
| 3 Fiche | Inès; Nadia/Sam, Hugo, Otto | Diagnostic approuvé, hypothèses | Estimation, fiche, budget, marge, autorisations, risques et critères réservés. **Zakaria arbitre** |
| 4 Réalisation | Nadia ou Sam | Périmètre, fiche et critères approuvés | Solution d'essai, guide, preuves de réglage; passage automatique seulement si contrôles requis réussissent |
| 5 Contrôle | Otto | Version de solution exacte + critères préparés avant réalisation | Verdict, preuves, défauts, limites, corrections attendues. Aucun défaut bloquant |
| 6 Mise en service | Hugo | Verdict valide, environnement et autorisations | Plan de service, permissions, alertes, restauration, retour arrière. **Autorisation distincte de Zakaria avant toute vraie action de production** |
| 7 Bilan | Inès; Clara pour les mesures | Toutes les pièces, coûts et mesure finale | Gain, marge, écarts aux cibles, limites, réception, suivi. **Zakaria valide la réception** |

Le prototype renforce la porte de validation de mise en service par rapport au parcours antérieur, sans autoriser un déploiement. En réel, l'accord sur le plan ne remplace pas l'autorisation précise d'exécution. Les contrôles existants du moteur sont conservés (sections, fichiers, 20 jours ouvrables/30 demandes, marge, cas de réglage, réserves, défauts, cinq preuves de service, mesure finale, coûts).

### Adaptations par mandat

Les parcours restent configurables dans `config/parcours.json`, sans obliger une formation ou une vidéo à traverser des étapes techniques inutiles :

- **Application** : Victor → Clara → Inès (Sam/Hugo/Otto) → Sam → Otto → Hugo → Inès.
- **Formation** : Victor → Inès → Clara → Otto → Inès; critères pédagogiques et acceptation du support.
- **Brief IA** : Iris → Inès → Léo → Otto → Maya → Inès; sources, coût média, qualité, autorisation de publication distincte.
- **Petite tâche** : un seul spécialiste avec contrôle proportionné; pas de chaîne complexe si aucun bénéfice démontré.

### Exemple de passation (structure, pas une autorisation réelle)

```json
{
  "mandate_id": "demo-001",
  "from_role": "clara",
  "to_role": "ines",
  "stage": "diagnostic",
  "input_versions": ["cadrage-v1"],
  "artifact_versions": ["diagnostic-v2", "mesures-depart-v1"],
  "decision_ref": "decision-003",
  "facts": [{"value": 120, "unit": "demandes/mois", "origin": "synthetique"}],
  "open_questions": ["Confirmer la source et la période réelles"],
  "scope": "test",
  "next_task": "Chiffrer les options, le coût et les risques",
  "allowed_actions": [],
  "acceptance": ["Estimation détaillée", "Marge et hypothèses explicites"]
}
```

## 5. Architecture technique cible (non déployée)

```mermaid
flowchart TB
  B[Frontend responsive : Next.js / TypeScript] -->|API authentifiée| G[Passerelle API locale]
  G -->|Commandes validées| E[Moteur métier Node existant]
  E --> DB[Registre des mandats et versions]
  E --> Q[File de tâches et verrous]
  Q --> O[CEO : planification bornée]
  O --> R[Adaptateur runtime IA]
  R --> S[Spécialistes et outils autorisés]
  S -->|Artefact candidat| E
  E --> V[Contrôle Otto / tests indépendants]
  V --> E
  E -->|Événements SSE| G
  G --> B
  DB --> F[Artefacts privés et sauvegardes]
```

**Choix technique progressif.** Next.js/TypeScript et un serveur Node/TypeScript local sont une proposition cohérente avec l'écosystème Z12; conserver le moteur Node existant comme source de vérité. Ne pas introduire n8n, Redis, Postgres, plusieurs microservices ou une plateforme externe tant qu'un premier bridge local suffit. Pour la future version multi-mandats : PostgreSQL, file durable transactionnelle (outbox) puis Redis seulement si débit/latence le justifie. Artefacts stockés dans un espace privé isolé de la base. Aucune source de vérité concurrente entre interface, CLI et agent.

**Adaptateur IA.** Interface commune `run(task, context, capabilities, budget, deadline)` → flux d'événements + résultat structuré, artefacts, citations, métriques et raisons publiques d'échec. Réutiliser d'abord le runtime Claude Code autorisé si disponible (vérifier réellement connexion, licences, coûts, jetons et interaction). Un adaptateur OpenRouter/OmniRoute compatible peut être évalué ensuite, uniquement après validation de ses accès et de son budget. Aucune clé dans le navigateur ni recours implicite à une API payante. Comparaison de coût complet, qualité, temps, reprises et sécurité sur un jeu de cas indépendant. Les outils externes sont fermés par défaut.

**Migration local-first.** Une API locale en lecture seule peut d'abord projeter `mandats/<id>` et le journal existants; ne jamais interpréter une sortie de texte libre comme une signature. Ensuite : unique processus autorisé à écrire, file de commandes sérialisée et verrou par mandat, journal atomique, protection contre rejouement. Avant un accès simultané réel, vérifier la durabilité crash-safe; les fichiers actuels ne sont pas supposés transactionnels. Le prototype stocke uniquement son propre état local, sans synchroniser, modifier ou prétendre représenter ces dossiers réels.

### Données et identifiants

| Entité | Champs principaux |
|---|---|
| Workspace / rôle | tenant_id, actor_id, membership, permissions, agent_role, skill_version |
| Mandat | id, tenant_id, type, objectif, mode fictif/réel, version, état, étape active, budget, deadline, workflow_version |
| StageRun / Task | id, mandate_id, stage_id, attempt, dependencies, owner, status, lease, deadline, cost_limit, acceptance |
| Artifact / ArtifactVersion | id, version, author, stage_run_id, kind, private_uri, sha256, source_refs, input_versions, validation_status |
| Decision | id, human_actor, action, target_version, digest, expected_revision, scope, expires_at, reason, date |
| Thread / Message | id, mandate_id, stage_run_id, artifact_version_id, actor, contenu, date, état/question résolue |
| Event / CostEntry | sequence, event_type, actor, command_id, reference, horodatage, tokens, coût, devise, origine |
| Authorization | portée, identités, outils, actions, environnement, destinataires, expiration, plafond, révocation |

Toutes les références de dépendance pointent vers une version immuable. Les contenus et pièces sensibles sont séparés des métadonnées et exclus du journal public. L'interface ne décide jamais du statut; elle présente les événements confirmés.

### API cible

| Route | Sémantique |
|---|---|
| GET /mandates, GET /mandates/:id | Liste autorisée et projection de l'état |
| POST /mandates | Création avec objectif, limites, type et mode |
| GET /mandates/:id/events | SSE avec séquence, reconnexion et rattrapage |
| GET /artifacts/:id/versions/:v | Lecture autorisée et téléchargement de pièce exacte |
| POST /mandates/:id/questions | Question, réponse sourcée et état ouvert/résolu |
| POST /mandates/:id/decisions | Révision attendue, digest exact, auteur humain vérifié et motif |
| POST /mandates/:id/revisions | Créer un nouvel essai et invalider les dépendances |
| POST /mandates/:id/pause, /resume, /stop | Interruption coopérative; effets déjà exécutés signalés |
| GET /team, GET /mandates/:id/assignments | Fiches et affectations réelles avec heartbeat |
| GET /mandates/:id/dossier | Dossier des pièces, décisions, preuves et coûts |

Les commandes mutantes requièrent une clé d'idempotence et une version attendue; conflit = rejet et relecture. Chaque autorisation est vérifiée côté serveur au moment de l'effet réel.

## 6. SOP V2 : dialogue, EVV et reprise

1. **Ouvrir :** Zakaria formule l'objectif. CEO confirme la reformulation, le résultat utile, les inconnues réellement bloquantes, le périmètre, les contraintes et l'équipe assignée.
2. **Planifier :** une tâche = responsable, échéance, budget, entrées, livrable et preuve attendue. Paralléliser seulement les contributions indépendantes.
3. **Exécuter :** spécialiste reçoit les versions approuvées et les outils autorisés. Aucun champ fictif présenté comme fait. Écrire dans une zone de brouillon isolée.
4. **Vérifier :** contrôler schéma, sections, références de versions, chiffres et calculs, couverture, limites, droits et preuve de test; séparément par Otto lorsque requis.
5. **Présenter :** rapport + conclusion + passation + points ouverts. Afficher les sources, hypothèses et conséquences de chaque alternative. Préparer la décision, ne pas la simuler.
6. **Collaborer :** question, clarification, information supplémentaire, demande de solution alternative, révision. L'agent justifie la recommandation par des éléments vérifiables. Si l'utilisateur modifie une hypothèse, identifier les effets sur les étapes dépendantes avant reprise.
7. **Valider :** décision humaine liée à la version immuable; aucune validation si pièce absente, périmée ou non conforme. Un refus conserve l'historique. Une révision produit une nouvelle version; anciennes signatures des descendants invalidées, mais jamais effacées.
8. **Passer :** moteur applique la transition, CEO remet au prochain responsable le dossier approuvé. UI suit le moteur par défaut; consultation libre en parallèle.
9. **Interrompre/reprendre :** mettre en pause les nouvelles tâches, demander annulation coopérative, journaliser ce qui est terminé/en cours/à vérifier. Les effets externes déjà déclenchés ne peuvent être présumés annulés. Reprendre depuis la dernière preuve confirmée, avec les budgets et versions relus.
10. **Clore :** réception explicite, dossier exportable, résultats réels distingués des projections, coûts observés, anomalies ouvertes, responsabilités de support et suite. Un mandat fermé peut être en échec; le statut « fermé » ne prouve pas la réussite.

### Invariants à imposer au moteur

- aucune étape terminée sans artefact valide et preuve; aucune signature par un agent;
- un résultat et sa validation portent sur le même digest; après révision, aucun descendant ne consomme une entrée périmée;
- aucun effet externe non autorisé, doublon causé par rejeu ou dépassement de budget silencieux;
- arrêt après trois retours infructueux ou atteinte du budget/délai, décision d'escalade;
- contrôle indépendant de la production; pas d'agent déclaré actif sans tâche réelle et heartbeat;
- pas de mélange de tenants/projets, pas de droits élargis par un prompt ou par un fichier de connaissance;
- journaux et preuves conservés conformément à la politique de rétention définie par le propriétaire. Vérification juridique et sécurité avancée avant tout mandat réel sensible.

## 7. Plan directeur conservé, renforcé

| Phase (sans date imposée) | Travail et condition de sortie |
|---|---|
| 1 — Valider l'atelier et le vrai CEO | Essayer ce prototype avec Zakaria. Intégrer l'interface au moteur réel en local; lancer un vrai mandat fictif avec CEO et agents réellement disponibles. Rapports complets, refus, révision, arrêt, reprise, passation, dossier et absence de fausse signature démontrés. |
| 2 — Décisions pilote | Fixer un processus et canal, données, budget, taux, prix fictif, marge, conservation, date de fin et critères. Aucun champ bloquant indéfini. |
| 3 — Contrôle initial | Hugo inventorie l'environnement, vérifie la restauration et les accès. Phase parallèle à 2, sans déploiement. Preuves de contrôle et autorisation confirmées. |
| 4 — Pilote interne | Mesure initiale 20 jours ouvrables/30 demandes minimum, réalisation isolée, contrôle indépendant, mise en service **seulement après autorisation spécifique**, 30 jours d'observation. Comparaison sur périmètre comparable. |
| 5 — Premier client payant | Offre, contrat et réception signés, coûts réels, marge cible, support et protection des données. |
| 6 — Extension maîtrisée | Valider Sam, Iris, Léo, Maya sur des missions d'essai; enrichir compétences à partir des résultats; benchmark monologue vs multi-agents; portefeuille, modèles, rétention et infrastructure seulement si utiles. |

### Ordre de réalisation technique à l'intérieur de la phase 1

- **1A (cette livraison) :** prototype collaboratif, état navigation/exécution indépendant, pièces lisibles, alertes, versions, équipe, dossier.
- **1B :** mettre à jour contrat CEO et alias CLI; API locale en lecture, adapter les parcours existants, afficher les pièces réelles et événements; tests de contrat (pas de changement de comportement CLI).
- **1C :** commandes d'écriture authentifiées, approbations liées au digest, révision des dépendances, persistance et reprise, gestion des coûts et permissions.
- **1D :** runtime IA réellement connecté, orchestration bornée, sorties structurées, conversations avec les spécialistes, tests indépendants préservés, aucune activité fictive.
- **1E :** recette complète avec Zakaria, responsive, accessibilité, tests réseau/perte de session, export réel, sauvegarde/reprise, défauts bloquants résolus. Autoriser ensuite phases 2/3.

## 8. Grille de réception 9,5+

Objectif de conception : **9,5/10 minimum**, non une note acquise. Noter seulement sur preuves. Les axes non testés sont « non évalués »; aucune note globale avant couverture complète. Aucun défaut bloquant et aucun axe inférieur à 9.

| Axe | Poids | Preuves minimales |
|---|---:|---|
| Fiabilité métier | 25 % | Transitions et versions, refus, défauts, concurrence, idempotence, crash/reprise |
| Collaboration et livrables | 20 % | Rapports utiles et sourcés, accès à chaque étape, dialogue pertinent, révision et dossier final |
| Qualité des agents | 20 % | Benchmarks réels indépendants par rôle; exactitude, respect des contrats, escalade et tests réservés |
| Sécurité et exploitation | 20 % | Auth, contrôle des accès par tenant, restauration, secrets, budget, blocage des actions externes |
| Valeur opérationnelle | 15 % | Mesures pilote réelles et marge, satisfaction, coût/temps/qualité comparés au travail de référence |

**Recette fonctionnelle prioritaire :** validation visible en Diagnostic, Fiche et Bilan avec l'utilisateur sur une autre étape; aucune signature sans rapport; retour au live; futur sans faux résultat; révision d'une pièce antérieure; conservation versions et invalidation; question et alternatives; pause/reprise; export dossier; contraste et mobile. Le jeu d'essai local ne remplace pas le test de l'environnement réel.

## 9. Livrables et état actuel

- `SquadAI-v2.html` : prototype fonctionnel autonome. Ouvrir dans un navigateur. Charger le mandat d'essai, confier, lire le rapport, confirmer sa lecture et approuver. Les étapes Réalisation/Contrôle passent après vérification locale du jeu d'essai; Mise en service demande une décision de plan seulement.
- Un seul onglet modifie le mandat à la fois; les autres affichent son avancement et peuvent reprendre la main. Un rapport rempli de « à compléter » est refusé; ce contrôle repère le remplissage évident, il ne juge pas la qualité du contenu.
- `test-engine.cjs` : tests unitaires du modèle de données local et des transitions. Exécuter `node --test test-engine.cjs`.
- `browser-check.cjs` : scénario Playwright pour recette navigateur (nécessite Playwright et Chromium fonctionnels). Exécuter `node browser-check.cjs`, ou définir `CHROMIUM_PATH` si nécessaire. Son exécution doit être attestée, pas présumée.
- Aucun serveur IA, API distante, n8n réel, donnée client, dépense, déploiement ou score global certifié dans cette livraison.

**Décision suivante :** valider l'atelier et les contrats d'interaction avec Zakaria. Ensuite intégrer le moteur Node existant, en local et progressivement, avant le pilote. Ne pas fusionner des modifications incompatibles ni déployer sans les validations prévues.
