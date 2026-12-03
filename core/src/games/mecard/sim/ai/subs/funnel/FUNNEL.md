# `funnel` : recherches et objectif

État au 29 novembre 2026. Les commandes de simulation sont détaillées dans
[SIM.md](../../../../../../../../command_line/SIM.md).

`funnel` et `smart8` notent leurs rounds d'essai par le même juge et la même notation (`STANDARD_NOTATION`,
dans `sim/evaluation/`).

**Les mesures de victoires et de temps ci-dessous sont périmées** : elles précèdent les ennemis vus dans la note,
les fiches mesurées avec la force, la précision et les soins, et les signaux ci-après. Rien n'a été remesuré.

## Signaux de `SeemsGood`

| Règle | Signaux |
|---|---|
| `Hit` | `foeDamage`, `minionDamage`, `earlyDamage`, `allyDamage`, `foeKill`, `allyKill`, `wastedBlow` |
| `Benefit` | `allyHeal`, `allyShield`, `allyStatus`, `foeStatus`, `summonPlaced`, `tickDamage` |
| `EndPlace` | `endDistance`, `endFacing` |
| `Propulsion` | `wallSlam` |
| `Danger` | `incomingDamage`, `guardedDamage`, `retaliationDamage`, `retaliationStatus`, `silencedDamage`, `pushedOutDamage` |
| `Cost` | `cardSpent`, `usableUsed` |

`CanBeGood` a ses propres signaux : `CardValue` (`damage`, `heal`, `shield`, `summon`, `status`, `move`),
`Reach` (`reachClosed`, `reachOpened`) et `Cost`, qui compte pour lui dans `roughCardSpent` et
`roughUsableUsed`. Les deux étages se règlent ainsi chacun de leur côté.

Les dégâts sont plafonnés à la vie sur toute la chaîne, et les murs arrêtent les déplacements imaginés.
`guardedDamage`, `silencedDamage` et `pushedOutDamage` pèsent 0 au départ. Les poids n'ont pas été réglés.

### Poids de `funnel_simple`

Depuis le 1er décembre 2026, ce sont ceux du Castor ; ce qui suit décrit la Loutre, dont il part.

Réglés les 29 et 30 novembre 2026 par la commande `tune`
([CLI.md](../../../../../../../../command_line/CLI.md)), pour la variante
`nbChainIsValid:30;nbChainCanBeGood:10;nbChainSeemsGood:1;nbChainIsGood:1;positions:start` seulement. Les poids
par défaut, que lit le `funnel` complet, n'ont pas changé. Les poids adoptés (la Loutre) et ceux des champions
précédents sont notés dans [CHAMPIONS.md](CHAMPIONS.md).

La Loutre est la moyenne des 20 dernières générations d'une recherche de 20 poids (201 générations) partie du
mélange des deux champions précédents. Validation sur des combats jamais vus (11 000 par ligne, 6 500 contre
`random`), vraies victoires :

| Combats | Défauts, ancien champion, puis réglés | Écart à l'ancien champion (95 %) | Écart aux défauts |
|---|---|---|---|
| Kit seul contre monstres | 17,5 % / 19,0 % / 19,3 % | +0,3 ± 0,7 | +1,8 ± 0,7 |
| Duel miroir contre les défauts | 43,7 % / 47,1 % / 52,6 % | +5,4 ± 1,2 | +8,9 ± 1,2 |
| Duel miroir contre `random` | 56,8 % / 58,3 % / 60,8 % | +2,4 ± 1,4 | +4,0 ± 1,5 |
| Global, monstres et duel à parts égales | | **+2,9 ± 0,7** | **+5,3 ± 0,7** |

Contre l'ancien champion, le gain vient des duels : contre les monstres, aucun n'est prouvé.

#### Équipes : fait en partie le 1er décembre 2026

Les suites de `tune` comptent maintenant deux suites en équipe (voir CLI.md), et le Castor (la Loutre plus neuf
poids de fin de chaîne, voir [CHAMPIONS.md](CHAMPIONS.md)) est adopté dans `funnel_simple` : +0,76 ±0,68 points
sur la Loutre, sans perte dans aucune suite, équipes comprises. Ce gain est mince, et les poids sur les alliés
(`allyDamage`, `allyKill`, `allyHeal`, `allyShield`, `allyStatus`) restent ceux appris en solo : la recherche n'a
cherché que des poids de fin de chaîne et de tri. Ils restent à apprendre.

