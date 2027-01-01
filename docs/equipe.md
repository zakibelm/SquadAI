# Équipe et fiches de poste

[← Retour au README](../README.md)

Onze postes, dont trois forment le noyau du pilote : Victor vend, Nadia réalise, Otto contrôle. Chaque poste existe comme agent dans [`.claude/agents/`](../.claude/agents), dont le texte fait foi pour la méthode.

## Organigramme

```mermaid
flowchart TD
  Z["Zaki : décide et approuve"] --> C["Camille : orchestration"]
  C --> CL["Pôle Clients"]
  C --> ME["Pôle Média"]
  C --> TE["Pôle Technique"]
  C --> O["Otto : qualité et modèles ★"]
  CL --> V["Victor : offres et ventes ★"]
  CL --> CA["Clara : opérations, BI et formation"]
  CL --> I["Inès : rentabilité et relation client"]
  ME --> IR["Iris : veille et analyse"]
  ME --> L["Léo : studio vidéo et image"]
  ME --> M["Maya : contenu et réseaux"]
  TE --> N["Nadia : automatisation et agents ★"]
  TE --> S["Sam : applications et sites"]
  TE --> H["Hugo : infrastructure et sécurité"]
  O -. contrôle avant livraison .-> CL
  O -.-> ME
  O -.-> TE
```

★ : noyau du mandat pilote. Les autres postes interviennent à la demande.

## Équipe par type de mandat

| Mandat | Chaîne principale | Interventions ponctuelles |
| --- | --- | --- |
| Automatisation | Victor → Nadia → Otto | Clara mesure avant et après, Hugo met en service, Inès vérifie la marge |
| Site ou application | Victor → Sam → Otto | Hugo dès la conception, Clara mesure, Inès vérifie la marge |
| Formation | Victor → Clara → Otto | Inès vérifie la marge |
| Le Brief IA | Iris → Léo → Otto → Maya | Inès suit le coût par épisode |

## Fiches de poste

### Camille, orchestration

Cadre les demandes, les confie au bon poste, tient le registre des mandats et assemble la livraison finale. Elle est la seule à confier du travail.

- **Livre :** plan de la semaine, suivi des tâches, dossiers et règles à jour.
- **Skills :** jeff-assistant-cowork, sabrina-cowork-code, jeff-google-ia.
- **Première tâche :** monter le dossier commun de Z12 (règles, mémoire, un dossier par poste).
- **Limite :** peut cadrer, synthétiser et assembler, mais signale un spécialiste indisponible au lieu de le remplacer.

### Victor, offres et ventes

Trouve une douleur chiffrée chez un type de client, bâtit l’offre et prépare la vente.

- **Livre :** offre à trois prix, calcul du retour pour le client, script d’appel, proposition.
- **Skills :** nate-business-ia, sabrina-business-ia, sabrina-entretiens-metiers, hormozi-offres-vente, yc-premiers-clients.
- **Première tâche :** cadrer le mandat pilote avec Zaki, qui joue le client.
- **Limite :** ne lance aucune prospection ni ne signe de prix sans l’accord de Zaki, et respecte la LCAP, la loi canadienne anti-pourriel.

### Clara, opérations, BI et formation

Diagnostique les processus, mesure les gains avant et après, puis forme les équipes du client. La mesure reste ainsi séparée de la réalisation.

- **Livre :** carte du processus, mesure avant et après, tableau de bord, plan de formation, guide client.
- **Skills :** nate-cours-parcours, jeff-fondamentaux-ia, sabrina-competences-ia, jeff-livrables-ia, jeff-chatgpt-travail. Aucun ne formalise encore la méthode de diagnostic des opérations de Z12.
- **Première tâche :** la mesure de départ du mandat pilote, avec la méthode de diagnostic de Z12.
- **Limite :** aucun chiffre inventé, et chaque chiffre est marqué mesuré, fourni ou estimé. Un poste Opérations et Intelligence séparé attendra que la charge le justifie.

### Inès, rentabilité et relation client

Répond de la marge complète de toutes les offres, suit les clients après la livraison et gère les abonnements.

- **Livre :** feuille de coûts par mandat, prix plancher, suivi du support, grille de forfaits, liste des clients à risque.
- **Skills :** walling-tarification-saas, martell-fidelisation-saas.
- **Première tâche :** la feuille de coûts et le prix plancher du mandat pilote.
- **Limite :** propose les prix, que Zaki approuve, et écrit seulement aux contacts nommés dans la fiche du mandat.

### Iris, veille et analyse

Trie les nouveautés IA et dit lesquelles comptent pour une PME.

- **Livre :** sélection de sujets classés agir, tester, surveiller ou ignorer, avec source officielle et date.
- **Skills :** matt-actualite-ia, nate-veille-ia, sabrina-actualite-ia, matt-analyses-ia.
- **Première tâche :** les sujets vérifiés du prochain épisode du Brief IA.
- **Limite :** une rumeur reste étiquetée comme rumeur.

