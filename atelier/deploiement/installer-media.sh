#!/bin/bash
# Installe les outils média qui tournent sans carte graphique. À lancer en root depuis un clone du dépôt : installer-media.sh
# Tout est dans un seul dossier, sans toucher aux autres services. Pour tout enlever : rm -r /usr/local/lib/squad/media /usr/local/bin/media
set -euo pipefail
[[ $EUID -eq 0 ]] || { echo "À lancer en root."; exit 1; }
ici=$(cd "$(dirname "$0")/../.." && pwd) cible=${MEDIA_CIBLE:-/usr/local/lib/squad/media} commande=${MEDIA_COMMANDE:-/usr/local/bin/media}
command -v ffmpeg >/dev/null || { echo "FFmpeg manque."; exit 1; }
umask 022; mkdir -p "$cible"/{modeles/whisper,outils,navigateur}
[[ -x $cible/py/bin/python ]] || python3 -m venv "$cible/py"
# Paquets précompilés seulement : aucun script d'installation n'est exécuté.
"$cible/py/bin/pip" -q install --no-cache-dir --disable-pip-version-check --only-binary :all: kokoro-onnx==0.7.0 piper-tts==1.9.3 faster-whisper==1.2.1 av==17.0.0 pysubs2==1.9.1 librosa==1.0.1 moviepy==2.2.1 auto-editor==31.14.0 yt-dlp==2026.12.12 soundfile
npm install --prefix "$cible/node" --ignore-scripts --no-fund --no-audit --silent hyperframes@0.10.87 gsap@3.15.0 three147@npm:three@0.147.0 three128@npm:three@0.128.0 three169@npm:three@0.169.0 lottie-web@5.12.2 d3-delaunay@6.0.4
install -m 644 "$ici"/outils/media/*.py "$ici/outils/media/essai-effets.mjs" "$cible/outils/"; rm -rf "$cible/essai"; cp -r "$ici/outils/media/essai" "$cible/essai"

# Effets, bruitages et musique : projets libres à un commit fixe, copiés sans exécuter leurs scripts d'installation.
t=$(mktemp -d /tmp/media.XXXXXX); trap 'rm -rf "${t:?}"' EXIT
depot() { # dépôt, commit, dossiers
  local d=$t/${1#*/}; mkdir -p "$d"; git -C "$d" init -q; git -C "$d" remote add origin "https://github.com/$1.git"
  git -C "$d" sparse-checkout set --no-cone "${@:3}" '/LICENSE*'; git -C "$d" fetch -q --depth 1 --filter=blob:none origin "$2"; git -C "$d" checkout -q FETCH_HEAD
}
depot heygen-com/hyperframes 12ece28b9923c53496e561b9c169b561441789f9 /registry/blocks /registry/components /skills/media-use/audio/assets/sfx
depot Leonxlnx/earshot 613c86743cc912c1dbbbf7a8c54ac472184b5b05 /earshot
depot alchaincyf/huashu-motion eae3d7ff7195b03eba2c386e9c5f163696abc28e /music
depot artemnovitckii/claude-animation-skills e225238a715e5533c0c8f1579eb159a2b849760a /kit/anim.py /kit/fonts /skills/graph /skills/map-route /skills/breakdown /skills/minimalistic-graphics /skills/dan-koe
mkdir "$t/effets" "$t/sons"; node "$ici/outils/media/effets.mjs" "$t/hyperframes/registry" "$cible/node/node_modules" "$t/effets" "$cible/effets/catalogue.json"
cp "$t"/hyperframes/LICENSE* "$t/effets/"; cp "$t"/hyperframes/skills/media-use/audio/assets/sfx/{*.mp3,CREDITS.md} "$t/sons/"; cp "$t"/earshot/LICENSE* "$t/earshot/earshot/"
mkdir -p "$cible/musique"; cp "$t"/huashu-motion/music/{catalog.json,LICENSE.md} "$cible/musique/"
for x in effets sons; do rm -rf "${cible:?}/${x:?}"; cp -r "$t/$x" "$cible/$x"; done
rm -rf "${cible:?}/bruitages"; mkdir "$cible/bruitages"; cp -r "$t/earshot/earshot" "$cible/bruitages/earshot"

# Modèles de vidéos : leur moteur appelle npx ; on lui donne à la place notre HyperFrames, déjà installé.
m=$t/claude-animation-skills; rm -rf "$m/.git"; mkdir -p "$m/kit"/{vendor,node_modules,bin}
cp "$cible/node/node_modules/gsap/dist/gsap.min.js" "$m/kit/vendor/"; cp -rL "$cible/node/node_modules/three169" "$m/kit/node_modules/three"
printf '#!/bin/bash\nshift 2\nexec hyperframes "$@"\n' > "$m/kit/bin/npx"; chmod 755 "$m/kit/bin/npx"
sed -i "s/'Arrived'/'Arrivé'/; s/ in \${MIN} min/ en \${MIN} min/; s/ to go\`/ à faire\`/" "$m/skills/map-route/template.html"
rm -rf "${cible:?}/modeles-video"; cp -r "$m" "$cible/modeles-video"