Historique : les poids de la Loutre ont été cherchés et validés **avec un héros seul seulement**. En solo, un
allié n'est que soi-même ou une invocation, donc les poids sur les alliés étaient mal appris. Plan fait alors :

- ajouter aux suites de `tune` (`command_line/src/evolve/tune/arena.ts`) des combats à plusieurs héros, en part
  minoritaire. Les suites pèsent aujourd'hui toutes autant : il faudra un poids par suite ;
- mesurer d'abord la Loutre, le Hérisson et le Hibou en équipe, pour avoir le point de départ ;
- juger l'adoption d'un champion sur l'équipe aussi : il ne doit pas y perdre.

### Justesse des coups devinés

Sur lesquels `Danger` repose. Mesurée avant les vagues, 54 kits, 4 combats chacun, pour la chaîne choisie :

| Mesure | Contre des monstres | Contre un kit joué par `smart8` |
|---|---|---|
| Coups prédits qui ont lieu, dans le round | 25 % | 42 % |
| Coups reçus qui étaient prédits, dans le round | 63 % | 47 % |
| Cœurs par round : prédits / perdus | 0,62 / 0,24 | 0,44 / 0,45 |
| Écart moyen par round (en prédisant toujours 0) | 0,55 (0,24) | 0,53 (0,45) |

La chaîne choisie évite déjà le danger sur la copie du combat, et la devinette interroge la vraie IA adverse.

## Objectif

**Un `funnel` plus rapide que `smart8`, en restant plus fort que lui.**

| Mesure | `funnel` actuel contre `smart8` |
|---|---|
| Temps par décision | environ **2,3 fois plus lent** |
| Victoires | **+18,6 points** (74,2 % contre 55,6 %) |

Règles tenues pour les optimisations :

- d'abord sans changer les résultats, vérifié par égalité stricte entre l'ancienne et la nouvelle version ;
- un changement qui rend le code moins clair n'est gardé que s'il gagne au moins 10 % sur son étage ;
- mesurer l'intérieur d'un étage avant de dire qu'il ne peut pas aller plus vite ;
- les réglages restent configurables, et aucune carte n'a de rôle particulier.

## La recherche en bref

| Étape | Question | Réglage de sortie |
|---|---|---|
| `cardCanBeGood` | quelles cartes garder ? | `nbCardCanBeGood` |
| `IsValid` | la chaîne s'assemble-t-elle ? | `nbChainIsValid` |
| `CanBeGood` | peut-elle être bonne, sans regarder les positions ? | `nbChainCanBeGood` |
| `SeemsGood` | paraît-elle bonne sur un combat imaginé ? | `nbChainSeemsGood` |
| `IsGood`, 1 round puis 2 | est-elle bonne, jouée sur une copie du combat ? | `nbChainIsGood` |

## Réglages par défaut

| Réglage | Avant | Maintenant |
|---|---|---|
| `nbCardCanBeGood` | 10 | 10 |
| `nbChainIsValid` | 20 000 | **300** |
| `nbChainCanBeGood` | 200 | **100** |
| `nbChainSeemsGood` | 40 | **60** |
| `nbChainIsGood` | 5 | 5 |

Dans la suite, « ancien `funnel` » désigne les valeurs « avant ».

## Victoires et temps des réglages

Victoires : 54 kits seuls, 25 combats chacun (1 350 par IA), contre des combats des quatre biomes. Écarts en
points avec l'ancien `funnel`, marge à 95 % calculée kit par kit.

```
sim --match "{kits}/random:[fight:cave,fight:forest,fight:mine,fight:hell]" --games 25 --seed 1
    --max-rounds 30 --soft-win --ai "..." --out winrate,n,ci,timeouts,errors,total
```

Temps : par décision, rapporté à l'ancien `funnel`, toutes les IA interrogées sur les mêmes situations
(Mage, Pêcheur, Canonnier).

