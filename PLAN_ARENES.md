# Plan : arènes étendues (Dungeon of the Mecard)

Chemins sous `core/src/games/mecard/` sauf mention contraire. `phys/` = `sim/battle/physics/`.

## Contexte

Une arène est aujourd'hui un rectangle `Arena(width, height)` (9x9 partout via `ARENA_SIZE`), tout tient à l'écran avec un `meter` entier, la physique C/WASM ne connaît que `Disk` et `Box`.
Objectif : arènes plus grandes, de forme libre (couloirs, villages), avec objets complexes et caméra, sans changer les combats 9x9.

### Décisions

- Pas de collision par tuile : une arène est un contour en points (droites, arcs) et des trous ; murs, départs et rendu en sont tirés. Un gabarit ASCII enrichi (`M # / \ ( )`) le fabrique.
- Arènes relativement petites (ordre de 15 à 25 m) : pas de sur-ingénierie de perf.
- Zoom par paliers entiers ; souris complète + clavier, pas de tactile.
- Portes : obstacles neutres, inciblables ; au pire on les retire.
- Souffles non bloqués par les murs.
- ShadowStep traverse les murs et reboucle si l'arrivée sort de l'arène.
- IA et cartes de marche : on n'y touche pas (l'exploration vers le milieu et la marche en ligne droite restent).
- Caméra montée avant les objets.

## Faits du code qui orientent le plan

1. `Arena(w, h)` accepte déjà n'importe quelle taille ; seul `ARENA_SIZE = 9` (`run/formation.ts`) est figé (`StandardFight.ts:44`, `run/arena.ts`, `duel/duelBattle.ts`). `BoardView.fit` traite largeur et hauteur séparément.
2. Les décors sont des unités et la vision en tient compte : `Battle.fog` vaut `true` par défaut, `opaque` bloque la vue (`blockersAmong`), `WALL` (Box 3x0,5), `PILLAR`, `TORII`, `EXPLOSIVE_BARREL` existent (`catalog/hazards.ts`), `designed()` pose des hazards.
3. Chaque `Physics.create` recopie tous les corps. `travel` appelle `move` à chaque foulée et `move` appelle `spot` (deux `create`) : le coût est foulées x unités. Un seul `cast` teste bien plusieurs pas sur un groupe.
4. `Battle.clone()` resérialise tout (`loadBattle(this.save())`), utilisé par `LookaheadAi` : chaque unité de décor alourdit chaque clone.
5. Les positions ne sont écrites qu'à peu d'endroits (`relocate.ts`, `turn.ts`, `push/shown.ts` pour les aperçus).
6. Plafonds du moteur : `MAX_BODIES 1024` par groupe ; pathfinding `MAX_CELLS 16384` (~32 m de côté, lève au-delà) ; murs d'arène = `width/height` en dur dans le C et ~25 sites TS.
7. Les formes sont écrites en double, bit à bit (`Box.ts` et `shapes.h`) ; `sight.h` suppose des formes convexes.

## Visual d'arène

L'arène renvoie un `Visual`, interprété comme celui d'un coup : clé relative à `raw_assets/mecard/arena/`, JSON à côté de l'image, repli procédural, l'image s'adapte à l'arène. Le sim ne connaît aucun fichier (clé libre, existence vérifiée en test) ; l'UI résout `mecard/arena/<clé>.png`.

- Une seule image par visuel, sans JSON, en deux blocs (droit et diagonales), teinte par `coloration`.
- Pose : une grille collée à la forme et déformée jusqu'à elle, chaque case découpée dans l'image.
- Un seul Visual pour toutes les arènes au début, pas de contenu par archétype avant d'avoir jugé le rendu.
- Alignement : la forme est la référence unique des murs et des hitbox, l'image se cale dessus, jamais l'inverse. Vérification à l'oeil dans le jeu.
- Sans image : sol et murs en aplats de la même forme, jamais invisible. Les 9x9 existants gardent leur rendu actuel.
- Format et découpe : `raw_assets/mecard/arena/ARENA.md`.

## Corrections de revue

