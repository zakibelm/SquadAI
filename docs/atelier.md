# L'atelier relié à Claude Code

[← Retour au README](../README.md)

Zaki travaille dans l'atelier, à `squadai.z12.agency`. Claude Code travaille derrière, sur son serveur, avec son forfait. C'est un outil personnel : une seule personne s'y connecte.

```mermaid
flowchart LR
  Z["Zaki<br/>navigateur"] -- "mot de passe, puis clé d'accès" --> N["nginx"]
  N -- "porte réservée à nginx" --> A["Atelier<br/>atelier/serveur.mjs"]
  A <-- "canal privé" --> C["Claude Code<br/>Camille et l'équipe"]
  C --> G["Garde-fou et moteur<br/>inchangés"]
  G --> M[("mandats/")]
  A -- "lecture" --> M
```

## Ce qu'on y fait

| Action | Protection |
| --- | --- |
| Écrire à Camille, répondre à ses questions, lire les livrables | Connexion |
| Refuser, interrompre Camille, arrêter un mandat | Connexion |
| Approuver ou renvoyer une étape, reprendre un mandat, permettre une commande sensible | Signature |
| Ajouter ou retirer un skill ou un plugin | Signature |

**Signature :** empreinte, visage ou NIP de l'appareil (WebAuthn). Le serveur garde seulement la clé publique. Chaque signature sert une fois et vise un contenu précis : si une pièce change après l'affichage, elle est refusée.

## Ajouter un appareil

1. Dans l'atelier, donne un nom à l'appareil et enregistre-le.
2. Dans la console du serveur, colle la commande affichée : `squad-appareil accepter <code>`.

`squad-appareil liste` montre les appareils acceptés. `squad-appareil retirer <code>` en retire un et ferme ses connexions.

## Installer ou mettre à jour

En root, avec le commit complet voulu : `bash atelier/deploiement/installer.sh <commit>`. Le script garde l'ancienne version dans `/root/atelier-avant-…` et ne change nginx que si l'atelier répond correctement.

Les fiches des postes viennent de `/home/squad/SquadAI` : mets aussi ce dépôt à jour, `runuser -u squad -- git -C /home/squad/SquadAI pull --ff-only`.

- Code : `/usr/local/lib/squad/atelier`, propriété de root.
- Appareils acceptés : `/etc/squad-atelier/appareils.json`, propriété de root.
- Conversation : `/var/lib/squad-atelier`.
- Journal : `journalctl -u squad-atelier`.

Pour essayer en local : `node atelier/serveur.mjs`, puis `http://localhost:8712`. L'appareil s'accepte avec `node atelier/appareil.mjs accepter <code>`.

## Connecter n8n

1. Dans n8n : Settings, Instance-level MCP, active l'accès, puis **Connect**, onglet **API key**, et copie le jeton seul. Une clé de la page « n8n API » est refusée (401).
2. Dans la console du serveur, en root : `squad-n8n connecter`. Colle le jeton : la saisie est masquée. La commande vérifie que n8n répond avant d'enregistrer, puis redémarre l'atelier. Termine ou annule d'abord toute signature en attente.
3. Demande ton workflow à Camille.

| | Brouillon n8n | Mandat réel |
| --- | --- | --- |
| Pour | Tes besoins internes | Un client |
| Avant de commencer | Rien | Contrôle initial, cas d'Otto, fiche signée avec les outils dans `outils_permis` |
| Lire les workflows, valider le code | Libre | Lecture libre, validation signée |
| Créer, modifier | Ta signature à chaque fois | Ta signature à chaque fois |
| Essayer, lire les exécutions | Non : tu essaies dans n8n | Oui, essai signé |
| Contrôle par Otto | Non | Oui |

Nadia n'a aucun outil pour publier, lancer en production ou supprimer : tu publies toi-même dans n8n. `squad-n8n retirer` coupe l'accès ; révoque aussi le jeton dans n8n.

Le jeton est dans `/etc/squad-atelier/connecteurs.json`, lisible par root et le compte `squad`. Un programme lancé par un agent pourrait donc le lire et agir sans passer par le garde-fou : lis chaque commande avant de signer.

