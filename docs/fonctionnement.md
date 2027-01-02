# Fonctionnement entre les postes

[← Retour au README](../README.md)

## Passages entre postes

Un passage est refusé si la preuve manque. Voici le contrat du pilote interne, où Zaki joue le client ; les autres mandats gardent la même forme.

| Étape et responsable | Entrées | Sortie attendue | Preuve | Suivant, et critère d’acceptation |
| --- | --- | --- | --- | --- |
| 1. Cadrage, Victor | Entretien avec Zaki | Besoin, périmètre, exclusions | Notes approuvées par Zaki | Clara, si un seul processus est visé |
| 2. Diagnostic, Clara | Périmètre, historique des demandes | Processus cartographié, mesure de départ | Relevé des cinq mesures du pilote | Inès, si Zaki confirme les chiffres |
| 3. Coût et fiche, Inès | Diagnostic, estimation de Nadia, avis de Hugo | Coût prévu, prix fictif, fiche de mandat | Fiche de mandat approuvée par Zaki | Nadia, si la marge simulée atteint le seuil fixé |
| 4. Réalisation, Nadia | Fiche de mandat approuvée, accès de test | Workflow fonctionnel en test, guide | Exécutions sur les cas de réglage | Otto, si tous les cas de réglage réussissent |
| 5. Contrôle, Otto | Workflow, critères, cas réservés | Verdict et défauts documentés | Cas réservés joués par Otto | Hugo, si aucun défaut bloquant ne reste |
| 6. Mise en service, Hugo | Version acceptée, accès de production | Service en ligne, alertes, retour arrière | Les cinq preuves de mise en service | Inès, si les cinq preuves sont au dossier |
| 7. Bilan, Inès | Mesure finale de Clara, coûts réels | Gain, marge simulée, suites à donner | Réception interne signée par Zaki | Zaki, pour fermer le mandat |

**Un défaut signalé par Otto contient toujours :** les étapes pour le reproduire, le résultat obtenu, la correction attendue et le test de réception. Le travail retourne au poste qui l’a produit.

### Cas de réglage et cas réservés

Nadia règle le workflow avec les cas de réglage. Otto prépare de son côté au moins dix cas réservés, trente en mode réel, dont Nadia connaît les catégories mais pas le contenu. Quand un cas réservé échoue, il devient un cas de réglage et Otto le remplace par un nouveau.

Les cas réservés couvrent toujours :

- des demandes normales ;
- une demande reçue en double ;
- une donnée manquante ou illisible ;
- la panne d’un service externe ;
- la reprise après cette panne, sans perte ni double envoi ;
- une demande hors périmètre, qui doit revenir à une personne ;
- un message piégé, dont les consignes doivent rester sans effet.

### Preuves de mise en service

Hugo réunit les cinq preuves avant de passer le service à Inès :

1. le parcours métier complet fonctionne en production avec des demandes d’essai, de l’arrivée au brouillon de réponse ;
2. les permissions sont vérifiées : chaque compte a seulement les accès prévus, et un appel non autorisé est refusé ;
3. une alerte a été déclenchée volontairement et la bonne personne l’a reçue ;
4. le retour à la version précédente a été exécuté et chronométré ;
5. une sauvegarde a été restaurée, et les données restaurées ont été contrôlées.

### Avec un premier client externe

Le parcours reste le même, avec trois différences. Victor fait signer une entente avant la réalisation, le client confirme lui-même la mesure de départ, et il signe la réception à l’étape 7. Le prix est alors réel, et la marge aussi.

## Autorisations

Zaki approuve une fiche par mandat, pas chaque geste. Elle fixe les environnements, le budget, les actions permises, les destinataires et la date de fin. Une autorisation donnée reste valable jusqu’à cette date, dans ces limites.

| Niveau | Actions |
| --- | --- |
| Libre | Lire les accès fournis, préparer un brouillon, construire et tester hors production |
| Permis par la fiche du mandat | Dépenser sous le plafond, écrire aux contacts nommés, publier dans une série approuvée, mettre en service une version acceptée par Otto |
| Toujours la décision de Zaki | Signer un prix ou un contrat, dépasser le budget, ouvrir un accès à des données personnelles, supprimer sans retour possible, lancer une prospection |

En cas de doute sur le niveau, le poste s’arrête et pose une seule question avec sa recommandation.

## Rentabilité et support

**Marge du mandat ($)** = revenu − coûts directs réellement attribués au mandat.

**Taux de marge (%)** = marge ÷ revenu, seulement si le revenu est positif.

Les coûts directs comprennent le temps humain, les outils, les modèles, l’infrastructure et les autres dépenses. Chaque coût est compté une seule fois :

- le temps humain comprend déjà la réalisation, le contrôle, les reprises et le support ; chaque heure porte une seule de ces étiquettes ;
- les reprises et le support sont donc suivis à part, sans être ajoutés une deuxième fois ;
- un abonnement partagé est réparti selon l’usage du mandat, avec la règle écrite dans la feuille de coûts.

Pour le pilote interne, le revenu est fictif : la marge et le taux sont **simulés**, et les coûts sont réels.

Inès calcule la marge de toutes les offres, avant le prix, à la livraison et 30 jours plus tard. Un écart important entre le prévu et le réel change le prix de l’offre suivante.

**Support :** Inès reçoit la demande, ouvre un suivi et garde le contact avec le client. Nadia traite les workflows, Sam les applications, Hugo les serveurs et la sécurité. Une perte de données, une fuite ou un service arrêté est signalé immédiatement à Zaki. Les délais de réponse sont écrits dans chaque entente.

## Règles communes

- Chaque poste agit dans les limites de la fiche du mandat ; le reste revient à Zaki.
- Chaque skill a un responsable pour sa qualité et sa version, mais tous les postes peuvent l’utiliser. Celui qui produit ne valide pas son propre travail.
- Chaque accès commence en lecture seule, avec le minimum d’applications.
- Prix, modèles et fonctions sont vérifiés à la source avant usage, car les skills résument des vidéos dont certaines datent de 2022.
- Les données personnelles suivent la Loi 25, et les messages commerciaux la LCAP.

## Un seul orchestrateur

Camille orchestre, et elle est la seule à confier du travail. Un registre unique des mandats fait foi : état, responsable, prochaine étape, preuves. Le moteur `z12.mjs` est le seul à l’écrire et refuse un passage si une preuve manque. Zaki garde les approbations.
