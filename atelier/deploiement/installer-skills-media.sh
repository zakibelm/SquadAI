#!/bin/bash
# Assemble les skills studio-video et contenu-social : notre consigne, et les annexes de texte de projets libres à un commit fixe.
# Aucun script de ces projets n'est installé. À lancer en root depuis un clone du dépôt.
set -euo pipefail
ici=$(cd "$(dirname "$0")/../.." && pwd) cible=${SKILLS_CIBLE:-/home/squad/.claude/skills} compte=${SKILLS_COMPTE:-squad}
t=$(mktemp -d /tmp/skills-media.XXXXXX); trap 'rm -rf "${t:?}"' EXIT
prendre() { # dépôt, commit, dossiers
  local d=$t/src/${1#*/}; mkdir -p "$d"; git -C "$d" init -q; git -C "$d" remote add origin "https://github.com/$1.git"
  git -C "$d" sparse-checkout set --no-cone "${@:3}" '/LICENSE*'; git -C "$d" fetch -q --depth 1 --filter=blob:none origin "$2"; git -C "$d" checkout -q FETCH_HEAD
}
H=12ece28b9923c53496e561b9c169b561441789f9 M=eaa73411fc299ef205c89ada88f0d74f018378d1 I=d03c56bb598be770c60b201f94237e5d1a4268a6 Y=a2feb2104981a375ffd4f87ee04f4f5344ac43c6 K=47035bbd89c1b472dc54c011189d234d68e9c234 O=cdf36a075870201b164c1d865c00dbf7243c9ac0 B=42b6d8eea7a1f035579f54b3848f94871e408d20 T=b4e8fcce35837ea6e91ff745311e19771a64cc14
prendre heygen-com/hyperframes $H /skills/hyperframes/references
prendre iart-ai/motion-skills $M /skills/animation-principles /skills/motion-art-direction
prendre Jakeschincariol/instagram-agent-skill $I /skills/ig-reel /skills/ig-caption /skills/ig-carousel
prendre Jakeschincariol/youtube-agent-skill $Y /skills/yt-shorts /skills/yt-package
prendre coreyhaines31/marketingskills $K /skills/ad-creative /skills/marketing-psychology
prendre OpenMontageInc/OpenMontage $O /skills/creative
for x in talking-head podcast short critique final-review titles thumbnails graphics-plan hook-fit dialogue-pass; do V+=("/skills/vibe-edit-$x"); done
prendre paytonbilodeau/vibe-edit $B "${V[@]}"
prendre blotato/contentskills $T /skills/viral-hooks /skills/post-grader /skills/post-writer /skills/repurpose
s=$t/src v=$t/studio-video c=$t/contenu-social
cp -r "$ici"/outils/skills/{studio-video,contenu-social} "$t/"; mkdir -p "$v/references/types" "$v/references/production" "$v/references/montage" "$c/references"
# Une annexe n'est pas un skill : on retire son en-tête.
corps() { awk 'NR==1&&/^---/{h=1;next} h&&/^---/{h=0;next} !h' "$1" > "$2"; [[ -s $2 ]]; }
h=$s/hyperframes/skills/hyperframes/references
for x in format motion look captions overlays types/vertical types/explainer types/launch types/data types/character; do corps "$h/$x.md" "$v/references/$x.md"; done
corps "$s/motion-skills/skills/animation-principles/SKILL.md" "$v/references/principes-animation.md"
corps "$s/motion-skills/skills/animation-principles/references/easing-curves.md" "$v/references/courbes.md"
corps "$s/motion-skills/skills/motion-art-direction/references/direction-playbook.md" "$v/references/direction-artistique.md"
for x in short-form storytelling long-form cinematic commercial-product-video sound-design typography data-visualization broll-planning; do corps "$s/OpenMontage/skills/creative/$x.md" "$v/references/production/$x.md"; done
for x in "${V[@]##*vibe-edit-}"; do corps "$s/vibe-edit/skills/vibe-edit-$x/SKILL.md" "$v/references/montage/$x.md"; done
i=$s/instagram-agent-skill/skills y=$s/youtube-agent-skill/skills k=$s/marketingskills/skills
corps "$i/ig-reel/SKILL.md" "$c/references/reel.md"; cp "$i/ig-reel/hooks.json" "$c/references/accroches.json"
corps "$i/ig-caption/SKILL.md" "$c/references/legende.md"; corps "$i/ig-carousel/SKILL.md" "$c/references/carrousel.md"
corps "$y/yt-shorts/SKILL.md" "$c/references/shorts.md"; corps "$y/yt-package/SKILL.md" "$c/references/titre-miniature.md"
corps "$k/ad-creative/SKILL.md" "$c/references/publicite.md"; corps "$k/marketing-psychology/SKILL.md" "$c/references/psychologie.md"
corps "$k/ad-creative/references/hook-system.md" "$c/references/accroches-pub.md"; corps "$k/ad-creative/references/static-ad-templates.md" "$c/references/formats-pub.md"; corps "$k/ad-creative/references/platform-specs.md" "$c/references/limites-plateformes.md"
corps "$s/contentskills/skills/viral-hooks/SKILL.md" "$c/references/cent-accroches.md"; corps "$s/contentskills/skills/post-grader/SKILL.md" "$c/references/noter.md"
corps "$s/contentskills/skills/post-writer/SKILL.md" "$c/references/ecrire.md"; corps "$s/contentskills/skills/repurpose/SKILL.md" "$c/references/decliner.md"
source_de() { printf '## %s\n\nhttps://github.com/%s, commit %s. Extraits de texte ; en-têtes retirés, fichiers renommés.\n\n```\n' "$1" "$1" "$2"; cat "$s/${1#*/}"/LICENSE*; printf '```\n\n'; }
{ printf '# Sources et licences\n\n'; source_de heygen-com/hyperframes $H; source_de iart-ai/motion-skills $M; source_de OpenMontageInc/OpenMontage $O; source_de paytonbilodeau/vibe-edit $B; } > "$v/references/SOURCES.md"
{ printf '# Sources et licences\n\n'; source_de Jakeschincariol/instagram-agent-skill $I; source_de Jakeschincariol/youtube-agent-skill $Y; source_de coreyhaines31/marketingskills $K; source_de blotato/contentskills $T; } > "$c/references/SOURCES.md"
mkdir -p "$cible"
for n in studio-video contenu-social; do
  rm -rf "${cible:?}/${n:?}"; cp -r "$t/$n" "$cible/$n"; chmod -R u=rwX,go=rX "$cible/$n"; chown -R "$compte:" "$cible/$n"
  echo "$n : $(find "$cible/$n" -type f | wc -l) fichiers"
done
