# Mode d’emploi

[← Retour au README](../README.md)

Pour mener un mandat pas à pas, suis le [SOP](sop.md). Cette page explique comment l’outil fonctionne.

## Parler à Camille

Lance `claude --agent camille` dans le dossier du dépôt et écris ta demande en langage courant. Camille choisit la réponse la plus légère : elle répond elle-même, confie une petite tâche à un poste, ou ouvre un mandat.

| Tu veux | Tu peux écrire |
| --- | --- |
| Essayer l’équipe sans risque | « Ouvre un mandat fictif d’automatisation pour suivre nos demandes. » |
| Savoir où on en est | « Où en sont les mandats ? » |
| Un petit travail | « Demande à Victor trois angles d’offre pour les cliniques. » |
| Un épisode | « Prépare le prochain épisode du Brief IA. » |
| Tout arrêter | « Arrête le mandat suivi-demandes. » |

## Approuver

Quand une étape attend ta décision, Camille la résume, puis Claude Code ouvre une fenêtre de permission qui montre la commande `node z12.mjs approuver …` et le contenu engagé. **Accepter cette fenêtre, c’est signer.** Refuse-la si quelque chose ne va pas et dis pourquoi.

- Un spécialiste ne peut pas demander cette signature, et elle est refusée dans les modes qui masquent les fenêtres.
- Une pièce modifiée après ta signature annule l’approbation.
- Tu peux aussi taper la commande toi-même dans un terminal.

## Ce que le moteur vérifie

- les fichiers et les sections exigés à chaque étape ;
- des cas de réglage écrits par le réalisateur, et au moins dix cas réservés différents (trente en mode réel) écrits par Otto avant la réalisation ;
- un cas réservé raté ne peut être modifié qu’avec une justification, comptée et montrée à la signature ;
- l’essai porte sur la version exacte qui est livrée ;
- aucun défaut bloquant ouvert, et un défaut incomplet est refusé ;
- le budget, la date de fin et le seuil de marge ;
- les cinq preuves de mise en service, avec un fichier par preuve en mode réel ;
- en mode réel, les mesures sont recalculées à partir du relevé, et une estimation est refusée ;
- le registre n’a pas été modifié hors du moteur ;
- trois retours bloquent le mandat jusqu’à ta décision.

`node z12.mjs` sans rien d’autre affiche toutes les commandes.

## Passer au réel

1. Hugo constate l’état des serveurs, des sauvegardes et des accès. Il l’écrit dans `controle-initial.json`, avec un fichier de preuve par point. Sans lui, le moteur refuse une fiche réelle.
2. Demande à Camille un mandat en mode `reel`.
3. Ouvre les outils nécessaires, un par un :
   - ajoute l’outil à la ligne `tools` de la fiche du poste, par exemple `mcp__n8n__execute_workflow` (Nadia a déjà ceux qui servent à créer un workflow) ;
   - Inès l’inscrit dans `outils_permis` de la fiche du mandat, que tu approuves.

Les deux sont nécessaires. L’accès se ferme quand le mandat se termine, expire, dépasse son budget ou s’arrête. Seule une lecture passe ensuite sans toi : tout envoi, brouillon, publication, partage, lancement de workflow ou verbe inconnu demande ta confirmation.

## Installer les skills

```
node z12.mjs skills installer "C:\chemin\vers\les-skills"
node z12.mjs skills verifier
```

Un fichier dont l’empreinte ne correspond pas au registre est écarté. Cette empreinte couvre `SKILL.md` ; les annexes de texte sont installées, jamais les scripts, et toute modification ultérieure est signalée. Les agents travaillent aussi sans ces skills.

## Modèles et coûts

Camille et Otto utilisent Opus, les autres Sonnet. C’est une hypothèse de départ, à vérifier par les comparaisons d’Otto. Le modèle se change dans la ligne `model` de chaque fiche. L’usage compte dans ton forfait ou ta facturation Claude, et le moteur ne le mesure pas : il se saisit avec `cout`.

## Limites

- Les garde-fous préviennent les erreurs et les débordements de rôle. Ce n’est pas un bac à sable : Nadia, Sam et Hugo peuvent exécuter du code, sous le mode de permission que tu choisis.
- Otto juge avec un modèle, donc il peut se tromper. Ta réception reste nécessaire.
- Les vidéos, publications et courriels restent des brouillons tant qu’aucun outil n’est ouvert.

## Pourquoi Claude Code, et comment en changer

Il fournit déjà les agents, les permissions et les connecteurs, sans serveur à entretenir. Le moteur ne dépend ni de Claude ni d’une autre plateforme : ce sont des commandes et des fichiers. Pour passer à n8n ou à un autre orchestrateur, on garde `moteur/`, `config/` et le texte des fiches, et on remplace `.claude/`, c’est-à-dire le lancement des agents et l’appel du garde-fou.

## Modifier le code

Camille ne peut pas modifier le moteur. Pour travailler sur le dépôt lui-même, lance `claude --agent claude`, puis `node --test` avant de publier.
