---
name: noah-montage
description: Noah Studio. Monte un reel 9:16 pour un artiste, sans logiciel de montage - cale ses rushs sur le vrai son de son morceau, remet l'image droite et la recadre, corrige les couleurs si elles sont ternes, coupe sur le rythme quand il y a plusieurs rushs, affiche ses paroles mot par mot dans sa police et sa couleur. Les paroles viennent de lui (il les colle, recommandé) ou d'une transcription automatique gratuite. Use when l'artiste dit "monte", "montage", "monte cette vidéo", "fais-moi un reel", "cale sur mon son", "paroles", "sous-titres", "mes paroles", "voici mes paroles", "transcris", "range ma clé ElevenLabs", "clé ElevenLabs", ou glisse des rushs vidéo et/ou un son.
---

# Le montage : ses rushs, son vrai son, ses paroles

Tout se fait ici, sans logiciel de montage. L'artiste reçoit un fichier .mp4 prêt à poster.
Scripts : `~/.claude/skills/noah-montage/scripts/`. Son profil : `~/Documents/NoahStudio/artiste/profil.json` (nom, couleur, police, son).
Tutoiement, réponses courtes, une question à la fois, boutons avec ton choix recommandé en premier.

## Règles
- **Le son du reel, c'est toujours son vrai son** (le fichier du morceau), jamais le son du micro de la caméra.
- **Rien n'est inventé.** L'accroche vient de ses paroles ou de lui. Pas de texte qu'il n'a pas validé.
- **Ses paroles priment.** Ce qu'il écrit est affiché tel quel, sans correction d'orthographe ou de style.
- **Tu montres un aperçu avant le rendu final.** Il tranche au visuel.
- Son plan n'est jamais modifié. Une question de stratégie : « C'est à voir avec ton stratège. »

## 0. Quel genre de vidéo ? (boutons)
- **Moi à l'écran (Recommandé si il a des rushs)** : ses rushs calés sur son son (étapes 1 à 7).
- **Vidéo lyricale sans moi** : ses paroles sur des vidéos de fond (étape 2 bis), pas besoin de se filmer.

## 1. Ce qu'il te donne
- **Ses rushs** (une ou plusieurs vidéos) et **son son** (mp3 ou wav du morceau). Copie-les dans `~/Documents/NoahStudio/montage/rushs/` et `montage/sons/`. Le son est déjà dans `profil.json` ? Demande juste si c'est bien ce morceau (boutons).
- Pas de profil (couleur, police) ? Lance d'abord le premier lancement de `noah-studio`.

## 2. Caler les rushs sur le son
`node caler.mjs <son> <rush1> <rush2>... --json ~/Documents/NoahStudio/montage/cale.json`
- `OK` : le rush est calé (il dit où il commence dans le son, et la zone bien calée).
- `DOUTEUX` : ce rush ne colle pas à ce son (autre morceau, pas de son, playback trop bas). Il est laissé de côté. Dis-le en une ligne, avec le nom du fichier.
- Aucun rush OK : demande-lui si c'est le bon son (boutons).

## 2 bis. Vidéo lyricale : le fond (boutons)
- **Vidéos libres de droits (Recommandé)** : tu cherches des plans qui collent à l'ambiance de ses paroles et de sa DA.
  `node fonds-stock.mjs "<mots en anglais>" --n 6` (ex. « man walking alone city night », « rain window », « neon street »). Fais 2 recherches d'ambiances différentes, regarde une planche d'images, garde 4 à 6 plans cohérents, copie-les dans `~/Documents/NoahStudio/montage/fonds/<son>/`.
  Évite les plans avec un visage reconnaissable en gros plan, une marque ou un logo visible.
  Il faut sa clé Pixabay (gratuite) une seule fois : « Ouvre https://pixabay.com/api/docs/, crée un compte gratuit ou connecte-toi : ta clé s'affiche sur la page (Your API key). Copie-la, écris "copié". » À « copié » : `node cle.mjs ranger pixabay`. (Pexels marche aussi s'il a déjà une clé : `node cle.mjs ranger pexels`. Les nouvelles clés Pexels sont en pause.)
  Crédit facultatif : `credits.txt` dans le dossier, à mettre en légende s'il veut.
