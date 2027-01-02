# Architecture de Squad

[← Retour au README](../README.md)

Version 1.0, 1er janvier 2027. Cette page décrit ce qui est construit. Les règles de travail sont dans [Fonctionnement](fonctionnement.md), la marche à suivre dans le [SOP](sop.md).

## Vue d’ensemble

```mermaid
flowchart TB
  Z["Zaki<br/>demande, approuve, arrête"] <--> C["Camille<br/>seule orchestratrice"]
  C --> S["Dix spécialistes<br/>un poste par tâche"]
  C --> G{"Garde-fou<br/>avant chaque outil"}
  S --> G
  G -- permis --> M["Moteur z12.mjs<br/>étapes, preuves, essais, marge"]
  G -- permis --> F["Fichiers du poste<br/>mandats/"]
  G -- si la fiche le permet --> X["Outils externes<br/>fermés aujourd’hui"]
  G -- décision --> W["Fenêtre de permission<br/>signature de Zaki"]
  W --> M
  M --> R[("Registre et journal<br/>mandats/")]
  M --> K[("Cas réservés d’Otto<br/>coffre/")]
```

L’idée centrale : **les agents travaillent, le moteur décide si la preuve suffit, Zaki signe.** Un agent ne peut pas déclarer lui-même qu’une étape est réussie.

## Les composants

| Composant | Où | Rôle |
| --- | --- | --- |
| Orchestratrice | `.claude/agents/camille.md` | Choisit la réponse la plus légère, confie, vérifie, demande les signatures |
| Spécialistes | `.claude/agents/*.md` | Dix fiches : méthode, livrables, limites, outils, modèle |
| Règles communes | `CLAUDE.md` | Ce que tout poste respecte |
| Garde-fou | `moteur/garde.mjs`, `moteur/regles.mjs` | Accepte, refuse ou transmet à Zaki chaque appel d’outil |
| Registre et étapes | `moteur/mandat.mjs` | Passages, approbations, retours, blocages, défauts |
| Essais | `moteur/essais.mjs` | Joue les cas de réglage et les cas réservés sur la version livrée |
| Finance | `moteur/finance.mjs` | Coûts, marge, mesures avant et après |
| Skills | `moteur/skills.mjs`, `config/skills.json` | Installe et vérifie les 39 skills par empreinte |
| Parcours | `config/parcours.json` | Étapes et preuves de chaque type de mandat |

Le moteur est écrit pour Node.js, sans dépendance à installer. Il fonctionne sous Windows et Linux, et ses tests passent sur les deux.

## Le trajet d’une étape

```mermaid
sequenceDiagram
  participant Z as Zaki
  participant C as Camille
  participant P as Poste
  participant M as Moteur
  C->>M: mission
  M-->>C: fichiers et preuves exigés
  C->>P: consigne autonome
  P-->>C: livrables et compte rendu
  C->>M: passer
  alt preuve manquante
    M-->>C: refus, avec la liste des manques
    C->>P: à corriger
  else preuves complètes
    M-->>C: étape prête
    C->>Z: résumé et fenêtre de permission
    Z->>M: signature
    M-->>C: étape suivante
  end
```

La signature est demandée seulement aux étapes qui l’exigent. Les autres passent dès que les preuves sont complètes.

## Où vivent les données

| Donnée | Emplacement | Publiée | Qui écrit |
| --- | --- | --- | --- |
| Code, fiches, documentation | Dépôt GitHub | Oui | Zaki, hors des mandats |
| État et journal d’un mandat | `mandats/<id>/` | Non | Le moteur seulement |
| Livrables et solution | `mandats/<id>/` | Non | Le poste responsable |
| Cas réservés | `coffre/<id>/` | Non | Otto seulement |
| Skills | `.claude/skills/` | Non | La commande d’installation |

Rien ne copie ces dossiers privés : la sauvegarde est à faire, comme l’indique le [SOP](sop.md).

## Les protections

- **Signature liée au contenu.** L’approbation garde l’empreinte des pièces. Une pièce modifiée ensuite bloque les passages suivants.
- **Producteur et contrôleur séparés.** Le réalisateur ne lit pas les cas réservés.
- **Deux clés pour un outil externe.** Il doit figurer dans la fiche du poste et dans la fiche de mandat approuvée.
- **Arrêt.** Un dépassement de budget ou un troisième retour bloque le mandat. Seul Zaki le reprend.
- **Essai isolé.** Le code des agents tourne avec les permissions de Node : ni registre, ni coffre, ni autre programme. Le module `node:sqlite` est coupé, car il échappe à ces permissions.
- **Registre scellé.** Chaque ligne du journal porte l’empreinte du registre. Une modification à la main bloque le mandat jusqu’à `sceller`, une décision de Zaki.
- **Lecture seule par défaut.** Un outil externe ouvert ne fait que lire sans demander. Toute action passe par Zaki.
- **Refus par défaut.** Si le garde-fou tombe en erreur, l’appel est bloqué.

## Les limites

- Ce n’est pas un bac à sable. Nadia, Sam et Hugo peuvent lancer un programme hors des essais, sous le mode de permission choisi par Zaki. Un tel programme a les droits de la session et pourrait réécrire le registre et son sceau : lis la commande avant d’accepter.
- L’isolement d’un essai ne coupe pas le réseau, et Node ne le garantit pas contre un code très hostile.
- Les garde-fous agissent seulement dans Claude Code. Une commande tapée dans un terminal n’y passe pas.
- Arrêter un mandat n’éteint pas un service déjà en ligne.
- L’usage des modèles n’est pas mesuré automatiquement : il se saisit comme un coût.
- L’équipe travaille quand une conversation est ouverte. Rien ne tourne en continu.

## Cible de déploiement

Adresse : `squadai.z12.agency`. L’interface reliée à Claude Code est décrite dans [L’atelier](atelier.md). Le tableau ci-dessous garde la cible d’origine : pour l’usage personnel de Zaki, son forfait remplace la clé API.

| Aujourd’hui, en local | Prévu, en ligne |
| --- | --- |
| Conversation dans un terminal | Interface web derrière un portail de connexion |
| Fenêtre de permission de Claude Code | Signature en ligne, réservée à Zaki |
| Claude Code avec l’abonnement | Service d’agents avec une clé API plafonnée |
| Dossiers sur l’ordinateur | Stockage durable et sauvegardé |

Le moteur, les parcours, les fiches des postes et les règles du garde-fou sont repris tels quels. Les décisions et les travaux à faire sont dans le [plan](plan.md#mise-en-ligne-prévue--squadaiz12agency).

## Choix faits, et quand les revoir

| Choix | Raison | À revoir si |
| --- | --- | --- |
| Claude Code comme plateforme | Agents, permissions et connecteurs déjà fournis, sans serveur | La mise en ligne prévue commence, ou l’équipe doit travailler sans conversation ouverte |
| Un seul orchestrateur | Un seul interlocuteur et un seul registre | Plusieurs personnes dirigent des mandats en même temps |
| Registre en fichiers | Simple, lisible, hors ligne | Deux ordinateurs doivent partager les mandats |
| Opus pour Camille et Otto, Sonnet pour les autres | Hypothèse de départ | Les comparaisons d’Otto montrent mieux ou moins cher |

Pour changer de plateforme, voir [Pourquoi Claude Code, et comment en changer](utilisation.md#pourquoi-claude-code-et-comment-en-changer).
