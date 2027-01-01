# Plan des prochaines étapes de Squad

[← Retour au README](../README.md)

Version 1.0, 1er janvier 2027. Le plan avance par preuves, pas par dates : une phase commence quand la précédente a rempli son critère de sortie.

## Où on en est

| Élément | État |
| --- | --- |
| Camille, dix spécialistes, moteur et garde-fous | Construits, tests réussis sous Windows et Linux |
| Mandat fictif complet | Mené avec des agents séparés, en simulant le rôle de Camille et de Zaki |
| Camille dans une vraie conversation | **Pas encore essayé** |
| Iris, Léo, Maya et Sam en situation | **Pas encore essayés** |
| Outils externes | Fermés |
| Mandat réel | Aucun |

## Les phases

```mermaid
flowchart LR
  P1["1. Essai<br/>avec Zaki"] --> P2["2. Décisions<br/>du pilote"] --> P4["4. Pilote<br/>interne"] --> P5["5. Premier<br/>client payant"] --> P6["6. Élargir"]
  P1 --> P3["3. Contrôle<br/>initial"] --> P4
```

### Phase 1. Essayer sur l’ordinateur de Zaki

- **À faire :** fusionner la solution, lancer `claude --agent camille`, puis mener un mandat fictif avec le [SOP](sop.md).
- **Responsables :** Zaki et Camille.
- **Critère de sortie :** un mandat fictif fermé, chaque signature donnée par la fenêtre de permission, un refus et un arrêt essayés. Les passages du SOP qui ont bloqué sont corrigés.

### Phase 2. Fixer les valeurs du pilote

- **À faire :** décider du processus, du canal unique, du budget, du taux horaire, du prix fictif, du seuil de marge, de la conservation des données et de la date de fin.
- **Responsables :** Zaki décide, Inès propose, Clara confirme que les mesures sont possibles.
- **Critère de sortie :** aucune ligne « à fixer » dans la [fiche du pilote](pilote.md#fiche-du-mandat-pilote-brouillon).

### Phase 3. Contrôle initial de l’infrastructure

- **À faire :** constater l’état des serveurs, des sauvegardes et des accès, puis corriger ce qui doit l’être.
- **Responsables :** Hugo constate et propose, Zaki autorise chaque changement.
- **Critère de sortie :** contrôle confirmé par Zaki. Le moteur refuse un mandat réel sans lui.

Les phases 2 et 3 peuvent avancer en parallèle.

### Phase 4. Mener le pilote à l’interne

- **À faire :** mesure de départ, réalisation en test, contrôle, mise en service, puis 30 jours de suivi.
- **Responsables :** Victor, Clara, Inès, Nadia, Otto et Hugo, coordonnés par Camille.
- **Critère de sortie :** les cibles et les preuves du [mandat pilote](pilote.md) sont atteintes. Sinon, l’équipe corrige son fonctionnement avant d’aller plus loin.

### Phase 5. Premier client payant

- **À faire :** choisir une offre simple, faire signer une entente, mener le même parcours avec un prix réel.
- **Responsables :** Victor et Inès préparent, Zaki signe.
- **Critère de sortie :** réception signée par le client, marge réelle au-dessus du seuil, support organisé.

### Phase 6. Élargir, un besoin à la fois

- Essayer Sam, puis Iris, Léo et Maya sur un mandat fictif chacun, avant un vrai travail.
- Créer le skill de diagnostic des opérations, propre à Z12, à partir de ce que le pilote a appris.
- Comparer les modèles sur les vrais travaux, pour payer moins à qualité égale.
- Revoir la plateforme seulement si une limite décrite dans l’[architecture](architecture.md#les-limites) gêne vraiment.

## Risques à surveiller

| Risque | Signe | Réponse |
| --- | --- | --- |
| Trop de contrôles pour un petit travail | Les heures de contrôle dépassent celles de réalisation | Demander une petite tâche sans mandat, comme Camille le permet |
| Signer sans lire | Plusieurs signatures en quelques minutes | Une étape à la fois, avec le résumé en cinq lignes |
| Perte des dossiers privés | Aucune copie récente de `mandats/` et `coffre/` | Copie hebdomadaire prévue au SOP |
| Coût des modèles invisible | Aucune dépense « modèles » dans le bilan | La saisir à chaque mandat |
| Skills dépassés | Un prix ou une fonction ne correspond plus à la source | Vérifier à la source, puis noter l’écart |

## La prochaine action

**Zaki fusionne la solution, puis lance un premier mandat fictif avec Camille.** Tout le reste en dépend.