### Réglage retenu et confirmation

| IA | Graine 1 | Graine 2 | Temps |
|---|---|---|---|
| `smart8` | 55,6 % | non mesuré | ×0,34 |
| ancien `funnel` | 64,5 % | 63,6 % | ×1 |
| **`funnel` actuel** (300 / 100 / 60) | **74,2 %** (+9,8 ± 3,2) | **71,2 %** (+7,6 ± 4,0) | **×0,79** |
| actuel avec `nbChainSeemsGood:100` | **79,0 %** (+14,5 ± 3,6) | **77,5 %** (+13,7 ± 4,8) | ×1,18 |

À la graine 2, 100 simulations gagnent 6,1 ± 3,3 points sur le réglage actuel.

### Réglages isolés (graine 1, autres valeurs : anciennes)

| Réglages | Victoires | Écart | Temps |
|---|---|---|---|
| `nbChainIsValid:1000;nbChainSeemsGood:60` | 70,3 % | +5,9 ± 3,6 | ×0,98 |
| `nbChainIsValid:1000;nbChainCanBeGood:100` | 67,3 % | +2,9 ± 4,0 | ×0,72 |
| `nbChainIsValid:1000` | 66,1 % | +1,7 ± 3,4 | ×0,76 |
| `nbChainIsValid:300` | 65,2 % | +0,8 ± 4,0 | ×0,66 |
| `nbChainIsValid:5000` | 63,5 % | -0,9 ± 3,3 | ×0,99 |
| `nbChainIsGood:1` | 61,8 % | -2,6 ± 3,8 | ×0,95 |
| 10 000 / 100 / 20 | 52,2 % | -12,2 ± 3,9 | ×0,74 |
| `nbChainSeemsGood:20` | 51,3 % | -13,2 ± 3,3 | ×0,77 |
| 5 000 / 50 / 10 / 3 | 42,6 % | -21,9 ± 4,0 | ×0,57 |
| `nbChainSeemsGood:10` | 41,3 % | -23,2 ± 4,1 | ×0,69 |
| `nbChainSeemsGood:1` | 14,8 % | -49,6 ± 5,0 | ×0,56 |

### Variations autour du réglage actuel (graine 1)

| Réglage ajouté | Écart au réglage actuel | Temps contre lui |
|---|---|---|
| `nbChainSeemsGoodPerSequence:2` | +0,8 ± 3,0 | ×1,04 |
| `positions:start` | -0,3 ± 2,8 | ×1,00 |
| `guessDepth:0` | -0,8 ± 3,2 | ×1,01 |
| `nbChainCanBeGoodPerCardSet:4` | -0,9 ± 3,4 | ×1,03 |
| `nbChainIsGood:15` | -2,8 ± 3,0 | ×1,05 |

### `funnel_brute`

Sans aucun tri, chaque chaîne jouée sur 2 rounds : un étalon pour juger les heuristiques. Environ 0,7 à
1,5 s par décision (une vingtaine de décisions mesurées). Ses victoires n'ont pas été mesurées.

## Ce qu'on a appris

- **Le nombre de simulations fait la force.** La courbe monte encore à 100.
- **Regarder moins de chaînes ne coûte rien de visible** : en tirer 300 au sort suffit.
- **Le classement de `SeemsGood` est faible** : seul, il gagne 14,8 %. Les bonnes chaînes sont souvent mal
  classées, donc il faut en jouer beaucoup.
- **Le second round apporte peu** et coûte peu.
- Les variantes d'ordre, de positions et de prédiction ne changent rien de mesurable.

## Profil par étage

**Mesuré avec les anciens réglages** (23,25 ms par décision, 3 kits). Le réglage actuel n'a pas été profilé.