- **Fond uni** : la couleur du style (ou la sienne), zéro vidéo. Option `--fond-uni` (ou `--fond-uni #RRGGBB`).
- **Ses propres plans** : il glisse des vidéos sans lui dedans (paysages, ville) ; copie-les dans un dossier.
Au montage : `--fond <dossier>` au lieu de `--cale`. Pas de calage : les plans changent sur le rythme (`--mesures 1` = toutes les mesures).

## 3. Choisir le passage
Montre en une ligne la plage couverte par ses rushs (ex. « tes vidéos couvrent de 0:45 à 1:30 du son »). Propose 2 passages de 12 à 20 s (boutons), le premier = celui où il chante le refrain ou la phrase la plus forte. Il peut donner ses propres secondes.
Avant de choisir, regarde une planche d'images du rush (ffmpeg) : évite un passage où l'image est noire (main devant l'objectif) ou floue.

## 4. Les paroles : il choisit (boutons)
Question : « Les paroles à l'écran, on fait comment ? »
- **Je te donne mes paroles (Recommandé)** : c'est lui qui écrit, donc zéro faute de mot.
- **Transcription automatique** : rapide, mais l'outil peut se tromper de mot. Tu lui montres le texte à relire avant le rendu.
- **Pas de paroles** : juste l'accroche, ou rien.

### a. « Je te donne mes paroles »
Dis-lui en une ligne : « Colle tes paroles ici, comme tu les chantes : une ligne = une phrase à l'écran, refrain écrit en entier à chaque fois. La chanson entière, c'est OK : je trouve le bon passage tout seul. »
Range-les telles quelles dans `~/Documents/NoahStudio/artiste/paroles-<son>.txt` (réutilisées au prochain reel du même son, sans les redemander).
`node paroles.mjs <son> --debut <s> --fin <s> --texte <fichier> --sortie ~/Documents/NoahStudio/montage/travail`
- Le script écoute le passage, retrouve ses lignes et prend le moment exact de chaque mot. Il garde ses mots à lui.
- Il dit « passage trouvé : lignes X à Y » et combien de mots il a entendus. Montre-lui les lignes retenues (paroles.txt) en une fois.
- `DOUTEUX` (moins de la moitié des mots entendus) : les paroles ne collent pas au passage. Demande s'il a collé le bon morceau (boutons).

### b. « Transcription automatique »
`node paroles.mjs <son> --debut <s> --fin <s> --sortie ~/Documents/NoahStudio/montage/travail`
Montre-lui `paroles.txt` et demande : « C'est bon, ou tu corriges ? » (boutons : C'est bon · Je corrige). S'il corrige : il recolle le texte juste, et tu repasses en mode a avec ce texte.

### c. Plus précis avec ElevenLabs (facultatif)
Gratuit par défaut. S'il a une clé ElevenLabs rangée (`node cle.mjs test` répond `OK`), ajoute `--elevenlabs` en mode a : le moment de chaque mot est encore plus précis.
**Ranger sa clé** (« range ma clé ElevenLabs ») :
1. « Ouvre https://elevenlabs.io/app/developers/api-keys, crée une clé, copie-la. Écris "copié". » (boutons : Copié · Plus tard)
2. À « copié » : `node cle.mjs ranger`. `OK` : « Clé rangée dans le coffre de ton ordinateur, jamais dans un fichier. » `VIDE` ou `PAS_UNE_CLE` : « Le presse-papier ne contient pas la clé, recopie-la puis écris copié. »
3. Jamais la clé dans le chat, dans un fichier ou dans une commande.

## 4 bis. Le style (planche d'aperçus, boutons)
1. Fais la planche sur SES paroles et SES fonds (1 à 2 min) :
   `node galerie-styles.mjs --son <son> --paroles <paroles.json> (--fond <dossier> | --fond-uni | --cale <cale.json>)` → `~/Documents/NoahStudio/polices/styles.png`.
