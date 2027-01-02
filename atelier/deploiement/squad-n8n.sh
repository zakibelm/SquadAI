#!/bin/bash
# Connecte Camille à n8n, ou retire l'accès. À lancer en root : squad-n8n connecter | retirer
set -euo pipefail
fichier=${ATELIER_CONNECTEURS:-/etc/squad-atelier/connecteurs.json} url=${N8N_URL:-https://n8n.xtream.space/mcp-server/http}
[[ $EUID -eq 0 ]] || { echo "À lancer en root."; exit 1; }
case ${1:-} in
  connecter)
    read -rsp "Jeton MCP de n8n (saisie masquée) : " jeton; echo
    [[ $jeton =~ ^[A-Za-z0-9._~+/=-]{20,4096}$ ]] || { echo "Jeton vide ou mal copié. Rien n'est changé."; exit 1; }
    # Le jeton passe par l'entrée standard : il n'apparaît pas dans la liste des programmes.
    code=$(printf 'header = "Authorization: Bearer %s"\n' "$jeton" | curl -sS -m 20 -o /dev/null -w '%{http_code}' -K - \
      -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
      -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"squad-n8n","version":"1"}}}' "$url") || true
    [[ $code == 200 ]] || { echo "n8n répond ${code:-rien} au lieu de 200. Rien n'est changé."; exit 1; }
    neuf=$(mktemp "$fichier.XXXXXX"); trap 'rm -f "$neuf"' EXIT
    printf '{"mcpServers":{"n8n":{"type":"http","url":"%s","headers":{"Authorization":"Bearer %s"}}}}\n' "$url" "$jeton" > "$neuf"
    chown root:squad "$neuf"; chmod 640 "$neuf"; mv "$neuf" "$fichier"
    systemctl restart squad-atelier.service; echo "n8n est connecté." ;;
  retirer) rm -f "$fichier"; systemctl restart squad-atelier.service; echo "Accès retiré. Révoque aussi le jeton dans n8n." ;;
  *) echo "Usage : squad-n8n connecter | retirer"; exit 1 ;;
esac