prendre() { # adresse, fichier, empreinte facultative
  [[ -s $cible/modeles/$2 ]] || { curl -fsSL --retry 3 -o "$cible/modeles/$2.part" "$1"; [[ -z ${3:-} ]] || echo "$3  $cible/modeles/$2.part" | sha256sum -c --quiet; mv "$cible/modeles/$2.part" "$cible/modeles/$2"; }
}
k=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0 h=https://huggingface.co
prendre $k/kokoro-v1.0.onnx kokoro-v1.0.onnx 7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5
prendre $k/voices-v1.0.bin voices-v1.0.bin bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d
for x in onnx onnx.json; do prendre $h/rhasspy/piper-voices/resolve/main/ar/ar_JO/kareem/medium/ar_JO-kareem-medium.$x ar_JO-kareem-medium.$x; done
for x in config.json model.bin tokenizer.json vocabulary.json preprocessor_config.json; do prendre $h/mobiuslabsgmbh/faster-whisper-large-v3-turbo/resolve/main/$x whisper/$x; done
while read -r fichier empreinte; do
  [[ $fichier =~ ^[a-z0-9-]+\.mp3$ ]] || { echo "Titre inattendu : $fichier"; exit 1; }
  prendre "https://github.com/alchaincyf/huashu-motion/releases/download/music-v1/$fichier" "../musique/$fichier" "$empreinte"
done < <("$cible/py/bin/python" -c 'import json,sys; [print(x["file"], x["sha256"]) for x in json.load(open(sys.argv[1]))["tracks"]]' "$cible/musique/catalog.json")

export HYPERFRAMES_NO_TELEMETRY=1 HYPERFRAMES_SKIP_SKILLS=1
chrome=$(command -v google-chrome || true)
if [[ -z $chrome ]]; then
  HOME=$cible/navigateur "$cible/node/node_modules/.bin/hyperframes" browser ensure >/dev/null
  chrome=$(HOME=$cible/navigateur "$cible/node/node_modules/.bin/hyperframes" browser path | tail -1)
fi
[[ -x $chrome ]] || { echo "Navigateur de rendu introuvable."; exit 1; }
if ldd "$chrome" | grep 'not found'; then echo "Bibliothèques manquantes pour le navigateur de rendu (voir ci-dessus)."; exit 1; fi

cat > "$commande" <<F
#!/bin/bash
# Outils média de Squad. media <outil> [options]
export PATH=$cible/py/bin:$cible/node/node_modules/.bin:\$PATH MEDIA_MODELES=$cible/modeles HF_HUB_OFFLINE=1
export HYPERFRAMES_BROWSER_PATH=$chrome PRODUCER_HEADLESS_SHELL_PATH=$chrome HYPERFRAMES_NO_TELEMETRY=1 HYPERFRAMES_SKIP_SKILLS=1
case \${1:-} in
  voix|transcrire) o=\$1; shift; exec python "$cible/outils/\$o.py" "\$@" ;;
  son) shift; PYTHONPATH=$cible/bruitages PYTHONDONTWRITEBYTECODE=1 NUMBA_CACHE_DIR=\${TMPDIR:-/tmp}/numba exec python -m earshot make "\$@" ;;
  modele) case \${2:-} in courbe) d=graph ;; trajet) d=map-route ;; telephone) d=breakdown ;; escalier) d=minimalistic-graphics ;; arbre) d=dan-koe ;; *) echo "courbe | trajet | telephone | escalier | arbre"; exit 1 ;; esac
    PATH=$cible/modeles-video/kit/bin:\$PATH PYTHONDONTWRITEBYTECODE=1 exec python "$cible/modeles-video/skills/\$d/build.py" "\${3:?fichier de données}" ;;
  essai-effets) shift; exec node "$cible/outils/essai-effets.mjs" "\$@" ;;
  hyperframes|ffmpeg|ffprobe|auto-editor|yt-dlp|python) exec "\$@" ;;
  essai) set -e # fabrique une courte vidéo avec toute la chaîne
    d=\$(mktemp -d); trap 'rm -rf "\$d"' EXIT; cp -r "$cible/essai/." "\$d"; cd "\$d"
    "\$0" voix "Bonjour. Le studio est prêt. Voix, sous-titres et montage, sur ton serveur." voix.wav
    hyperframes render . -o brut.mp4 --quiet
    "\$0" transcrire brut.mp4 sous-titres.ass --langue fr --mots 4
    ffmpeg -v error -y -i brut.mp4 -vf "subtitles=sous-titres.ass:force_style='FontSize=15,Alignment=2,MarginV=45,Outline=1'" -c:a copy final.mp4
    cd "\$OLDPWD"; mv "\$d/final.mp4" "\${2:-essai.mp4}"; ffprobe -v error -show_entries stream=codec_name,width,height:format=duration,size -of csv=p=0 "\${2:-essai.mp4}" ;;
  *) echo "media voix | transcrire | son | modele | essai-effets | hyperframes | ffmpeg | ffprobe | auto-editor | yt-dlp | python | essai"; exit 1 ;;
esac
F
chmod 755 "$commande"; chmod -R go=rX "$cible"; du -sh "$cible"
echo "Outils média installés. Essaie : media essai. Puis media essai-effets, pour rendre chaque effet une fois et écarter ceux qui échouent."
