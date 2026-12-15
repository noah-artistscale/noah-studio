---
name: noah-veille
description: Noah Studio. Veille concurrentielle pour un artiste qui manque d'idées - repère des artistes proches de lui sur TikTok et Instagram, lit les vraies vues de leurs vidéos (TikTok gratuit ; Instagram via Treg ou via son Chrome connecté), trouve celles qui marchent au-dessus de la moyenne de leur compte, regarde leurs 3 premières secondes, puis lui donne 10 idées adaptées à son univers, sans jamais toucher à son plan. Use when l'artiste dit "idées", "trouve-moi des idées", "veille", "quoi poster", "je sais pas quoi filmer", "je bloque", "ce qui marche", "regarde ce que fait <artiste>", "analyse <artiste>", "Treg", "connecte Instagram".
---

# La veille : des idées tirées de ce qui marche vraiment

Le but : qu'il ne reste jamais bloqué, et qu'il apprenne à trouver ses idées seul.
Ses idées servent à remplir une case de son plan quand il bloque. **Le plan ne change pas.**

## 0. Avant
- Lis `~/Documents/NoahStudio/artiste/profil.json`, `plan.md` (lecture seule) et `carnet.md` s'il existe. Pas de plan : lance d'abord le skill `noah-studio` (premier lancement).
- Chaque plan est différent. Retiens ce que le sien contient vraiment, parmi : son genre, son positionnement, ses formats de contenu, ses lieux, sa façon de filmer, un élément signature, ce qui est interdit, les conseils de son stratège, son son à pousser. Ce qui n'y est pas ne devient pas une règle.

## 1. Quels artistes regarder
Boutons : « Trouve-les pour moi (Recommandé) » · « J'ai des noms ».
- **Il a des noms** : prends leurs @ TikTok et Instagram (ou leurs liens).
- **Tu les trouves** : cherche sur le web (WebSearch) 5 artistes du même genre et de la même langue : 3 artistes en développement, proches de lui, et 2 références plus connues. Jamais 5 stars : ce qui marche pour une star (sa notoriété) ne marche pas pour lui. Trouve leurs @ TikTok et Instagram, et dis en 1 ligne pourquoi chacun.

## 2. Lire les vraies vues

### TikTok (gratuit, toujours)
`node ~/.claude/skills/noah-veille/scripts/veille.mjs tiktok @compte1 @compte2 ... --n 20 --images`
- 1 à 3 minutes : lance-le en arrière-plan et dis-le-lui en 1 ligne.
- `PAS TROUVÉ` : vérifie le @ sur le web, relance. Toujours rien : remplace l'artiste.

### Instagram (au choix de l'artiste)
Lis `artiste/profil.json` → `instagram` : `"treg"`, `"chrome"` ou absent. Absent : boutons, puis écris son choix dans `profil.json` :
- « **TikTok seulement** (Recommandé pour commencer) » : gratuit, rien à installer.
- « **Treg** » : fiable, quelques centimes. Compte Treg à lui, payé d'avance, 1 $ offert à l'inscription (environ 1 400 lectures Instagram), sans abonnement. C'est Treg qui facture, pas Claude.
- « **Mon Chrome** » : gratuit, Claude lit Instagram dans son Chrome où il est connecté. Plus lent. Instagram peut limiter un compte qui ouvre trop de profils d'affilée.

**Avec Treg**
1. Pas encore branché (aucun outil Treg disponible) : lance `claude mcp add --transport http treg https://treg.to/mcp/`, puis dis-lui : « Ferme et rouvre Claude, tape /mcp, choisis treg et connecte-toi (Google, GitHub ou un code par mail). Écris "c'est fait". »
2. Vérifie le solde avec l'outil `balance` de Treg. Annonce le coût avant de lancer : « 5 comptes, environ 0,01 $. »
3. Pour chaque compte, l'outil `call` avec l'id `treg.instagram.user.reels` et `{"username":"<compte sans @>","limit":20}`. Un id disparu : `catalog_search` « an Instagram account's reels with view counts », puis `catalog_get` pour les paramètres et le prix.
4. Recopie chaque reel dans `~/Documents/NoahStudio/veille/<date>/instagram.json` au format : `[{"plateforme":"instagram","compte":"@x","url":"<lien du reel>","vues":<nombre>,"date":"AAAA-MM-JJ","legende":"...","video":"<lien mp4 s'il est donné>"}]`. Seulement les champs vraiment présents dans la réponse : un nombre de vues absent = reel ignoré, jamais estimé.
5. `node .../veille.mjs classer "<chemin de instagram.json>" --images`

