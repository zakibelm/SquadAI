#!/bin/bash
# Installe ou met à jour l'atelier sur le serveur. À lancer en root : installer.sh <commit complet de main>
# Le code de l'atelier appartient à root : le compte squad, où travaillent les agents, ne peut pas le modifier.
set -euo pipefail
version=${1:?Donne le commit complet à installer}
[[ $version =~ ^[0-9a-f]{40}$ ]] || { echo "Commit complet requis (40 caractères)."; exit 1; }
[[ $EUID -eq 0 ]] || { echo "À lancer en root."; exit 1; }
cible=/usr/local/lib/squad/atelier site=/etc/nginx/sites-available/squadai.z12.agency
copie=/root/atelier-avant-$(date +%Y%m%d-%H%M%S); mkdir -m 700 "$copie"
id squad >/dev/null; [[ -d /home/squad/SquadAI/mandats ]]; runuser -u squad -- mkdir -p /home/squad/SquadAI/studio; runuser -u squad -- env HOME=/home/squad sh -c 'cd && claude --version'

neuf=$(mktemp -d /usr/local/lib/squad/.atelier.XXXXXX); trap 'rm -rf "$neuf"' EXIT
git -C "$neuf" init -q; git -C "$neuf" fetch -q --depth 1 https://github.com/zakibelm/SquadAI.git "$version"; git -C "$neuf" checkout -q FETCH_HEAD
rm -rf "$neuf/.git"; chown -R root:root "$neuf"; chmod -R u=rwX,go=rX "$neuf"
if [[ -d $cible ]]; then mv "$cible" "$copie/atelier"; fi
mv "$neuf" "$cible"; trap - EXIT

install -d -m 755 /etc/squad-atelier
[[ -f /etc/squad-atelier/appareils.json ]] || echo '[]' > /etc/squad-atelier/appareils.json
chmod 644 /etc/squad-atelier/appareils.json
install -m 644 "$cible"/atelier/deploiement/squad-atelier.{socket,service} "$cible"/atelier/deploiement/squad-media.socket "$cible"/atelier/deploiement/squad-media@.service /etc/systemd/system/
# Reprend aussi les dossiers masqués propres à ce serveur, déjà listés pour Camille.
mkdir -p /etc/systemd/system/squad-atelier.service.d
{ echo '[Service]'; grep '^InaccessiblePaths=' /etc/systemd/system/squad-camille.service; } > /etc/systemd/system/squad-atelier.service.d/serveur.conf
cat > /usr/local/sbin/squad-appareil <<'F'
#!/bin/sh
ATELIER_DOSSIER=/var/lib/squad-atelier ATELIER_APPAREILS=/etc/squad-atelier/appareils.json exec node /usr/local/lib/squad/atelier/atelier/appareil.mjs "$@"
F
chmod 755 /usr/local/sbin/squad-appareil
install -m 755 "$cible"/atelier/deploiement/squad-n8n.sh /usr/local/sbin/squad-n8n
systemctl daemon-reload; systemctl enable -q --now squad-atelier.socket squad-media.socket; systemctl restart squad-atelier.service
sleep 2; systemctl is-active squad-atelier.service
code=$(curl -s -o /dev/null -w '%{http_code}' --unix-socket /run/squad-atelier.sock http://atelier/api/etat); [[ $code == 401 ]] || { echo "L'atelier répond $code au lieu de 401 : nginx n'est pas modifié."; exit 1; }

cp -a "$site" "$copie/nginx.conf"
cp "$cible/atelier/deploiement/nginx-squadai.conf" "$site"
if ! nginx -t; then cp -a "$copie/nginx.conf" "$site"; echo "Configuration nginx refusée : l'ancienne est remise."; exit 1; fi
systemctl reload nginx
echo "Atelier installé ($version). Version précédente : $copie"
