# Outil en ligne de commande

Sous-projet `command_line/`, dépend de `core` (`@game/core`). Sert à consulter les catalogues de Dungeon of the Mecard pendant le développement de nouvelles cartes, kits, monstres, objets : voir ce qui existe avant d'ajouter, éviter les doublons de nom, reprendre le ton des descriptions.

## Commandes

Depuis la racine du repo :

```
npm run cli -- catalogs                    # les catalogues et leur taille
npm run cli -- list <catalogue>            # les noms, un par ligne
npm run cli -- list <catalogue> --desc     # "Nom: description", une ligne par entrée
npm run cli -- list all [--desc]           # tous les catalogues, groupés
npm run cli -- sim [options]               # combats aléatoires en masse : winrates, équipes, kits custom
npm run cli -- --help
```

`sim` est documenté à part dans [SIM.md](SIM.md) ; `npm run cli -- sim --help` en donne le résumé.

## Évolution des poids de `funnel`

```
npm run cli -- evolve --state poids.json [--rounds 3] [--situations 270] [--minutes 9] [--signals a+b]
```

Cherche les poids des heuristiques de `funnel` par sélection naturelle (`evolve --help` liste les options). Chaque génération tire des jeux de poids autour d'une moyenne, les note tous **sur la même chose**, puis rapproche la moyenne et la dispersion des meilleurs. Par défaut, seuls 8 poids sont cherchés (`--signals`), les autres gardant leur valeur.