| Étage | ms par décision | Part | Traités par décision | Coût unitaire |
|---|---|---|---|---|
| Fiches des cartes | 1,04 | 4,5 % | 0,3 fiche | 3,3 ms |
| Suites formées | 1,18 | 5,1 % | 3 891 | 0,30 µs |
| `IsValid` | 1,72 | 7,4 % | 3 891 | 0,44 µs |
| `CanBeGood` | 4,07 | 17,5 % | 3 231 | 1,26 µs |
| Variantes de direction | 1,26 | 5,4 % | 578 | 2,2 µs |
| `SeemsGood` | 2,37 | 10,2 % | 578 | 4,1 µs |
| `IsGood` 1 tour | 10,33 | 44,4 % | 40 | 258 µs |
| `IsGood` 2 tours | 0,46 | 2,0 % | 5 | 91 µs |
| Cartes, usables, scène, reste | 0,82 | 3,5 % | | |

### Intérieur d'`IsGood` (profil CPU)

| Partie | Part d'`IsGood` |
|---|---|
| Jouer le round | environ 51 % |
| Construire la copie du combat | environ 35 % |
| Round suivant, engagement des chaînes, note | environ 14 % |

Le ramasse-miettes prend en plus 11 % du temps processeur total.

## Optimisations faites, sans effet sur les résultats

| Optimisation | Gain mesuré |
|---|---|
| Parcours des chaînes en arbre, notes cumulées, élargissement | décision de 76 à environ 45 ms |
| Moins de nœuds dans le parcours, sélection sans tri complet | `CanBeGood` ×1,6 à 1,8, décision ×1,08 à 1,13 |
| Réécriture gardée jusqu'à la lecture des blocs | 3 à 5 % |
| Copie des finalistes continuée au 2ᵉ round | 5 à 6 % |
| Suites lues sans construire leur arbre | `IsValid` ×1,13 à 1,16 |
| Mémoire partagée des réécritures (`RewriteStore`) | Mage 34 à 39 % de moins, 3 kits 12 à 16 % |

La mémoire des réécritures suppose qu'une réécriture ne dépend que des cartes de la suite, et du deck quand
elle le consulte (ces suites-là ne sont pas gardées). Une préparation qui dépendrait d'autre chose rendrait un
résultat périmé. Elle tient 100 000 suites au plus.

### Essayé et abandonné

| Idée | Raison |
|---|---|
| Ensemble vide partagé et boucles dans `CardChain` | gain sous 10 % |
| Garder toutes les réécritures dans la décision | aucun gain |
| Cache des cartes dépensées dans la règle de coût | 7 % de `CanBeGood`, sous le seuil |
| Parcourir à part les suites avec et sans préparation | 1 à 2 % de la décision |
| Fiches de cartes gardées sur disque, avec une empreinte des règles calculée au build | refusé : cache en mémoire seulement |

## Pistes pour aller plus loin

Mesuré sur les mêmes situations (391 décisions, 3 kits) : sans choisir sur copie, `funnel` passe déjà sous
`smart8`. Les simulations font environ 80 % de son temps.

| `nbChainIsValid` | `nbChainCanBeGood` | `nbChainSeemsGood` | ms par décision | contre `smart8` |
|---|---|---|---|---|
| `smart8` | | | 12,4 | ×1 |
| 300 | 100 | 60 (défaut) | 32,7 | ×2,63 |
| 100 | 50 | 60 | 29,1 | ×2,35 |
| 300 | 100 | 1 | 6,8 | ×0,55 |
| 100 | 100 | 1 | 5,1 | ×0,41 |
| 300 | 50 | 1 | 5,6 | ×0,45 |
| 100 | 50 | 1 | 4,1 | ×0,33 |

Les victoires de ces réglages à 100, 50 ou 1 n'ont pas été mesurées avec les défauts actuels. Deux leviers :
**simuler moins sans perdre**, ou **simuler plus vite**.

`funnel_heuristic` vaut désormais 100 / 50 / 1. La suite prévue : chercher les meilleurs poids des
heuristiques par recherche locale. Les mesures `nbChainSeemsGood:1` des tableaux de victoires datent de
l'ancienne définition (20 000 / 200 / 1).

