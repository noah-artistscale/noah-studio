# Noah Studio

Ton assistant pour tenir ton plan de contenu, directement dans Claude Code.
- **Idées** : ce qui marche en ce moment chez des artistes proches de toi (TikTok et Instagram).
- **Montage** : tes rushs calés sur ton vrai son, coupés sur le rythme, avec tes paroles à l'écran dans ton style. Ou une vidéo lyrics sans toi, sur des images libres de droits.
- **Publication** : tes légendes prêtes à coller, et le pas-à-pas pour poster.

Tu gardes la main : rien n'est publié à ta place, ton plan n'est jamais modifié.

## Installer (5 à 15 min sur Windows, 15 à 30 min sur Mac)
1. Ouvre Claude Code.
2. Colle le lien de cette page et écris : **installe-moi ceci**.
3. Réponds aux questions. Quand c'est fini, écris : **noah studio**.

Il te faut : un ordinateur Windows 10/11 ou Mac (macOS 14 ou plus récent), environ 2 Go de place sur Windows (6 Go sur Mac), et sur Mac un compte administrateur (celui avec lequel tu installes tes apps).

---

## Pour Claude : comment installer

Tu installes Noah Studio pour un artiste, souvent débutant. Tutoiement, phrases courtes, une seule action à lui demander à la fois. Fais tout ce que tu peux toi-même. Annonce la durée au début : 5 à 15 minutes sur Windows, 15 à 30 minutes sur Mac, selon sa connexion.

1. **Récupère le kit** dans `~/Documents/NoahStudio/.kit` :
   - Le dossier existe déjà : `git -C ~/Documents/NoahStudio/.kit pull`.
   - Le dossier existe sans `.git` (kit pris en zip) : retélécharge le zip et remplace le dossier `.kit`.
   - Sinon : `git clone https://github.com/noah-artistscale/noah-studio.git ~/Documents/NoahStudio/.kit`. Pas de git (sur un Mac neuf, `git` ouvre une fenêtre « outils de développement » : ferme-la) : télécharge le zip du dépôt (https://github.com/noah-artistscale/noah-studio/archive/refs/heads/main.zip) et décompresse-le à cet endroit.
2. **Lance l'installeur en arrière-plan** (il télécharge environ 1 Go sur Windows, 2 à 3 Go sur Mac) et dis où il en est à chaque ligne `ETAPE` :
   - Windows : `powershell -ExecutionPolicy Bypass -File "$HOME\Documents\NoahStudio\.kit\install\install.ps1"`
   - Mac : `bash ~/Documents/NoahStudio/.kit/install/install.sh`
3. **S'il bloque** :
   - Mac, `BESOIN_HOMEBREW` (sortie 2) : « Ouvre l'app Terminal, colle cette ligne, appuie sur Entrée. Tape ton mot de passe du Mac (rien ne s'affiche quand tu tapes, c'est normal), puis Entrée. Il demande encore d'appuyer sur Entrée pour continuer : appuie. Ça peut durer plusieurs minutes. Écris "c'est fait" quand il a fini. » Donne la ligne officielle de https://brew.sh : `/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"`. Puis relance l'étape 2.
   - Windows, une fenêtre demande l'autorisation d'installer : « Clique sur Oui dans la fenêtre qui vient de s'ouvrir. »
   - Mac, une fenêtre demande l'accès au dossier Documents : « Clique sur Autoriser. »
   - Une ligne `ERREUR` : dis la cause en une ligne, corrige si tu peux, relance. Ne dis jamais « c'est installé » sans avoir vu `TOUT EST PRÊT`.
4. **Fin** : l'installeur affiche `TOUT EST PRÊT`. Dis : « C'est installé. Ferme Claude, rouvre-le, puis écris : noah studio. » (Claude doit redémarrer pour voir les nouveaux skills.)

**Mettre à jour ou réparer** (« mets à jour Noah Studio », « répare Noah Studio ») : refais les étapes 1, 2 et 4. Ses fichiers dans `~/Documents/NoahStudio/` (plan, profil, carnet, vidéos) ne sont jamais touchés.

### Ce que l'installeur met sur l'ordinateur
| Outil | À quoi il sert |
|---|---|
| Node | fait tourner les scripts du kit |
| ffmpeg (avec libass) | monte les vidéos et incruste les paroles |
| yt-dlp | lit les vues des vidéos TikTok publiques pour la veille |
| whisper.cpp + modèle large-v3-turbo | transcrit les paroles quand l'artiste ne les donne pas (gratuit, sur l'ordinateur) |
| polices Google Fonts | les polices des styles de paroles (licence libre OFL), téléchargées à l'installation |

Les skills vont dans `~/.claude/skills/` (noah-studio, noah-veille, noah-montage, noah-publication). Les fichiers de l'artiste vont dans `~/Documents/NoahStudio/`.
Optionnel, proposé plus tard par les skills : une clé Pixabay (images de fond gratuites), une clé ElevenLabs (transcription plus précise), Treg ou l'extension Claude in Chrome (veille Instagram).
