# SquadAI

L’équipe d’employés IA de Z12 : onze postes, des règles de passage entre eux et un mandat pilote pour prouver que l’ensemble fonctionne.

> **État au 1er janvier 2027 : conception.** Ce dépôt contient de la documentation, sans code à installer. Aucun agent n’est encore créé, aucun skill n’a de test prouvé et le pilote n’a pas commencé.

## Le principe

Z12 ne démarre pas avec onze agents, mais avec trois. Pour un mandat d’automatisation, **Victor** vend, **Nadia** réalise et **Otto** contrôle. Les autres postes interviennent à la demande, et Zaki coordonne et approuve.

| Pôle | Poste | Rôle |
| --- | --- | --- |
| Coordination | Camille | Futur orchestrateur, rôle tenu par Zaki au départ |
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

## Documentation

| Document | Contenu |
| --- | --- |
| [Équipe et fiches de poste](docs/equipe.md) | Organigramme, rôle, livrables, skills et limites de chaque poste, ordre d’activation |
| [Fonctionnement](docs/fonctionnement.md) | Passages entre postes, preuves exigées, autorisations, rentabilité, règles communes |
| [Mandat pilote](docs/pilote.md) | Mesures, cibles proposées et brouillon de la fiche de mandat |
| [Registre des skills](docs/registre-skills.md) | Les 39 skills, leur responsable, leur empreinte et leur statut |

## Prochaines étapes

1. Fixer les valeurs manquantes de la [fiche du mandat pilote](docs/pilote.md) et l’approuver.
2. Faire le contrôle initial de l’infrastructure.
3. Tester les premiers skills du pilote : nate-n8n-agents et evals-fiabilite-ia.
4. Mener le pilote à l’interne, puis un premier mandat avec un client payant.

Le skill de diagnostic des opérations, propre à Z12, reste à créer.

## Skills

Les 39 skills sont des synthèses de vidéos de créateurs tiers. Le registre les décrit, mais leurs fichiers ne sont pas dans ce dépôt.
