#!/bin/bash
# Noah Studio : installation sur Mac.
# Lancer depuis le dossier du kit : bash install/install.sh
# Installe ce qui manque (Node, ffmpeg-full, yt-dlp, whisper-cpp + modèle), copie les skills, crée les dossiers, vérifie tout.
# Code de sortie 2 = Homebrew manque (à installer par l'artiste dans le Terminal, il demande son mot de passe).
set -e
KIT="$(cd "$(dirname "$0")/.." && pwd)"
NOAH="$HOME/Documents/NoahStudio"
WHISPER="$NOAH/.outils/whisper"

# Homebrew (pas toujours dans le PATH d'un terminal non interactif)
# /opt/homebrew (Apple Silicon) en dernier : c'est lui qui gagne s'il y a les deux
for b in /usr/local/bin/brew /opt/homebrew/bin/brew; do if [ -x "$b" ]; then eval "$("$b" shellenv)"; fi; done
if ! command -v brew >/dev/null 2>&1; then echo "BESOIN_HOMEBREW"; exit 2; fi
# brew (et donc node) aussi dans les prochains terminaux et dans Claude après redémarrage
BREW="$(command -v brew)"
for f in "$HOME/.zprofile" "$HOME/.bash_profile"; do grep -qs 'brew shellenv' "$f" || echo "eval \"\$($BREW shellenv)\"" >> "$f"; done

# 1. Les programmes (ffmpeg-full : la version avec libass, pour incruster les paroles)
for p in node ffmpeg-full yt-dlp whisper-cpp; do
  if brew list --formula "$p" >/dev/null 2>&1; then echo "OK     $p déjà là"; continue; fi
  echo "ETAPE  installation de $p"
  brew install --quiet "$p" >/dev/null || { echo "ERREUR $p ne s'est pas installé. Relance l'installation."; exit 1; }
done

# 2. Modèle de transcription large-v3-turbo (548 Mo, le meilleur sur le rap français)
mkdir -p "$WHISPER"
if ! ls "$WHISPER"/ggml-*.bin >/dev/null 2>&1; then
  echo "ETAPE  téléchargement du modèle de transcription (548 Mo, quelques minutes : c'est normal si rien ne bouge)"
  curl -L --fail -s -o "$WHISPER/ggml-large-v3-turbo-q5_0.bin.part" "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo-q5_0.bin" || { rm -f "$WHISPER/ggml-large-v3-turbo-q5_0.bin.part"; echo "ERREUR téléchargement du modèle coupé. Relance l'installation."; exit 1; }
  [ "$(wc -c < "$WHISPER/ggml-large-v3-turbo-q5_0.bin.part")" -gt 500000000 ] || { rm -f "$WHISPER/ggml-large-v3-turbo-q5_0.bin.part"; echo "ERREUR modèle incomplet. Relance l'installation."; exit 1; }
  mv "$WHISPER/ggml-large-v3-turbo-q5_0.bin.part" "$WHISPER/ggml-large-v3-turbo-q5_0.bin"
fi

# 3. Les skills dans Claude
mkdir -p "$HOME/.claude/skills"
for s in "$KIT"/skills/*/; do
  n="$(basename "$s")"
  rm -rf "$HOME/.claude/skills/$n"
  cp -R "$s" "$HOME/.claude/skills/$n"
  echo "OK     skill $n"
done

# 4. Dossiers, polices et vérification
echo "ETAPE  vérification"
node "$KIT/install/verifier.mjs"
