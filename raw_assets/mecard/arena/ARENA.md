# Visuels d'arène (`raw_assets/mecard/arena/`)

Une arène qui n'est pas le carré 9x9 porte une forme et peut porter un `Visual`. Le sim n'en connaît que la clé :
c'est l'UI qui la lit dans sa **liste de visuels d'arène** (`ui/look/arenaStyles.ts`, `ARENA_STYLES`). La liste est
complète et sans repli : une clé inconnue est une erreur. Une arène sans visuel, 9x9 compris, prend le sol de son
lieu (`ui/battle/arenaGrounds.ts`, `donjon` sans lieu), un carré avec la forme de sa boîte.

| Type | Ce que montre la scène 3D | Clés |
|---|---|---|
| `relief` | trois zones extrudées, avec leurs décorations | chaque thème sous sa clé (`navire`, `donjon`...) |
| `sheet` | une planche 2D (voir « L'image »), posée à plat au sol | `<thème>-2d` |

Une planche sans image ou mal dimensionnée est dessinée en aplats de la même forme.

## Les arènes en relief

Trois zones, chacune avec la texture de son dessus et de ses flancs, un rebord facultatif, une hauteur en mètres et
ses décorations : le sol (hauteur 0), le dehors, les trous. Un flanc va de la plus basse des deux zones à la plus
haute et prend la texture de la plus haute (celle du sol quand l'autre zone est en contrebas).

| Dehors | Thèmes et hauteur en mètres |
|---|---|
| murs, roche, fourré | `grotte` et `galerie` 1,4 ; `donjon` et `caveau` 1,3 ; `cale`, `taverne` et `tatami` 1,2 ; `sous-bois` 0,5 ; `cimetiere` et `jardin` 0,3 |
| eau, lave, vide | `marais` -0,3 ; `banquise` -0,4 ; `lac` -0,5 ; `enfer` et `basalte` -0,6 ; `navire` et `quai` -0,7 ; `tole` -1,2 ; `rempart` -2,5 |

Les hauteurs des trous et les décorations de chaque thème sont dans `ui/look/arenaReliefs.ts`.

- Textures des zones : `relief/<thème>/`, un mètre = 18 px, répétées tous les mètres : `sol`, `dehors` et `bloc`
  pour les dessus, `flanc` (entre le sol et le dehors), `flanc-bloc`, et `bord` pour le rebord. Chaque image porte
  son motif répété 3 x 3 ; le jeu n'en montre que le milieu, ombré comme une tuile parmi d'autres.
- Décorations : `relief/decor/`, 36 px par mètre. `pose: "stand"` les dresse face au sud, `"flat"` les couche.
  Elles sont semées par `ui/battle/scene/reliefDecor.ts`, toujours aux mêmes places pour une forme et un visuel,
  et ne comptent ni pour les règles, ni pour les clics, ni pour la vue.
- Générées par `node scripts/arenaArt/relief.mjs` et `node scripts/arenaArt/decors.mjs`, puis
  `npm run art -- mecard/arena` et `npm run assets`.
- Grosses décos (`LandmarkStyle`, `ui/battle/scene/reliefLandmarks.ts`) : de grandes images dressées, 36 px par
  mètre, avec un pied couché facultatif, propres au dehors ou aux trous d'un thème. Dehors, 2 au plus, une par
  côté, à l'ouest et à l'est puis au nord, jamais au sud ; dans les trous, les plus grands d'abord, si le trou
  contient leur rayon. Elles écartent les petits décors de leur place. Générées par
  `node scripts/arenaArt/landmarks.mjs`. Peindre un peu de leur dessus : la caméra plonge à 60°.
- L'occlusion ambiante est portée par le modèle (`ui/battle/scene/wallOcclusion.ts`) : chaque mur a au pied une
  face écrasée (1/3 m, au plus sa moitié) dont les sommets du bas sont assombris, et la zone la plus basse reçoit
  le long de lui une bande noire en dégradé. Les textures n'ont pas à la peindre.
- Une image manquante d'un relief est une erreur ; `arenaAssets.test.ts` le vérifie.
- Un nouveau thème : sa planche dans `themes.mjs`, ses faces dans `relief.mjs`, son relief dans
  `arenaReliefs.ts`, qui en donne les deux clés.

## La forme

Un `FightType` pose `arena: { shape, look? }`. `shape` est une `ArenaShape` (`sim/arena/ArenaShape.ts`), en
mètres : le contour du sol et les trous (obstacles au milieu). Un contour est une suite de points reliés par des
droites ou des arcs (`center` sur le point où l'arc arrive), ou un cercle.

- La forme est ramenée à l'origine : l'arène est la boîte du contour.
- Refusés : un contour qui se croise, un trou hors du sol, un côté de plus de 32 m (la recherche de chemin ne
  couvre pas plus).
- Les murs (`Arena.walls`) en sont tirés : une boîte fine le long de chaque côté, juste hors du sol, et un disque
  par trou rond. Aucune unité ne les représente. Le moteur physique les lit avec les bords de la boîte : ils
  arrêtent les pas, les tirs, les chemins et, dans le brouillard, la vue. Comme les bords, ils n'arrêtent pas les
  pas d'une unité qui n'est pas bornée par l'arène (`bounded: false`).
- La forme est sauvée dans la sauvegarde du combat (`arena.shape`).

## Le gabarit

`templateShape(rows, holes?)` fabrique la forme depuis une grille de caractères, 1 caractère = 1 mètre :

```ts
templateShape([
    "/MMMMM\\",
    "MMMMMMM",
    "MM#MMMM",
    "MMMMMMM",
    "(MMMMM)",
], [{ center: new Vector2(5, 2.5), radius: 0.8 }])
```

| Caractère | Case |
|---|---|
| `M` | sol |
| `#` | mur, ou extérieur |
| `/` `\` | demi-case de sol, coupée en diagonale |
| `(` `)` | quart de rond d'un mètre, qui arrondit un coin du sol à gauche, à droite |

- Le côté du sol d'une case coupée ou arrondie se lit sur les cases pleines voisines ; ambigu, il est refusé (dans
  un fichier `.ts`, `\` s'écrit `"\\"`).
- Le sol doit former une seule pièce, qui ne se touche pas par un coin.
- La marge de `#` autour ne compte pas.
- `holes` ajoute des piliers ronds, en mètres depuis le coin haut gauche de la boîte du sol.

Les arènes sont dans `sim/catalog/arenas/` (un fichier par étage, `builders.ts` pour les pièces de dessin) ; un
combat les liste dans le champ `arenas` de son `designed` ou `designedKits` et en tire une à chaque partie.
Chaque arène est un lieu de son étage (pont de galion, cale, quai, taverne pour le port...), sa forme et son
visuel pensés ensemble. Un combat peut aussi choisir lui-même dans son `populate`, avec `stage.arena(arène)`, à
faire avant d'y poser une unité.

Trois tailles, pour qu'on ne passe pas le combat à marcher : petit 6x6 (les `_NOOK`, premiers combats, 4 monstres
au plus), moyen 9x9 (le cas courant), grand 12x12 (le combat de boss de l'étage). Aucun côté au-delà de 12 m.

### Où se tiennent les unités

`stage.arena` rend un `Ground` (`sim/arena/Ground.ts`). `put(stage, monstre, colonne, rang)` et `lay(hazard,
colonne, rang)` donnent une intention (rang devant ou derrière, côté de 0 à 1) : le `Ground` tire un emplacement
parmi les meilleurs du sol, loin des murs, des trous et des unités déjà posées ; le groupe est placé de même, dans
le bas de l'arène. Les monstres tiennent dans la moitié nord. Un combat qui veut une place exacte la donne (`stand`
et `layAt` en cases, ou `pose.position`) : rien n'est alors tiré. Un hazard n'est pas un décor : ses corps jouent
des cartes et son pied doit tenir sur le sol. Les obstacles qui ne bougent pas viennent de la forme de l'arène : un
combat n'en ajoute que s'ils font son identité. Les rochers, que les poussées déplacent, se posent avec mesure.

## L'image

**Une seule image** par visuel, `<nom>.png`, de **21 x 12 cases** d'un mètre ; une case fait un nombre pair de
pixels (18 dans les visuels thématiques, soit 378 x 216). Elle tient deux blocs côte à côte, chacun une arène qui, posée telle
quelle, se réaffiche à l'identique. Sous le bloc de gauche, les trois dernières rangées ne servent pas.

À gauche, le **bloc droit** de 9 x 9 (`ARENA_SHEET`) :

```
#########
#MM###MM#
#MMMMMMM#
##M###M##
##M###M##
##M###M##
#MMMMMMM#
#MM###MM#
#########
```

À droite, le **bloc des diagonales** de 12 x 12 (`ARENA_SLANTS`), une salle et un poteau à pans coupés :

```
############
##/MMMMMM\##
#/MMMMMMMM\#
#MMM/##\MMM#
#MM/####\MM#
#MM######MM#
#MM######MM#
#MM\####/MM#
#MMM\##/MMM#
#\MMMMMMMM/#
##\MMMMMM/##
############
```

### Comment le jeu s'en sert

Une grille est collée à la forme de l'arène puis déformée jusqu'à elle (`ui/look/arenaGrid.ts`) : ses côtés
droits et à 45° suivent les murs, les courbes et les autres pentes tordent les cases. Chaque case est ensuite
découpée dans l'image selon ce qui l'entoure, quart par quart (`ui/look/arenaWarp.ts`). Les demi-cases et les
cases qu'une diagonale touche par un coin viennent du bloc de droite (`ui/look/arenaSlants.ts`). Plus loin que la
grille, chaque mètre montre la case profonde du côté dépassé.

| Où dans l'image (cases `x, y`) | Ce qu'elle montre |
|---|---|
| le cadre du 9 x 9 | les murs autour d'un sol, chaque côté avec son dessin |
| 4,0 (haut), 8,4 (droite), 4,8 (bas), 0,4 (gauche) | le fond d'un mur, loin du sol |
| les quatre murs qui dépassent du cadre | les murs autour d'un creux |
| le bloc du milieu, 3 à 5 | ce qui se dresse au milieu d'un sol (un obstacle sans creux) |
| le bloc de droite | les diagonales, du contour et d'un obstacle |

Pour que les cases se raccordent :

- le sol et les murs se répètent tous les mètres, dans les deux blocs, alignés sur les cases ;
- le bord entre sol et mur suit la limite des cases ; dans le bloc des diagonales, il passe par leurs coins et
  garde la même épaisseur, mesurée en travers ;
- une case plus étroite qu'un mètre est lue depuis son bord, le milieu coupé.

| Visuel | Sol / autour |
|---|---|
| `navire` | planches de pont / mer, caisses en bloc |
| `cale` | planches sombres / membrures de bois, tonneaux |
| `quai` | pavés / eau du port |
| `taverne` | parquet / lambris, comptoir et tables |
| `grotte`, `lac` | terre et cailloux / roche brute, ou eau noire |
| `banquise` | glace fendue / eau gelée, blocs |
| `galerie` | terre et traverses / roche sombre, caisses |
| `caveau`, `cimetiere` | dalles / briques, ou herbe sombre / terre, tombes |
| `enfer`, `basalte` | basalte / lave, ou basalte / lave, rocs |
| `marais` | vase / eau croupie, souches |
| `tatami`, `jardin` | nattes / lambris, ou gravier ratissé / mousse, rochers |
| `tole` | plaques rivetées / fosse sombre, machines |
| `sous-bois` | herbe / fourré, troncs |
| `donjon`, `rempart` | dalles / grand appareil, ou dalles / vide nocturne |

Les images sont **générées**, à 6 px par mètre (126 x 72) puis triplées par la chaîne de rendu : `node
scripts/arenaArt/arenaArt.mjs [thème]` écrit les `<nom>.pic.json` depuis les textures de
`scripts/arenaArt/themes.mjs` (un peintre de motif périodique d'un mètre pour le sol, l'autour, le bloc et le
bord), avec une carte de profondeur qui donne le volume (`"render": {"preset": "smooth_no_outline"}`). Pour un
nouveau visuel : ajouter un thème, lancer le script, `npm run art -- mecard/arena`, `npm run assets`, puis le
regarder dans le jeu.

La grille d'une forme est calculée à son premier affichage, une fois, en quelques dixièmes de seconde. Une forme
qu'aucune grille ne tient est dessinée en aplats. En jeu, `battle decor <visuel>` change le visuel du combat en
cours.

La forme reste la référence des murs et des hitbox : un mur est toujours dessiné là où il arrête. La
`coloration` du `Visual` recolore une planche comme pour un coup (voir `fx/FX.md`), pas un relief.

Les images sont rendues par `npm run art:changed` ; pas de contour (textures intérieures). À vérifier à l'oeil dans
le jeu : les tests ne voient pas l'image.

## L'affichage

| Couche | Vue normale | Vue tactique |
|---|---|---|
| vue | 3D inclinée (60°) | la même, sur un plan à plat |
| décor de l'arène ou du lieu, sur tout l'écran | oui | non |
| papier des cartes sous l'arène | non | oui |
| grille, jamais sur un mur | oui | oui |
| contour du sol à l'encre, 9x9 compris | non | oui |
| trait blanc autour des trous, comme au bord d'une unité mur | oui | oui |

Le brouillard ne voile que le sol : ni le décor autour, ni le dessus des obstacles.

La scène est rendue dans une texture (`ui/battle/scene/ArenaScene.ts`, par `BoardView.prepare`). Les marques du sol
(grille, brouillard, hitbox, zones, coups) sont dessinées à plat dans une autre, posée sur le sol. Les images
`feet`, `center` et `repeat` se dressent en billboards, `wall` est un volume, les autres modes restent couchés. Là
où un relief passe devant le sol, le sol, les marques et les unités se voient à travers. Cœurs, mots et flèches
sont écrits par-dessus.

## La caméra

L'arène occupe tout l'écran, les volets posés par-dessus, et la caméra est libre pour toute arène, 9x9 compris.
Les paliers de zoom sont des échelles entières des sprites (12, 24, 36 px par mètre), précédés de la vue
d'ensemble quand l'arène ne tient pas à 12. Au départ elle est centrée au plus grand palier où elle tient
entière ; sinon un 9x9 est montré entier et une plus grande arène à 12. Molette ou `+` `-` pour zoomer, le
passage d'un palier à l'autre étant animé (`ZOOM_TIME`), glisser ou ZQSD pour se déplacer : le milieu de la vue
reste sur l'arène élargie de 2 m (`SCROLL_PADDING`), ce qui amène toute case hors des volets. Seule une arène de
plus de 9 m suit l'unité sélectionnée ; un geste la retient jusqu'à la sélection suivante. Au bord de la zone
dégagée entre les volets : une ombre et un chevron du côté où l'arène sort de l'écran, et une flèche pour chaque
unité vue et ciblable hors champ ; la cliquer y mène.