## Outils média

`atelier/deploiement/installer-media.sh`, en root depuis un clone du dépôt, installe dans `/usr/local/lib/squad/media` ce qui tourne sans carte graphique. Une seule commande, `media` :

| Commande | Outil | Usage |
| --- | --- | --- |
| `media voix "texte" sortie.wav` | Kokoro (français), Piper avec `--langue ar` (arabe standard) | Voix de synthèse |
| `media transcrire video.mp4 sortie.srt` | faster-whisper, pysubs2 | Sous-titres `.srt`, `.vtt` ou `.ass` |
| `media hyperframes render <dossier>` | HyperFrames | Vidéo à partir de HTML |
| `media auto-editor`, `media yt-dlp`, `media ffmpeg` | Les outils d'origine | Silences, références, montage |
| `media python script.py` | MoviePy, librosa | Variantes en lot, tempo |
| `media essai` | Toute la chaîne | Fabrique une vidéo de 6 secondes |

Les modèles de génération d'images, de vidéo et d'avatar demandent une carte graphique : ils ne sont pas installés.

### Studio de Léo

Léo écrit ses textes et ses pages dans `studio/<nom>/`, puis demande le rendu avec `node z12.mjs studio <nom> <action>`. La demande passe par `/run/squad-media.sock` à un service à part (`squad-media@.service`) : aucun réseau, seul le dossier `studio/` visible, 8 Go et 30 minutes au plus. Ses actions ont une forme fixe, donc elles ne demandent pas ta signature. Les vidéos se regardent dans l'onglet **Studio**.

Le studio a aussi un catalogue d'effets HyperFrames préparé pour un rendu sans réseau (`outils/media/effets.mjs`), des bruitages (earshot et sons Pixabay) et onze musiques libres de huashu-motion, vérifiées par empreinte. `media essai-effets 4` rend chaque effet montable une fois et retire de la recherche ceux qui échouent ; `installer-media.sh` garde ces résultats, mais relance l'essai si tu changes la version de HyperFrames ou du catalogue. `modele` remplit cinq vidéos courtes de claude-animation-skills à partir d'un fichier JSON.

OpenMontage est sous licence AGPL-3.0 : ses textes sont lus tels quels sur notre serveur, sans être copiés dans ce dépôt. Ne livre pas une version modifiée à un client sans respecter cette licence.

Deux skills l'accompagnent, `studio-video` et `contenu-social`. `installer-skills-media.sh` les assemble : notre consigne, plus des annexes de texte de huit projets libres à un commit fixe. Leurs scripts et leurs consignes d'envoi de statistiques ou de promotion ne sont pas repris.

## À savoir

- L'atelier a sa propre conversation avec Camille. Celle du terminal ou de Remote Control est séparée, mais les mandats sont les mêmes.
- Claude Code se met en veille après 30 minutes sans travail et reprend la conversation au message suivant. Un redémarrage annule une signature en attente : redemande-la à Camille.
- Les skills et plugins du compte claude.ai sont synchronisés par Claude Code et ne se retirent pas ici.
- Les serveurs MCP des plugins ne sont pas chargés (`--strict-mcp-config`). Seul `connecteurs.json` l'est.
- **Limite :** un programme lancé par Nadia, Sam ou Hugo a les droits du compte `squad`. Il ne peut ni signer avec ta clé ni ajouter un appareil, mais il pourrait écrire dans les mandats. Lis chaque commande avant de signer.
- L'échange avec Claude Code suit le même protocole que son SDK officiel, peu documenté pour la ligne de commande. Les mises à jour automatiques sont coupées : refaire un essai avant de changer de version.

Usage du forfait vérifié le 2 janvier 2027 : connecté avec son propre forfait, [`claude -p` puise dans les limites du forfait](https://support.claude.com/en/articles/17154008). Ouvrir l'atelier à d'autres personnes demanderait [une clé API](https://code.claude.com/docs/en/legal-and-compliance).