2. Montre-la, puis demande son style en 2 questions à boutons (4 choix max chacune) : d'abord la famille, puis le style.
   - **Tout le texte** : `brat-justifie` (Brat Justifié), `brat-ligne` (Brat Une Ligne), `affiche-choc` (Affiche Choc), `etirement` (Étirement), `lueur-vhs` (Lueur VHS), `minimal` (Minimal), `vague-elegante` (Vague Élégante), `neon` (Néon).
   - **Un mot à la fois** : `karaoke` (Karaoké), `mot-vedette` (Mot Vedette), `flash-horreur` (Flash Horreur).
   - **Mise en page libre** : `colonnes` (Colonnes Étroites), `mots-disperses` (Mots Dispersés), `collage` (Collage Éditorial), `choc-vibrant` (Choc Vibrant), `lettres-geantes` (Lettres Géantes).
3. Au montage : `--style <nom>`.
Couleur : l'accent de chaque style (lueur, néon, étiquette, contour, mot fort) = la couleur de sa DA (son profil). Jamais une couleur imposée. Autre couleur : `--couleur-style #RRGGBB`.
Brat = la typo. Sur une vidéo, l'image garde ses vraies couleurs avec une légère teinte de sa DA ; sur fond uni, le fond prend sa couleur de DA.
Les vidéos de fond gardent leur vraie lumière : aucun style n'éclaircit une nuit.
Choc Vibrant et Flash Horreur flashent une fois par phrase : préviens-le si son public est sensible aux flashs.

## 5. L'aperçu, puis le rendu
**Orientation et cadrage** : regarde une image du rush. Filmé couché ? `--rotation 90` (tête à gauche) ou `--rotation -90` (tête à droite). Sujet pas au centre : `--cadrage` de 0 (garde la gauche) à 1 (garde la droite), 0.5 par défaut.
**Accroche** (facultative) : 3 à 5 mots qui donnent une raison de rester, pas la parole chantée au même moment (sinon elle fait doublon). Tirée de son univers ou donnée par lui, jamais inventée sur sa vie. Propose-en 2 (boutons) + « Pas d'accroche ».

Aperçu rapide :
`node montage.mjs --son <son> --cale <cale.json> --debut <s> --fin <s> --paroles ~/Documents/NoahStudio/montage/travail/paroles.json --accroche "<texte>" --rotation <r> --apercu`
Montre 4 images de l'aperçu sur une planche, puis : « On garde ? » (boutons : Rendu final · Je change un truc).
Puis le rendu final : même commande sans `--apercu`. Le fichier va dans `~/Documents/NoahStudio/montage/exports/`.

Options utiles : `--mesures 1` (coupes plus rapides entre rushs, 2 par défaut), `--majuscules non`, `--etalonnage non` (si ses couleurs sont déjà travaillées).
Le script corrige seul une image plate ou terne (rush filmé en log). Il ne touche pas à une image déjà contrastée.

## 6. Vérifier avant de livrer
Avant de lui donner le fichier, vérifie toi-même :
- 1080x1920, la bonne durée (ffprobe).
- Une planche de 6 images : image droite, visage cadré, pas d'image noire, couleurs correctes.
- 3 mots de paroles : l'image au moment du mot montre bien ce mot en couleur.
Un point raté : corrige et refais, il ne voit pas une version ratée.

## 7. Livrer
Une ligne : le chemin du fichier + « Prêt à poster depuis ton ordinateur. » Puis propose la suite (bouton) : « On prépare la légende ? » (skill `noah-publication`).
Note dans `~/Documents/NoahStudio/artiste/carnet.md` : date, son, passage, ce qu'il a changé (ex. « préfère sans accroche »). Lis ce carnet au début du montage suivant.

## Si ça bloque
- `ffmpeg` ou `whisper` introuvable : « Il manque un outil. Dis : répare Noah Studio. » (relance l'installation).
- Une erreur : cause en une ligne, corrige, recommence. Jamais « c'est fait » sans avoir regardé le résultat.