- Les murs appartiennent à l'arène (`Arena.walls`), ce ne sont pas des unités. Porte : unité inciblable mais détruite par les dégâts de zone.
- IA qui explore vers le milieu : le milieu de la boîte peut être un mur ou un trou ; à vérifier dès l'étape 0 sur un L et un couloir.
- Le vide dans la boîte est toujours entouré de murs ; lister les sites qui lisent `width/height` (~25) et ceux à rendre sensibles au masque (`relocate`, `summon`, `ShadowStep`, `leap`, poussées).
- Étape 0 : seuil chiffré (clone ou round au-delà de X fois le coût 9x9) qui déclenche l'Option 1.
- Sauvegarde et réseau : la sauvegarde porte la clé de l'arène, le masque en est dérivé.

## Comparaison des approches

- **Option 0 (abandonnée) :** les murs en unités du décor. Elle alourdissait chaque clone et faisait passer les murs pour des corps.
- **Option 1 (retenue) : les murs appartiennent à l'arène.** La forme donne une boîte fine par côté et un disque par trou rond (`Arena.walls`), écrits dans un groupe à part que le groupe physique pointe (`setWalls`) : collisions, tirs, chemins et vue les lisent avec les bords de la boîte. La sauvegarde porte la forme.
- **Option 2 (écartée) :** primitif grille/tuile dans le C : escaliers de normales, non convexe donc décomposition obligatoire pour la vision, double implémentation bit à bit, sauvegarde lourde.
- **Hitbox composée** (`Compound` : parties convexes en repère local, tourne avec l'unité) : seulement quand un objet en a besoin ; en C, corps convexes liés, sans toucher `shapes.h`/`sight.h`.

## Game design

Forces
- Brouillard et `opaque` existent : murs et angles créent des décisions (rompre la ligne de vue, flanquer, embuscade) sans règle nouvelle.
- Couloirs : poussées et chocs (`violent.ts` blesse les deux corps), barils près des murs.
- Une porte inciblable détruite par souffle ou choc crée un enjeu de placement.

Risques
- Impasses et combats plus longs : garder des lignes de vue et des chemins courts.
- Caméra et information cachée : le suivi automatique ne suit que les unités vues par l'équipe affichée.
- Lisibilité à l'échelle : à 20 m le `meter` tombe (`MIN_METER` 6) ; la caméra ne s'active que si l'arène ne tient pas lisiblement, sinon rendu identique.
- Cartes réglées pour 9x9 : passe de `sim` sur chaque arène.
- Contenu : chaque arène coûte du dessin ; trois archétypes d'abord (cour avec murs, couloir avec salle, bâtiment avec porte) pour juger le gameplay.

## État au 2 décembre 2026

| Étape | État |
|---|---|
| 0. Mesure | Faite : `npm run cli -- bench arena`, résultats plus bas (mesurés sur les anciennes arènes d'essai). |
| 1. Taille par combat | Faite : un combat choisit son arène dans `populate` (`stage.arena`), le carré 9x9 par défaut. Duel et bac à sable restent en 9x9. |
| 2. Arène libre | Faite : contour avec arcs, diagonales et trous, gabarit enrichi. |
| 3. Rendu | Faite et branchée dans `BoardView`. Visuels thématiques écrits (voir `ARENA.md`). À juger en jeu. |
| 4. Caméra | Faite (`ui/battle/BoardCamera.ts`, `BoardCameraInput.ts`). À juger en jeu. |
| 5. Objets | À faire. |
| 6. Moteur C | Faite : les murs appartiennent à l'arène. |
| 7. Contenu et équilibrage | Contenu posé : 51 arènes thématiques (4 à 5 par étage, `sim/catalog/arenas/`) et 19 visuels ; tous les combats des étages (monstres, kits, élites, boss) tirent leur arène parmi celles de leur liste. Aucun équilibrage mesuré : passe de `sim` à faire. |

### Contenu (étape 7)

- Un combat dit ses arènes (`designed({ arenas: [...] })`, `designedKits`) ; il n'en connaît pas l'étage. Il peut aussi appeler `stage.arena(...)` lui-même dans `populate`.
- `Ground` (`sim/arena/Ground.ts`) place les monstres, le groupe et les hazards à partir d'une intention (rang, côté) : emplacement tiré parmi les meilleurs candidats du sol, écart garanti, pied des hazards sur le sol. Un combat qui veut un emplacement exact le donne (`stand`, `layAt`, `pose.position`).
- Hasard : l'arène, les emplacements, et un renfort (30 %, le plus faible des monstres du combat, `Design.reinforced`, par défaut pour les `BATTLE`).
- Premières couches (départ à 0) : arène de 11 x 11 m, la plus petite de l'étage.
- Les sept arènes d'essai du rendu (`pierre`, `rempart` d'origine, `rivages`) ne servent plus ; leurs formes vivent dans `test/src/fixtures/arenaShapes.ts` pour les tests de grille et de découpe.

### Rendu (étape 3)

Chemins sous `ui/look/`. Une grille est collée à la forme puis déformée jusqu'à elle, et chaque case est découpée
dans l'image. La déformation est voulue ; tout se calcule pendant la partie, rien n'est précalculé.

| Fichier | Rôle |
|---|---|
| `arenaWalk.ts`, `arenaSteps.ts`, `arenaTrack.ts` | les boucles de la forme dans la grille, et leurs points le long des murs |
| `arenaRuler.ts` | lignes posées sur les côtés droits, les poteaux et les losanges |
| `arenaExact.ts` | boucles à 45° et losanges repris tels quels |
| `arenaBevel.ts` | coins des courbes coupés en diagonale |
| `arenaGrid.ts` | lissage, choix entre quelques jeux de lignes, lignes ajoutées par paquets (avec leur reflet si la forme est symétrique) |
| `arenaWarp.ts`, `arenaSlants.ts` | découpe dans l'image, bloc droit et bloc des diagonales |

| Arène d'essai (visuel `pierre`) | Déformation moyenne du sol | Calcul de la grille et du dessin |
|---|---|---|
| galerie, poudrière | 0 % | 50 à 60 ms |
| cour | 4 % | 75 ms |
| caveau | 4 % | 160 ms |
| clairière | 24 % | 310 ms |
| cratère | 28 % | 250 ms |
| étoile | 43 % | 250 ms |

La déformation compare l'image affichée à l'image dessinée (0 % intacte, 100 % deux fois étirée ou écrasée). Les
temps sont le meilleur de 3 passages, mesurés sur une machine chargée.

**Reste à faire**

- Juger le rendu en jeu : aucun des visuels thématiques n'y a encore été regardé.
- Mesurer l'équilibrage des arènes de 15 à 19 m face au 9x9 (`sim`), régler leurs tailles.
- Étoile : pointes haute et basse étirées, prix du losange central.
- Cratère : dessin des petits poteaux ronds illisible, quelques petits triangles retournés près d'un disque,
  quelques cases de sol jusqu'à 1,37 m.
- Le calcul se fait au premier affichage d'une arène, d'où une courte pause.
- Les règles de choix des lignes sont réglées sur les arènes actuelles : vérifier chaque nouvelle forme.
- Un mur ni droit ni à 45° reste déformé (pointes de l'étoile, flèches).

**Pistes écartées pour la vitesse** (mesurées, à ne pas refaire sans raison)

- Calculer les lignes à l'avance : refusé, le calcul doit rester dynamique.
- Essayer chaque ligne sur une grille entière : 60 à 80 grilles par arène courbe, trop lent.
- Moins de passes de lissage seules : qualité instable.
- Classer les lignes proposées par les cases étirées autour : cratère nettement moins bon.

**Tests** : arènes, combat et commandes 311 sur 311. Suite complète du 30 novembre : 8 échecs sur 8663, dont 2
dépassements de délai qui passent relancés seuls ; les 6 autres touchent l'IA (`LookaheadPaths`, `walk`),
l'ambiance (`unitEffects`) et les décors parallax (image `monster-park` absente).

### Mesure (deux passages, rapport au carré 9x9)

| Mesure | / 9x9 vide | / 9x9 à 3 piliers |
|---|---|---|
| clone | ×1,3 à ×2,0 | ×1,0 à ×1,5 |
| round | ×2,1 à ×3,3 | ×1,6 à ×2,5 |
| décision de l'IA | ×1,7 à ×2,3 | ×1,3 à ×1,7 |
| recherche de chemin (1 à 3,4 ms) | ×9 à ×24 | ×9 à ×21 |

À traiter : le round dépasse ×2 face au 9x9 à piliers (galerie, cour une fois sur deux), et la recherche de chemin a monté depuis les murs précédents (×8 à ×12).

## La 3D (3 décembre 2026)

Tout le rendu de l'arène passe par une scène 3D (voir `raw_assets/mecard/arena/ARENA.md`). Fait : la liste des
visuels, la vue inclinée, les unités dressées, le relief des 19 thèmes, leurs textures et leurs décorations. Le
navire est validé en jeu ; les autres sont à juger (`battle decor <thème>` face à `battle decor <thème>-2d`).
Reste : mesurer les appels de dessin et le temps d'image sur la plus grande arène.

## Étapes

0. **Mesure et prototype jouable, sans moteur.** `npm run cli -- sim` avec une arène rectangulaire plus grande et des `WALL` posés à la main ; chiffrer clone, round, `pathTo`. Décide de l'Option 1.
1. **Taille d'arène par combat.** `FightType.arena?` lu par `StandardFight`, `run/arena.ts`, `duelBattle` ; `formation.ts` relatif à l'arène ; pathfinding : grille tirée de la boîte englobante, cellule agrandie au-delà de `MAX_CELLS` (jamais d'exception). 9x9 identiques.
2. **Arène libre.** `sim/arena/` : `ArenaShape` (contour, trous, murs, points de départ) et `templateShape` ; `Arena` garde la boîte englobante, porte les murs et lit la forme (`inside/clamped` pour `relocate`, `summon`, `ShadowStep`) ; ShadowStep traverse et reboucle.
3. **Rendu de l'arène.** `Visual` d'arène (section dédiée) découpé le long d'une grille déformée jusqu'à la forme ; aplats par défaut ; fond custom optionnel (`raw_assets/mecard/parallax/METHOD.md`).
4. **Caméra (a : caméra, zoom, déplacement ; b : suivi et indicateurs de bord).** `BoardCamera` appliquée dans `BoardView.fit`, inactive si l'arène tient lisiblement ; palier de zoom entier ; suivi de l'unité active vue par l'équipe via `onSelect` (à côté de `hud.follow`), jamais au simple survol, suspendu par tout geste manuel ; molette = zoom autour du pointeur, glisser = déplacer (seuil vs clic), flèches/ZQSD = scroll, +/- zoom, touche recentrer / bascule suivi ; indicateurs de bord pour unités hors champ ; masquage et clip des widgets (`ArenaHearts`, `StatusList`, particules, ambiance) ; `Fog` limité à la zone visible ; contours de hitbox en cache. Prototype dans `AnimationBenchScreen`.
5. **Objets.** Porte cassable (Box, opaque, coeurs, inciblable), barils posés ; hitbox composée seulement si besoin.
6. **Murs de l'arène dans le moteur** : `setWalls` dans `engine.c`, lu par les chevauchements, les trajets, les lignes, les chemins et la vue.
7. **Contenu et équilibrage.** Trois archétypes ; `sim` ; ajustements de cartes.

## Fichiers principaux

`sim/battle/Arena.ts`, `Battle.ts`, `pathfinding.ts`, `hazard/`, `catalog/hazards.ts`, `fight/{FightType,StandardFight}.ts`, `run/{formation,arena}.ts`, `duel/duelBattle.ts`, `mecanic/{relocation,summon,leap}`, `card/subs/movement/ShadowStep.ts`, `floor/fights/designed.ts`, `sim/arena/` (dont `Ground.ts`), `sim/catalog/arenas/`, `ui/battle/{BoardView,ArenaView,BattleScreen,Fog}.ts`, `ui/hud/ArenaHearts.ts`, `ui/look/arena*.ts`, `ui/look/AnimationBenchScreen.ts`. Étape 6 seulement : `phys/*.h`, `engine.c`, `Physics.ts`, `save/battleSave.ts`.

## Vérification

- `npm run test:changed` à chaque étape, `npm test` à la fin, tests dans `test/src/` aux mêmes chemins ; pas de test sensible au seed (boucler jusqu'à l'état final avec grand plafond, vérifier des invariants).
- Non-régression : combats 9x9 rejoués identiques.
- Nouveaux tests : compilation gabarit vers rectangles + masque (trous, plusieurs régions) ; `relocate`/`summon`/`ShadowStep` sur forme libre ; pathfinding sur grande arène sans exception ; porte détruite libère vision et chemin ; chaîne de barils ; `BoardCamera` (`unitAt` sous caméra, 9x9 inchangé, suivi sans révéler l'invisible).
- Perf : banc de l'étape 0 comparé après chaque étape.
- UI : lancer le jeu et vérifier à l'oeil caméra, suivi, hints, fonds (les tests ne voient pas le visuel ; serveurs Vite parfois périmés) ; `debug anim` pour le banc.