- **Notation par situations** (`--rounds 3`) : la moyenne du moment joue de nouveaux combats, chacun photographié avant un de ses rounds tiré au hasard. Chaque jeu de poids joue ensuite 3 rounds depuis chaque situation ; sa note est ce que le `RoundJudge` (notation standard) a gagné. Ce juge est réglé autrement que celui des IA : un cœur du héros y vaut `--own-life` (0,5, pour qu'échanger des coups paie et que fuir ne paie pas) et une victoire `--win` (5 au lieu de 1000).
- **Notation par combats entiers** (`--rounds 0`) : 1 pour une victoire (sans départage aux points), plus 0,25 × la part de vie retirée aux adversaires.

Un travail de plus de 10 s est abandonné, son thread relancé, et le combat écarté pour tous les jeux de poids. Les descriptions de `--match` doivent mettre un héros seul en premier côté alliés : c'est lui que les poids pilotent dans une situation.

Le fichier `--state` est écrit après chaque génération : relancer la même commande reprend la recherche, et `--generations` plus grand la prolonge. À la fin, les poids trouvés et les poids par défaut jouent les mêmes combats entiers jamais vus (`--validation`), puis la commande écrit les poids sous la forme `--ai "funnel(…)"`, prête pour `sim`.

## Réglage final du `funnel` simple

```
npm run cli -- tune meet --dir <dossier> --champions <fichier> --start <noms>
npm run cli -- tune screen --dir <dossier> [--champions <fichier> --start <noms>]
npm run cli -- tune search --dir <dossier> [--minutes 8] [--total 16] [--last-fights 480]
npm run cli -- tune final --dir <dossier> [--champions <fichier>] [--also <dossier>]
npm run cli -- tune validate --dir <dossier>
npm run cli -- tune report --dir <dossier> [--also <dossier>]
```

Règle les poids de la variante simple (`nbChainIsValid:30;nbChainCanBeGood:10;nbChainSeemsGood:1;nbChainIsGood:1;positions:start`) sur quatre suites de combats (`tune --help`) : chaque kit seul contre des monstres (part 3), chaque kit seul en duel miroir contre la même variante aux poids par défaut (part 3), chaque kit avec un allié tiré au sort contre des monstres (part 1), et avec un allié contre deux kits menés par les poids par défaut (part 1). Les équipes sont la minorité : les poids sur les alliés s'y apprennent. Chaque étape lit ce que la précédente a écrit dans `--dir`. Les suites ont changé le 30 novembre 2026 : une recherche commencée avant ne se reprend pas, changer de `--dir`.

| Étape | Ce qu'elle fait |
|---|---|
| `meet` | des champions (`--champions`) et le mélange de ceux de `--start` jouent les mêmes combats |
| `screen` | garde les poids qui changent au moins 3 % des choix (18 au plus), et à partir de 1 % ceux que les champions ne pèsent pas pareil ; `damage` et `foeDamage` restent fixes ; `--only a,b,c` ne regarde que ces poids (une recherche par lots) ; `--threshold P` change le seuil de 3 % (0 cherche tout, 18 au plus) |
| `search` | sélection naturelle par paires symétriques, la moyenne pondérée par le rang, de plus en plus de combats (`--last-fights`) ; la relancer la reprend |
| `final` | les champions, les défauts et les moyennes trouvées jouent les mêmes combats ; les 2 meilleurs challengers rejouent |
| `validate` | le meilleur challenger contre le premier champion donné (sinon les défauts) sur des combats jamais vus : adopté s'il gagne au-delà de la marge (les suites pondérées par leur part) sans perdre plus d'1 point dans aucune suite, équipes comprises ; contrôle en duel contre `random` |
| `report` | les poids d'une recherche (départ, moyenne, dispersion) ; avec `--also <autre recherche>`, ceux que les deux voient converger vers 0 sont à retirer (voir `HEURISTICS.md`) |

`--champions` lit un fichier `[{"name": ..., "weights": {...}}]`, le premier étant celui à battre. `--start Hérisson+Renard` fait partir `screen` et `search` du milieu de ces champions, chacun réécrit avec `damage` et `foeDamage` à 1 (multiplier tous les poids d'un étage ne change pas ses choix) ; sans `--start`, la recherche part des poids par défaut.

La note d'un combat est celle de `evolve` par combats entiers. Le miroir du Médecin de la peste, qui ne finit pas, est écarté des duels.

## Banc des arènes

`npm run cli -- bench arena` joue les mêmes unités dans le carré 9x9, vide puis avec 3 piliers, puis dans chaque arène à gabarit (`sim/catalog/arenas/`), sur un seul thread, et écrit chaque ligne dès qu'elle est mesurée : le temps médian d'un `clone` du combat, d'un round joué par l'IA du deck, d'une recherche de chemin et d'une décision de la meilleure IA (moyenne de toutes les unités), avec son rapport aux deux carrés. Au-delà de ×2 sur `clone`, `round` ou `decision`, voir l'étape 6 de `PLAN_ARENES.md`.

## Conversion

```
npm run cli -- convert <type>:<nom> <cible> [--run a..b] [--bite a..b] [--main a..b] [--pool n]
```

Types (sources) : `monster`, `pet`, `kit`, `booster`, `module`, `beast`. Cibles : les mêmes, plus `fusion` (un collage de la chaîne qui représente l'unité, nommé « Estoc de Gobelin »), `merged` (le mélange le plus identitaire) et `element` (un élément fait de l'unité : une potion contre, une potion ou des cœurs pour). Ces trois-là peuvent ne rien donner : la sortie dit alors pourquoi (« aucun mélange possible », « aucun élément possible : pas d'effet positif »). Convertit une chose d'un type en une chose d'un autre (`convert pet:Loup beast`, `convert monster:Gobelin module`, `convert monster:Gobelin fusion`) avec l'analyse de `core/src/games/mecard/sim/analysis/`. La sortie montre la source, le profil de chaque carte (course, morsure, visée... avec ce que la carte a fait seule face à un mannequin), puis le résultat. Les options changent la longueur de la chaîne de course, de morsure, principale, ou la taille du pool (familier, booster) ; sans option, ce sont les valeurs par défaut du type cible (`Kind.defaults`).

Astuce : `npm run cli --silent -- list cards` supprime les lignes d'en-tête de npm (`> cli`, `> node ...`).

`npm run cli` construit d'abord un bundle JavaScript avec Vite (`command_line/dist/`), qui compile aussi les fichiers C comme le moteur physique des combats, puis le lance. Les threads de `--jobs` lancent `dist/worker.mjs`.

## Catalogues

| Catalogue | Source (`core/src/games/mecard/sim/catalog/`) | Contenu de `--desc` |
|---|---|---|
| `cards` | `ALL_CARDS` | la description de la carte |
| `kits` | `ALL_KITS` | cartes, objets, usables du kit |
| `monsters` | `ALL_MONSTERS` | PV, pioche, taille si définie, cartes, objets si présents |
| `fights` | `allFightTypes()` | la catégorie (combat, élite, boss) et la description du combat |
| `hazards` | `ALL_HAZARDS` | la description du hazard et les cartes qu'il joue |
| `pets` | `ALL_PETS` | comme `monsters` |
| `items` | `ALL_ITEMS` | la description de l'objet |
| `usables` | `ALL_USABLES` | la description de l'usable |
| `boosters` | `ALL_BOOSTERS` | les tirages (`2 parmi [...]`) |

Pour ajouter un catalogue : une entrée dans `CATALOGS` de `command_line/src/catalogs.ts`.

## Format de sortie

Texte brut UTF-8, sans couleur, dans l'ordre du catalogue. Les erreurs vont sur stderr avec le code de sortie 1.

`list <catalogue>` :

```
Gobelin
Archer
```

`list <catalogue> --desc` : une ligne par entrée. Les descriptions sont rendues comme dans le jeu (`mecardDisplay`), leurs retours à la ligne remplacés par un espace.

```
Estoc: Transperce tout sur 2 m devant : 2 dégâts + force à chaque unité.
Gobelin: PV 4, pioche 3, cartes [Chemin, Avancer, Avancer, Estoc]
Lancier: cartes [Avancer, ...], objets [], usables []
```

`list all` : un en-tête `# <catalogue> (<n>)` par catalogue, une ligne vide entre deux.

`catalogs` : `<catalogue> <n>` par ligne.
