---
name: noah-publication
description: Noah Studio. Prépare un reel monté pour Instagram et TikTok - range la vidéo dans un dossier, écrit 3 légendes courtes par plateforme (une phrase de son morceau + le titre et l'artiste, le lien en bio, ou « commente MOT et je t'envoie le son » ; la date de sortie si le son arrive bientôt), sans hashtags, et un pas-à-pas pour poster depuis l'ordinateur. L'artiste poste lui-même : rien n'est publié à sa place. Use when l'artiste dit "publie", "publication", "légende", "caption", "je poste comment", "prépare le post", "on prépare la légende", ou après un montage.
---

# La publication : légendes et pas-à-pas

L'artiste poste lui-même, depuis son ordinateur (ou son téléphone). Tu prépares tout dans un dossier. Tu ne publies jamais.
Scripts : `~/.claude/skills/noah-publication/scripts/`. Profil : `~/Documents/NoahStudio/artiste/profil.json`. Plan : `~/Documents/NoahStudio/artiste/plan.md`. Carnet : `~/Documents/NoahStudio/artiste/carnet.md`.
Tutoiement, réponses courtes, une question à la fois, boutons avec ton choix recommandé en premier.

## Règles
- **Rien n'est inventé ni supposé.** La phrase vient de ses paroles, mot pour mot, sans rien ajouter. Pas de genre, pas de « dispo partout », pas de date qu'il n'a pas donnée.
- **Son plan ne se modifie pas.** Tu y lis seulement : son ton, ses mots interdits, ses heures de publication, les conseils de son stratège. Une question de stratégie : « C'est à voir avec ton stratège. »
- **Pas de hashtags.** Pas de cover : la plateforme prend la première image du reel.
- **Jamais « va écouter »** ni formule de pub (« Découvrez », superlatifs, tiret cadratin). Emoji : aucun, sauf s'il en met toujours.
- **Tu ne postes jamais à sa place.** Tu ne te connectes pas à ses comptes.

## 1. Le reel
Le reel vient du montage (`~/Documents/NoahStudio/montage/exports/`) ou il le glisse ici. Plusieurs fichiers : boutons avec les noms, le plus récent en premier.
`node preparer.mjs <reel.mp4> --nom <son>` → `~/Documents/NoahStudio/publication/<date>-<son>/video.mp4`.

## 2. Deux questions (boutons, une à la fois, sautées si son plan ou son carnet y répond)
1. « Ton son est déjà sorti ? » : Déjà sorti (Recommandé) · Il sort bientôt (je te donne la date). Pas de date dans sa réponse : « Il sort quand ? (JJ/MM) ».
2. « Le mot à commenter pour recevoir le son ? » : <TITRE DU SON en majuscules> (Recommandé) · Un autre mot. Préviens en une ligne : « Ceux qui commentent ce mot attendent le son en message : tu leur envoies le lien. »

## 3. Les légendes (3 par plateforme, la recommandée en premier)
Ses paroles : `~/Documents/NoahStudio/artiste/paroles-<son>.txt`. Le passage du reel : `~/Documents/NoahStudio/montage/travail/paroles.txt` (prends la phrase de la VERSION 1 dedans si possible). Pas de fichier : demande-lui de coller ses paroles. Jamais de mémoire ni du web.
Une petite phrase de ses paroles (la plus forte, courte, celle qu'on entend dans le reel si possible), puis ` | `, puis l'un de ces formats :
- **Titre** : `phrase | Titre - Artiste`
- **Lien** (Instagram seulement) : `phrase | lien en bio`
- **Commentaire** : `phrase | commente "MOT" et je t'envoie le son`
- **Sortie bientôt** (seulement si une date est donnée) : `phrase | "Titre" nouveau single disponible le JJ/MM`
Son pas encore sorti : le format Commentaire seulement s'il a déjà un lien à envoyer (pré-sauvegarde) ; sinon prends Titre à la place.
Instagram : Titre · Lien · Commentaire (Sortie bientôt remplace Lien si le son n'est pas sorti).
TikTok : Titre · Commentaire · Titre avec une autre phrase (Sortie bientôt remplace la 3e si le son n'est pas sorti). Pas de « lien en bio » sur TikTok (pas disponible pour tous les comptes).
Ses paroles écrites priment : garde sa casse et ses apostrophes (j'suis, j'me). Chaque version a sa propre phrase.
Écris `legende-instagram.txt` et `legende-tiktok.txt` dans le dossier (VERSION 1 (recommandée), VERSION 2, VERSION 3). Colle les 6 légendes EN ENTIER dans ton dernier message. Il garde ou corrige ; ses mots priment.

## 4. Le pas-à-pas
Écris `A-POSTER.md` dans le dossier, **une action par ligne**, numérotée :
- En haut : où est le dossier (Documents > NoahStudio > publication > <date>-<son>), à quoi sert chaque fichier, et « Copie la ligne juste sous VERSION 1 (pas la ligne VERSION 1). »
- Heure : celle de son plan s'il en donne une ; sinon « poste quand tu es dispo pour répondre aux commentaires la première heure ».
- Une légende « commente » choisie : ajoute en bas « Réponds en message à chaque personne qui commente "MOT", avec le lien de ton son. »
- **Instagram (ordinateur)** : Ouvre instagram.com · Connecte-toi · « Créer » · « Publication » · « Sélectionner sur l'ordinateur » · Choisis video.mp4 · Une fenêtre dit que les vidéos sont partagées en reels ? « OK » · Ta vidéo s'affiche en carré ? Clique sur l'icône de recadrage (en bas à gauche de l'image) · Choisis « Original » · « Suivant » · « Suivant » · Ouvre legende-instagram.txt · Copie la ligne juste sous VERSION 1 · Colle-la dans la zone de légende · « Partager ».
- **TikTok (ordinateur)** : Ouvre tiktok.com/tiktokstudio/upload · Connecte-toi · Glisse video.mp4 dans la zone d'import (ou clique sur le bouton de la zone) · Efface le texte déjà écrit dans la description (souvent le nom du fichier) · Ouvre legende-tiktok.txt · Copie la ligne juste sous VERSION 1 · Colle-la · « Publier ».
- En bas : « Un bouton n'a pas ce nom ? Cherche le mot le plus proche. Toujours bloqué : fais une capture d'écran et montre-la à Claude. »
Ces étapes viennent de guides à jour (2026), pas d'une doc officielle : si l'artiste dit qu'un bouton n'existe pas, va voir avec lui et corrige ce fichier.

## 5. Livrer
Une ligne : le chemin du dossier + « Tout est prêt, tu n'as plus qu'à poster. » Puis les 6 légendes en entier.
Note dans le carnet : date, son, la légende qu'il a gardée, ce qu'il a changé. Lis ce carnet avant la publication suivante : ses corrections deviennent tes règles.

## Si ça bloque
- `ffmpeg` introuvable : « Il manque un outil. Dis : répare Noah Studio. »
- Il veut publier automatiquement : « Pour publier tout seul, Instagram et TikTok demandent un compte pro et une application validée. Ici, tu gardes la main : 2 minutes depuis l'ordinateur. »
