# SquadAI

L’équipe d’employés IA de Z12 : onze postes, des règles de passage entre eux et un mandat pilote pour prouver que l’ensemble fonctionne.

> **État au 1er janvier 2027 : prêt à essayer.** L’orchestratrice, les dix spécialistes et le moteur de contrôle sont en place. Un mandat fictif a été mené du cadrage au bilan. Aucun mandat réel n’a commencé et aucun outil externe n’est ouvert.

## Démarrer

Il faut [Claude Code](https://code.claude.com/docs) et [Node.js](https://nodejs.org) 22.13 ou plus récent. Rien d’autre à installer.

```
git clone https://github.com/zakibelm/SquadAI.git
cd SquadAI
node --test
claude --agent camille
```

La conversation s’ouvre avec Camille. Dis-lui ce que tu veux, par exemple : « Ouvre un mandat fictif pour suivre les demandes que Z12 reçoit. » Suis ensuite le [SOP](docs/sop.md), étape par étape.

## Le principe

Z12 ne démarre pas avec onze agents, mais avec trois. Pour un mandat d’automatisation, **Victor** vend, **Nadia** réalise et **Otto** contrôle. Les autres postes interviennent à la demande, Camille orchestre et Zaki approuve.

| Pôle | Poste | Rôle |
| --- | --- | --- |
| Coordination | **Camille** | Orchestratrice : cadre, confie, vérifie, assemble |
| Clients | **Victor** (noyau) | Offres et ventes |
| Clients | Clara | Opérations, BI et formation |
| Clients | Inès | Rentabilité et relation client |
| Média | Iris | Veille et analyse |
| Média | Léo | Studio vidéo et image |
| Média | Maya | Contenu et réseaux |
| Technique | **Nadia** (noyau) | Automatisation et agents |
| Technique | Sam | Applications et sites |
| Technique | Hugo | Infrastructure et sécurité |
| Qualité | **Otto** (noyau) | Contrôle et choix des modèles |

## Comment un mandat avance

```mermaid
flowchart LR
  A["Cadrage<br/>Victor"] --> B["Diagnostic<br/>Clara"] --> C["Coût et fiche<br/>Inès"] --> D["Réalisation<br/>Nadia"] --> E["Contrôle<br/>Otto"] --> F["Mise en service<br/>Hugo"] --> G["Bilan<br/>Inès"]
  E -. défaut à corriger .-> D
```

- **Un passage est refusé si la preuve manque.** Chaque étape a une entrée, une sortie et un critère d’acceptation.
- **Celui qui produit ne valide pas son propre travail.** Otto garde des cas de test que Nadia ne voit pas.
- **Les autorisations se donnent par mandat**, avec un budget, des actions permises et une date de fin.
- **La marge compte tous les coûts directs, une seule fois.**

## Ce que contient le dépôt

| Élément | Rôle |
| --- | --- |
| `.claude/agents/` | Une fiche par poste : méthode, livrables, limites, outils |
| `CLAUDE.md` | Règles communes à toute l’équipe |
| `z12.mjs` et `moteur/` | Registre des mandats, contrôle des preuves, essais, marge, garde-fous |
| `config/parcours.json` | Étapes et preuves exigées pour chaque type de mandat |
| `tests/` | Essais du moteur et des garde-fous |
| `mandats/` et `coffre/` | Données de travail, gardées sur l’ordinateur et jamais publiées |

## Documentation

| Document | Contenu |
| --- | --- |
| [SOP : mener un mandat](docs/sop.md) | Marche à suivre, de l’ouverture au bilan, avec les refus, les blocages et les incidents |
| [L’atelier](docs/atelier.md) | Travailler dans le navigateur avec Claude Code derrière : signer, ajouter un skill, installer |
| [Architecture](docs/architecture.md) | Composants, trajet d’une étape, données, protections, limites et choix techniques |
| [Plan](docs/plan.md) | Les six prochaines phases, leurs responsables et leurs critères de sortie |
| [Mode d’emploi](docs/utilisation.md) | Parler à Camille, approuver, ouvrir un outil, installer les skills, limites |
| [Essai du 1er janvier 2027](docs/essai-2027-01-01.md) | Mandat fictif mené de bout en bout : ce qu’il prouve et ne prouve pas |
| [Équipe et fiches de poste](docs/equipe.md) | Organigramme, rôle, livrables, skills et limites de chaque poste, ordre d’activation |
| [Fonctionnement](docs/fonctionnement.md) | Passages entre postes, preuves exigées, autorisations, rentabilité, règles communes |
| [Mandat pilote](docs/pilote.md) | Mesures, cibles proposées et brouillon de la fiche de mandat |
| [Registre des skills](docs/registre-skills.md) | Les 39 skills, leur responsable, leur empreinte et leur statut |

## Prochaines étapes

Mener un premier mandat fictif avec Camille sur l’ordinateur de Zaki. L’interface en ligne est décrite dans [L’atelier](docs/atelier.md). La suite, jusqu’au premier client payant, est dans le [plan](docs/plan.md).

Le skill de diagnostic des opérations, propre à Z12, reste à créer.

## Skills

Les 39 skills sont des synthèses de vidéos de créateurs tiers. Le registre les décrit, mais leurs fichiers ne sont pas dans ce dépôt. Ils s’installent localement avec `node z12.mjs skills installer <dossier>`, qui vérifie chaque empreinte.