| Piste | Levier | État |
|---|---|---|
| Régler les poids de `SeemsGood`, ou corriger ses règles | mieux classer, donc simuler moins | pas essayé |
| Relire les cartes une fois pour toutes les copies d'une décision (8 % d'`IsGood`) | simuler plus vite | pas essayé, vérifier qu'aucun état n'est attaché à une carte |
| Alléger le branchement des unités d'une copie (`Battle`, `#enter`, 8 %) | simuler plus vite | pas essayé, garder l'ordre des écouteurs |
| Lire `battle.bodies` en une seule boucle (6 %) | simuler plus vite | pas essayé |
| Jouer une seule fois le début de round commun | simuler plus vite | le moteur ne copie pas un combat en cours d'exécution |
| Profiler le réglage actuel | savoir où il passe son temps | à faire |
| Tirer 100 chaînes, ou garder 50 après `CanBeGood` | temps | pas essayé |
| Plus de 100 simulations | victoires | pas essayé |

Les pistes du moteur accélèrent aussi `smart8`.

## Diagnostic des heuristiques

Victoires sur les 1 350 mêmes tirages (graine 1) :

| IA | Victoires |
|---|---|
| `random` | 22,5 % |
| `funnel_heuristic` (100 / 50 / 1) | 17,8 % |
| `deck` | 16,5 % |
| `smart8` | 55,8 % |

- Mettre un poids à zéro, un à la fois, ne change presque rien (de -5,0 ± 3,0 sans `foeDamage` à +1,9 ± 2,6
  sans `endDistance`). Chaque étage seul fait aussi mal.
- Sur 398 décisions (54 kits, 144 chaînes jouées sur copie en moyenne), rang réel de la chaîne choisie
  (0 la pire, 1 la meilleure, 0,5 le hasard) :

| Choix | Rang |
|---|---|
| `CanBeGood` seul | 0,53 |
| `SeemsGood` seul | 0,63 |
| `CanBeGood` puis `SeemsGood` | 0,61 |

- Corrélation avec le résultat réel : note `SeemsGood` 0,23, `foeDamage` 0,17, note `CanBeGood` 0,03.
- Recherche locale des poids sur ces décisions, jugée sur des kits jamais vus : 0,625 avec les poids actuels,
  0,635 en cherchant ceux de `SeemsGood`, 0,657 en combinant les 17 signaux. Sur les décisions apprises elle
  plafonne vers 0,71.

**Conclusion : les poids ne sont pas la limite principale, les signaux le sont.** `CanBeGood` trie presque au
hasard, ce qui expliquerait que regarder moins de chaînes ne coûte rien.

## Questions ouvertes

- Pourquoi les heuristiques seules gagnent moins que `random` alors qu'elles classent un peu mieux que le
  hasard. Première piste : mesurer si le combat imaginé prédit les coups qui touchent vraiment.
- `CanBeGood` peut-il être remplacé par un tirage au sort, pour gagner son temps ?

- Le réglage actuel (74,2 %) dépasse `nbChainIsValid:1000;nbChainSeemsGood:60` (70,3 %) alors que tirer moins
  de chaînes semblait neutre. Pas d'explication vérifiée.
- `funnel_random`, `funnel_ultra_random`, `funnel_small` et `funnel_tiny` regardent maintenant plus de chaînes
  que le défaut : à supprimer ou à redéfinir. Les mesures des variantes datent des anciens défauts.
- `Maximum call stack size exceeded` pendant certains combats du Mage des bulles, aussi avec l'ancien
  `funnel` : un effet semble boucler. Pas cherché.
- `funnel` n'a pas été vérifié face à des unités qu'il ne voit pas.
- Les tests vitest écrits pour `funnel` n'ont jamais été lancés.

## Mesurer sans se tromper

- Mesurer sur l'outil construit : lancé depuis les sources, les temps sont gonflés d'environ 1,6 à 1,8 fois.
- Comparer les temps **sur les mêmes situations** : si chaque IA joue ses propres combats, une variante qui
  travaille moins peut sortir plus lente.
- Un processus à la fois pour les temps ; tous les cœurs conviennent pour les victoires.
- La machine est bruitée (jusqu'à un facteur 2 d'une série à l'autre) : ne comparer que des rapports d'une même
  série.
- Une même graine ne rejoue pas toujours des combats identiques avec `funnel`. Cause non cherchée.
- Confirmer un réglage choisi sur une nouvelle graine.
