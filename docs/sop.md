# SOP : mener un mandat avec Camille

[← Retour au README](../README.md)

| | |
| --- | --- |
| **But** | Mener un mandat de l’ouverture au bilan, avec une preuve à chaque étape |
| **Pour qui** | Zaki, ou la personne qui le remplace |
| **Quand** | Pour tout livrable destiné à un client, une automatisation, une application, une formation ou un épisode |
| **Version** | 1.0, 1er janvier 2027. À revoir après le premier mandat mené avec Camille |

Ce que tu écris à Camille est entre guillemets : adapte les mots. Les commandes servent à vérifier toi-même ou à dépanner, avec `suivi-demandes` comme exemple de mandat.

## 1. Préparer, une seule fois

- [ ] Installer et lancer l’équipe : section [Démarrer](../README.md#démarrer).
- [ ] `node --test` ne signale aucun échec.
- [ ] Facultatif : [installer les skills](utilisation.md#installer-les-skills).
- [ ] Prévoir une copie privée régulière des dossiers `mandats/` et `coffre/`. Ils ne sont pas sur GitHub : si l’ordinateur tombe en panne sans copie, ils sont perdus.

## 2. Ouvrir le mandat

1. Dans le dossier du dépôt, lance `claude --agent camille`, en mode de permission normal.
2. Écris : « Ouvre un mandat **fictif** d’automatisation pour suivre les demandes que Z12 reçoit. »
3. Vérifie le type et le mode que Camille annonce. Un mandat réel a ses propres conditions : [Passer au réel](utilisation.md#passer-au-réel).

Prépare ces réponses, Camille les demandera : le problème, qui le vit, ce qui est exclu, le budget, le taux horaire, le prix, le seuil de marge, la date de fin et la durée de conservation des données.

## 3. Faire avancer les étapes

Camille confie le travail et demande le passage. Tu interviens seulement aux étapes marquées **Signature**.

### Automatisation, site ou application

| Étape | Responsable | Ce que tu fais | Signe seulement si |
| --- | --- | --- | --- |
| 1. Cadrage | Victor | **Signature** | Un seul processus est visé, et les exclusions sont justes |
| 2. Diagnostic | Clara | Fournis les données de départ. **Signature** | Tu reconnais les chiffres et leur origine : mesuré, fourni ou estimé |
| 3. Fiche | Inès | Donne les valeurs manquantes. **Signature** | Budget, prix, marge, date, actions permises et destinataires te conviennent |
| 4. Réalisation | Nadia ou Sam | Rien | |
| 5. Contrôle | Otto | Lis le verdict, surtout la section Limites | |
| 6. Mise en service | Hugo | Lis les preuves et ce qui reste incertain | |
| 7. Bilan | Inès | Donne tes heures. **Signature** | Tu acceptes la livraison, même si le bilan n’est pas déclaré réussi |

### Autres mandats

| Type | Étapes | Tes signatures |
| --- | --- | --- |
| Formation | Cadrage, fiche, réalisation par Clara, contrôle, bilan | Cadrage, fiche, bilan |
| Le Brief IA | Sujets par Iris, fiche, réalisation par Léo, contrôle, diffusion par Maya, bilan | Sujets, fiche, diffusion, bilan |

Le détail des preuves exigées est dans [Fonctionnement](fonctionnement.md#passages-entre-postes).

## 4. Signer ou refuser

1. Lis le résumé de Camille. Au besoin : « Montre-moi le fichier que je vais approuver. »
2. Une fenêtre de permission affiche `node z12.mjs approuver suivi-demandes`.
3. **Accepte** pour signer. Sinon, refuse la fenêtre et écris : « Je refuse cette étape, parce que… » Camille note le motif, ce qui ouvre une deuxième fenêtre à accepter, puis renvoie le travail.

Ne choisis jamais une option qui accepte toutes les fenêtres suivantes : chaque signature se donne une par une.

## 5. Quand un passage est refusé

Un refus est normal : il signale une preuve manquante. Camille le règle d’habitude seule. Pour voir la cause : « Pourquoi ça bloque ? » ou `node z12.mjs etat suivi-demandes`.

| Ce que tu lis | Ce que ça veut dire | Quoi faire |
| --- | --- | --- |
| `absent`, `absente`, `vide ou trop courte`, `à fixer` | Un fichier ou une valeur manque | Donne la valeur si elle dépend de toi. Sinon, Camille relance le poste |
| `sous le seuil` | La marge prévue est trop faible | Choisis : réduire le périmètre, monter le prix ou baisser le seuil |
| `cas en échec`, `défaut bloquant ouvert` | Otto a trouvé un défaut | Rien. Camille renvoie au réalisateur, puis Otto recontrôle |
| `la solution a changé` | Le travail a bougé depuis l’essai | Rien. L’essai est à refaire |
| `a changé depuis l'approbation` | Une pièce signée a été modifiée | Demande qui l’a changée et pourquoi, puis : « Renvoie à cette étape pour une nouvelle signature » |
| `modifié hors du moteur` | Le registre a changé sans passer par une commande, ou vient d’une ancienne version | Compare avec `journal.jsonl`. Si l’état est juste, tape toi-même `node z12.mjs sceller suivi-demandes` |
| `a échoué puis a été modifié` | Otto a changé un cas raté sans dire pourquoi | Rien. Otto ajoute sa justification, et tu la verras à la signature |
| `date de fin de la fiche est dépassée` | La fiche a expiré | « Renvoie à la fiche », fixe une nouvelle date, signe |

**Ne contourne jamais un refus** en modifiant `mandat.json` ou les fichiers de `moteur/`.

## 6. Quand le mandat est bloqué

Le moteur bloque au troisième retour, puis tous les trois retours, si le budget est dépassé, ou après un arrêt demandé.

1. Demande : « Quelle est la cause, quelles sont mes deux options et que recommandes-tu ? »
2. Décide : reprendre tel quel, changer la fiche ou laisser le mandat arrêté.
3. Pour reprendre : « Reprends le mandat. » Accepte la fenêtre `node z12.mjs reprendre suivi-demandes`.
4. Si le budget est en cause, demande ensuite : « Renvoie à la fiche avec un plafond de … $. » Signe la nouvelle fiche. Sans ce changement, la prochaine dépense bloque de nouveau le mandat.

## 7. En cas d’incident

Incident grave : perte ou fuite de données, message parti sans relecture, service arrêté, dépense non prévue.

1. **Arrête.** « Arrête le mandat suivi-demandes, motif : … » Si Camille ne répond pas, tape dans un terminal :
   `node z12.mjs arreter suivi-demandes --motif "fuite de données" --poste camille`
2. **Coupe à la source.** L’arrêt ferme les outils externes aux agents, mais n’éteint pas un service déjà en ligne. Désactive-le toi-même, par exemple le workflow dans n8n, et change les accès exposés.
3. **Garde les traces.** Ne supprime rien. Copie le dossier du mandat, dont `journal.jsonl`.
4. **Fais constater.** « Demande à Hugo ce qui est touché, depuis quand, et comment revenir en arrière. »
5. **Vérifie tes obligations.** Si des renseignements personnels sont touchés, inscris l’incident dans un registre, même s’il est mineur. S’il présente un risque de préjudice sérieux, tu dois aviser sans tarder la Commission d’accès à l’information et les personnes concernées. Suis la [page officielle](https://www.cai.gouv.qc.ca/protection-renseignements-personnels/information-entreprises-privees/incidents-confidentialite-mesures-securite-entreprises) (consultée le 1er janvier 2027). Aucun agent ne tranche cette question : en cas de doute, consulte un conseiller juridique.
6. **Informe** les personnes concernées. Inès prépare le message, tu l’envoies.
7. **Corrige avant de reprendre.** La correction passe par Otto, comme un défaut. Reprends ensuite selon la section 6.

Incident mineur : « Inès, ouvre un suivi pour… » passe par Camille. Chaque suivi a un responsable, une heure de début et une résolution.

## 8. Fermer le mandat

- [ ] Toutes les heures et dépenses sont saisies, une seule fois.
- [ ] Le bilan sépare le mesuré, l’estimé et le simulé.
- [ ] Les défauts mineurs encore ouverts ont une suite prévue.
- [ ] La réception est signée.
- [ ] `livraison.md` existe dans le dossier du mandat.
- [ ] Le dossier est copié dans l’emplacement privé.
- [ ] Une leçon est notée : « Qu’est-ce qu’on change pour le prochain mandat ? »

**Fermé ne veut pas dire réussi.** `node z12.mjs bilan suivi-demandes` liste ce qui manque sous « reserves ». En mode fictif, ne cite aucun gain ni aucune marge à un client.

## 9. Routine de la semaine

1. « Où en sont les mandats, et qu’attends-tu de moi ? »
2. Traite les signatures et les blocages.
3. Donne tes heures de la semaine.
4. Vérifie les dates de fin qui approchent.
5. Copie `mandats/` et `coffre/` dans l’emplacement privé.

## Aide-mémoire

| Besoin | Commande |
| --- | --- |
| Tous les mandats | `node z12.mjs liste` |
| Où en est un mandat, et ce qui manque | `node z12.mjs etat suivi-demandes` |
| Travail attendu à l’étape | `node z12.mjs mission suivi-demandes` |
| Fichiers du mandat | `node z12.mjs fichiers suivi-demandes` |
| Marge et gains | `node z12.mjs bilan suivi-demandes` |
| Arrêt immédiat | `node z12.mjs arreter suivi-demandes --motif "..." --poste camille` |