**Avec son Chrome**
1. Pas d'outils Claude in Chrome dans la session : « Installe l'extension Claude dans Chrome : https://chromewebstore.google.com/detail/claude/fcoeoabgfenejglbffodgkkbkcdhcgfn , puis connecte-toi à ton Instagram dans Chrome. Ensuite ferme Claude, relance-le avec `claude --chrome`, et écris "c'est fait". » (offre Claude payante nécessaire)
2. Pour chaque compte (5 au plus par veille) : ouvre `https://www.instagram.com/<compte>/reels/`, attends que la grille charge, lis le nombre de vues affiché sur chaque reel et son lien. 12 à 20 reels, sans faire défiler plus de 2 fois. Attends quelques secondes entre deux comptes.
3. Tu ne cliques sur rien d'autre : pas de like, pas d'abonnement, pas de message. Une page de connexion, ou une alerte d'Instagram : arrête-toi et dis-le.
4. Même fichier `instagram.json` (sans `video`), puis `node .../veille.mjs classer "<chemin>" --images` (les images Instagram peuvent manquer sans Treg : ce n'est pas grave).

Résultat : `~/Documents/NoahStudio/veille/<date>/resultats.md` (+ `donnees.json`, + `images/`).

## 3. Comprendre ce qui marche
- Une vidéo « au-dessus » = 3 fois ou plus la médiane de son propre compte (la vidéo du milieu, ni la meilleure ni la pire). Comparer un artiste à lui-même, c'est ce qui sépare une bonne idée d'un compte déjà gros.
- Pas de vidéo à 3 fois : prends les 5 meilleures et dis-le honnêtement.
- Regarde les images des 3 premières secondes (`images/*.jpg`, 4 images côte à côte) et les titres. Pour chacune, écris en 1 ligne ce qu'on voit, ce qu'on lit et ce qu'on entend au début.
- Écris les 3 points communs qui reviennent (le cadre, l'accroche, le lieu, le format).

## 4. Les 10 idées
Chaque idée part d'une vraie vidéo de la veille, et la transpose dans SON univers. Format exact :
```
### <n>. <titre court>
Inspirée de : <compte> · <vues> vues (<x> fois sa médiane) · <lien>
Pour quelle case de ton plan : <pilier ou jour du plan> (ou « en réserve »)
Accroche A : <ce qu'on voit et lit dans les 2 premières secondes>
Accroche B : <une autre façon de commencer>
On filme : <le plan concret, dans son univers (lieux, lumière, élément signature, si son plan en donne)>
```
Règles :
- Tout ce que son plan fixe est respecté dans chaque idée : élément signature visible, lieux, lumière, façon de filmer, jamais ce qui est interdit, conseils du stratège (exemple : « sans montrer ton visage » = mains, dos, silhouette, ombre).
- Rien d'inventé sur sa vie : un texte à l'écran qui affirme un souvenir ou un fait (« j'ai écrit ça après… ») devient une question ou [à compléter].
- Faisable seul : téléphone posé, ou tenu d'une main. Jamais « tes deux mains » avec la caméra à l'épaule.
- Aucune accroche (A ou B) qui commence comme une autre.
- On copie une idée, jamais une vidéo : pas sa musique, pas son texte, pas ses images.

## 5. Vérifier avant de montrer
Relis avec cette grille. Un NON = tu corriges avant de montrer :
1. Chaque idée cite une vraie vidéo avec son lien et ses vues ? 2. Ce que son plan fixe (signature, lieux, lumière, interdits) est respecté partout ? 3. Les conseils du stratège sont respectés ? 4. Rien n'est demandé que son plan ne dit pas ? 5. Rien d'inventé sur sa vie ? 6. Tout se tourne seul ? 7. Aucune accroche qui commence pareil ? 8. Aucune idée qui demande de changer son plan ?

## 6. Livrer
- Écris tout dans `~/Documents/NoahStudio/veille/<date>/idees.md` (les comptes lus, les 3 points communs, les 10 idées).
- Dans le chat : les 3 points communs en 3 lignes, puis les 3 meilleures idées en entier, puis « Les 10 sont dans ton dossier NoahStudio/veille. »
- Puis boutons : « Laquelle tu tournes ? » (les 3 titres).
- Une astuce pour trouver ses idées seul, tirée de cette veille (exemple : « Regarde les 2 premières secondes de la meilleure vidéo d'un artiste que t'aimes. Demande-toi ce que ça donne chez toi, dans ton univers. »).

## Ce que la veille ne fait pas (dis-le s'il demande)
- Des vues ne sont pas des écoutes : la veille dit ce qui attire l'œil. Son plan dit quoi mesurer.
- Les vues de TikTok sont arrondies (4,2 M) : assez précis pour comparer.

## Si ça bloque
- `yt-dlp` ou `ffmpeg` introuvable, ou une erreur yt-dlp qui revient : « Il manque un outil. Dis : répare Noah Studio. »
