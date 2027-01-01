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
| Adresse prévue, `squadai.z12.agency` | **Rien de déployé** |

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
- Mettre Squad en ligne, selon la section suivante.

## Mise en ligne prévue : squadai.z12.agency

Zaki a choisi cette adresse le 1er janvier 2027. C’est une cible : rien n’y est déployé, et Squad fonctionne pour l’instant dans Claude Code, sur l’ordinateur de Zaki.

**Quand :** après les phases 1 et 3, d’abord avec des mandats fictifs. Aucun mandat réel en ligne avant les cinq [preuves de mise en service](fonctionnement.md#preuves-de-mise-en-service).

### Ce que Zaki décide

| Décision | Proposition |
| --- | --- |
| Qui peut entrer | Zaki seul au départ, avec une connexion à deux facteurs |
| Où héberger | Choix fait après le contrôle initial, sur un environnement séparé des autres services |
| Comment payer les modèles | Une clé API dédiée, avec un plafond mensuel. Une application en ligne ne doit pas reposer sur la connexion personnelle à l’abonnement |
| Ce qui va en ligne | Des données fictives d’abord. Les données réelles demandent une décision séparée |
| Quand ouvrir | Zaki autorise la création de l’adresse et la mise en ligne |

Sources vérifiées le 1er janvier 2027 : Anthropic demande une [clé API pour les produits bâtis avec l’Agent SDK](https://code.claude.com/docs/en/legal-and-compliance). Le forfait Max comprend [100 $ US de crédits API par mois](https://support.claude.com/en/articles/17154008), à activer ; sans autre crédit acheté, les appels s’arrêtent quand ils sont épuisés. Le coût réel d’un mandat reste à mesurer.

### Ce qu’il faut construire

| Élément | Responsable | Preuve attendue |
| --- | --- | --- |
| Portail de connexion devant toute l’application | Hugo | Une visite sans connexion est refusée, page et API comprises |
| Interface : parler à Camille, suivre les mandats, arrêter | Sam | Un mandat fictif mené en ligne, du cadrage au bilan |
| Signature en ligne, qui remplace la fenêtre de permission | Sam | Seul Zaki peut signer, le contenu signé est affiché, et un agent qui tente de signer est refusé |
| Service qui lance les agents, avec le même moteur et le même garde-fou | Nadia | Les tests du dépôt passent dans cet environnement |
| Isolement des agents qui exécutent du code | Hugo | Ils n’atteignent ni les secrets, ni le coffre, ni les autres services |
| Stockage durable de `mandats/` et `coffre/` | Hugo | Une sauvegarde restaurée et contrôlée |
| Secrets hors du dépôt, alertes, plafond de dépense et retour arrière | Hugo | Chaque mécanisme déclenché une fois volontairement |

Otto contrôle l’ensemble avant l’ouverture. Cette mise en ligne se mène comme un mandat de type `application`.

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