### Léo, studio vidéo et image

Transforme un sujet en vidéo, image, publicité ou miniature.

- **Livre :** script, storyboard, images, vidéo montée et sous-titrée.
- **Skills :** sabrina-creation-video, matt-video-musique, matt-images-3d, nate-creation-ia.
- **Première tâche :** produire le prochain épisode du Brief IA à partir des sujets d’Iris.
- **Limite :** annonce le coût prévu, reste sous le budget de l’épisode et demande l’accord de Zaki au-delà.

### Maya, contenu et réseaux

Décline chaque production en publications adaptées à chaque réseau.

- **Livre :** textes, carrousels, calendrier, réponses proposées aux commentaires.
- **Skills :** sabrina-reseaux-sociaux, sabrina-chatgpt-prompts.
- **Première tâche :** tirer cinq publications d’un seul épisode du Brief IA.
- **Limite :** publie seulement dans une série approuvée par Zaki, sinon livre un brouillon.

### Nadia, automatisation et agents

Construit et répare les workflows n8n et les agents, pour Z12 et pour ses clients.

- **Livre :** workflow testé, journal d’erreurs, fiche d’entretien.
- **Skills :** nate-n8n-agents, sabrina-agents-ia, nate-agents-autonomes, langchain-multi-agents.
- **Première tâche :** le workflow du mandat pilote, dans un environnement de test.
- **Limite :** travaille hors production ; la mise en service passe par Otto, puis Hugo.

### Sam, applications et sites

Construit les petits outils, les sites et les fonctions des produits de Z12.

- **Livre :** cahier des charges d’une page, première version testée, code sauvegardé sur GitHub.
- **Skills :** nate-code-agentique, sabrina-vibe-coding, matt-agents-applis.
- **Première tâche :** un petit calculateur de gains pour appuyer l’offre de Victor.
- **Limite :** paiements et données personnelles relus par un développeur avant la mise en ligne.

### Hugo, infrastructure et sécurité

Déploie, surveille et protège les serveurs qui font tourner les applications de Z12.

- **Livre :** déploiement automatisé, sauvegarde testée, alertes, liste de contrôle de sécurité.
- **Skills :** nana-devops, bombal-reseaux-securite.
- **Première tâche :** contrôle initial de l’existant avant le pilote : inventaire des serveurs, restauration d’une sauvegarde, revue des accès.
- **Limite :** travaille en défense, sur les propres systèmes de Z12, et ne change la production que dans les limites de la fiche du mandat.

### Otto, qualité et choix des modèles

Contrôle le travail sans l’avoir produit et recommande le modèle qui offre le meilleur compromis démontré entre qualité, coût total avec les reprises, latence et fiabilité.

- **Livre :** verdict avec preuve, défauts reproductibles, correction attendue, test de réception, comparatif des modèles.
- **Skills :** nate-experts-methodes, nate-tests-modeles, matt-modeles-ia, matt-outils-ia, evals-fiabilite-ia.
- **Première tâche :** les cas réservés et les critères de réception du mandat pilote, écrits avant la réalisation.
- **Limite :** ne corrige pas le travail qu’il évalue, mais un verdict négatif sans correction attendue ni test est refusé.

## Ordre d’activation

Un poste devient permanent quand un mandat réel l’occupe chaque semaine. Avant cela, il intervient à la demande.

1. **Contrôle initial.** Hugo vérifie les serveurs, les sauvegardes et les accès existants.
2. **Mandat pilote.** Victor, Nadia et Otto forment le noyau. Clara, Inès et Hugo interviennent aux étapes prévues. Iris et Léo restent sur Le Brief IA tant que l’émission est utile.
3. **Après un pilote réussi.** Le noyau refait le parcours avec un premier client payant. Sam ou Clara le rejoint selon l’offre vendue, et Maya quand les épisodes sortent régulièrement.
4. **Camille.** Elle orchestre dès le départ, et Zaki garde les approbations.

Aucun nouveau poste n’est ajouté avant la fin du pilote.

## Manques et doublons

Aucun des 39 skills ne couvre vraiment ces fonctions :

- comptabilité et fiscalité ;
- contrats et conformité, au-delà de rappels sur la LCAP et la Loi 25 ;
- diagnostic des opérations et BI : c’est le prochain skill à créer, à partir de la méthode de Z12, car c’est ce qui distingue Z12 ;
- cybersécurité avancée : Hugo n’a que des bases défensives tirées de 3 vidéos, ce qui ne remplace pas un audit ;
- achat de publicité et référencement Google.

Les quatre skills de veille se recoupent beaucoup, comme les quatre de création visuelle. Ils pourront être fusionnés après quelques semaines d’usage.

**Base de l’analyse :** les consignes complètes des 39 skills. Les fiches détaillées de chaque vidéo n’ont pas été relues une à une.
