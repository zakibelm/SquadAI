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
npm install --prefix "$cible/node" --ignore-scripts --no-fund --no-audit --silent hyperframes@0.10.87 gsap@3.15.0
install -m 644 "$ici"/outils/media/*.py "$cible/outils/"; rm -rf "$cible/essai"; cp -r "$ici/outils/media/essai" "$cible/essai"

prendre() { # adresse, fichier, empreinte facultative
  [[ -s $cible/modeles/$2 ]] || { curl -fsSL --retry 3 -o "$cible/modeles/$2.part" "$1"; [[ -z ${3:-} ]] || echo "$3  $cible/modeles/$2.part" | sha256sum -c --quiet; mv "$cible/modeles/$2.part" "$cible/modeles/$2"; }
}
k=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0 h=https://huggingface.co
prendre $k/kokoro-v1.0.onnx kokoro-v1.0.onnx 7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5
prendre $k/voices-v1.0.bin voices-v1.0.bin bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d
for x in onnx onnx.json; do prendre $h/rhasspy/piper-voices/resolve/main/ar/ar_JO/kareem/medium/ar_JO-kareem-medium.$x ar_JO-kareem-medium.$x; done
for x in config.json model.bin tokenizer.json vocabulary.json preprocessor_config.json; do prendre $h/mobiuslabsgmbh/faster-whisper-large-v3-turbo/resolve/main/$x whisper/$x; done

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
  hyperframes|ffmpeg|ffprobe|auto-editor|yt-dlp|python) exec "\$@" ;;
  essai) set -e # fabrique une courte vidéo avec toute la chaîne
    d=\$(mktemp -d); trap 'rm -rf "\$d"' EXIT; cp -r "$cible/essai/." "\$d"; cd "\$d"
    "\$0" voix "Bonjour. Le studio est prêt. Voix, sous-titres et montage, sur ton serveur." voix.wav
    hyperframes render . -o brut.mp4 --quiet
    "\$0" transcrire brut.mp4 sous-titres.ass --langue fr --mots 4
    ffmpeg -v error -y -i brut.mp4 -vf "subtitles=sous-titres.ass:force_style='FontSize=15,Alignment=2,MarginV=45,Outline=1'" -c:a copy final.mp4
    cd "\$OLDPWD"; mv "\$d/final.mp4" "\${2:-essai.mp4}"; ffprobe -v error -show_entries stream=codec_name,width,height:format=duration,size -of csv=p=0 "\${2:-essai.mp4}" ;;
  *) echo "media voix | transcrire | hyperframes | ffmpeg | ffprobe | auto-editor | yt-dlp | python | essai"; exit 1 ;;
esac
F
chmod 755 "$commande"; chmod -R go=rX "$cible"; du -sh "$cible"
echo "Outils média installés. Essaie : media essai"
