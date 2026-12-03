# Heuristiques du `funnel` : suivi et méthode

État au 3 décembre 2026. Les poids réglés des champions sont dans [CHAMPIONS.md](CHAMPIONS.md), les mesures de
force et de temps dans [FUNNEL.md](FUNNEL.md), les commandes dans [SIM.md](../../../../../../../../command_line/SIM.md)
et [CLI.md](../../../../../../../../command_line/CLI.md).

## But

Avoir **beaucoup** d'heuristiques, apprendre leurs poids, retirer celles dont le poids converge vers 0 pour
garder `CanBeGood` léger, puis en ajouter d'autres, et recommencer. Une heuristique est un **signal** (un nom dans
`SIGNALS`, `FunnelParameters.ts`) donné par une **règle** (`rules/`). Un fichier de règle peut donner plusieurs
signaux.

## Ce qui rend le retrait gratuit

`activeRules` (`activeRules.ts`) laisse de côté toute règle dont **tous** les signaux pèsent 0 : elle n'est ni
construite dans la lecture ni appelée, et aucune décision ne change (un terme à 0 n'ajoute rien au score). Retirer
une heuristique **prouvée sans effet**, c'est **supprimer son code** (règle, signal, poids, tests) : un poids à 0
évite le calcul de la règle, mais le signal, ses entrées et ses tests restent à porter. La ligne de ce fichier
garde la trace (« supprimée », la date, la mesure) pour ne pas la refaire. Un poids à 0 reste le bon geste pour
une heuristique **pas encore tranchée** (candidate, à confirmer).

## Statuts

| Statut | Sens |
|---|---|
| `idée` | pas encore codée |
| `candidate` | codée, testée, poids 0, jamais apprise |
| `à confirmer` | un poids deviné ou appris dont l'effet n'est pas prouvé hors du bruit |
| `apprise` | poids non nul gardé par une recherche et une validation |
| `retirée` | prouvée sans effet (convergée vers 0 sur deux graines, ou contrôle d'effet) : **code supprimé** ; la ligne reste pour ne pas la refaire |

## Méthode, un tour

1. **Coder** les nouvelles règles : poids 0, un test vitest chacune (`test/src/.../rules/`), lint et
   `tsc -p core` propres. Ajouter leurs lignes ici au statut `candidate`.
2. **Dépister** (rapide, un signal seul, un poids d'intuition) sur le banc de son étage, 25 combats par kit,
   graine 1, sans `--quiet` : voir « Bancs ». Le dépistage ne fait qu'éliminer ce qui dégrade nettement ; un
   poids deviné n'est pas un verdict.
3. **Apprendre** : `tune screen` essaie chaque poids à 1 et -1 quand il vaut 0 et dit la part des choix qu'il
   change. Cette part est une **fréquence, pas une utilité** : elle ordonne les priorités (un signal rare peut
   départager des chaînes que les autres laissent à égalité), et ne filtre que faute de place, 18 poids au plus.
   Quand le lot tient, tout chercher (`--threshold 0`) ; au-delà, procéder **par lots** (`--only`). Un signal qui
   change peu de choix se juge **en groupe** par le contrôle d'effet (étape 4), son poids isolé pouvant dériver au
   hasard. Aucun retrait sur le seul tri. Puis `tune search`, `tune final`, `tune validate` contre le champion.
4. **Décider** avec `tune report` : pour chaque poids cherché, départ, moyenne, dispersion finale. Une
   heuristique **converge vers 0** quand sa moyenne normalisée (ancre à 1) reste sous 0,05 en valeur absolue avec
   une dispersion qui a rétréci, **sur deux recherches de graines différentes**. Une seule recherche ne suffit
   pas à retirer.
   **Contrôle d'effet** (obligatoire quand les graines se contredisent ou quand un lot ne donne rien) : un poids
   qui compte change les victoires quand on le grossit. Fabriquer, pour le champion en titre, une variante par
   graine avec les poids du lot ajoutés, et la même multipliée par 3, puis les jouer toutes sur les mêmes combats
   (`tune final --champions`, 4 000 combats, un script comme `diag.mjs` du 1er décembre). Si les notes restent
   dans la marge du champion (environ ±0,01), le lot est **sans effet** : le retirer tout entier (poids 0), sans
   chercher à trancher poids par poids. Les contradictions entre graines ne se lisent alors pas comme une panne
   de la recherche, mais comme un paysage plat.
5. **Mettre à jour** ce fichier (statuts, poids, mesures), **supprimer le code** des heuristiques retirées (règle, signal de `SIGNALS`, poids, tests),
   noter le champion dans CHAMPIONS.md s'il est adopté.
6. **Recommencer** avec de nouvelles idées. Une heuristique retirée peut revenir si on la redéfinit : la nouvelle
   définition est une nouvelle ligne.

Un tour qui ajoute des règles se mesure aussi en **temps** (`pin2.mjs`, un thread épinglé sur un cœur, différence
entre 10 et 30 combats par kit) : `CanBeGood` doit rester léger, le tout sous ×0,5 `smart8` avec 8 simulations.

## Bancs

Les deux bancs mesurent un étage seul, sur 55 kits seuls contre des combats de grotte, forêt, mine et enfer,
`--soft-win`, `--max-rounds 30`, poids du Renard pour tout ce qui n'est pas testé. Marge d'environ ±3 points ;
la référence se rejoue à l'identique (même graine, mêmes décisions), donc l'écart à la référence est moins
bruité que la marge ne le dit.

| Banc | Réglage | Ce qu'il juge |
|---|---|---|
| `CanBeGood` | `nbChainIsValid:300;nbChainCanBeGood:8;nbChainSeemsGood:8;nbChainIsGood:1;positions:start;guessDepth:0;turnVariants:enemy` | le tri de `CanBeGood` seul : 8 chaînes sur 300, toutes simulées |
| `SeemsGood` | `nbChainIsValid:300;nbChainCanBeGood:300;nbChainSeemsGood:1;nbChainIsGood:1;positions:start;guessDepth:0;turnVariants:enemy` | le choix par `SeemsGood` seul, sans simulation |

Références : `CanBeGood` 50,0 / 49,5 / 48,8 % (trois passes), 8 chaînes tirées au hasard 42,1 % ; `SeemsGood`
27,3 % (deux passes identiques).

## Outils pour appliquer la méthode

| Outil | Rôle | État |
|---|---|---|
| `activeRules` | sauter les règles dont tous les poids sont 0 | fait |
| `tune screen --only <signaux>` | restreindre `screen` à un lot de signaux, pour apprendre par lots de 18 | fait |
| `tune report --dir <d> [--also <d2>]` | table départ / moyenne / dispersion par poids ; « RETIRER » quand deux recherches (deux graines) le disent | fait |
| banc par étage dans `tune` | apprendre `CanBeGood` sur son banc propre, pas seulement à travers la variante simple | à voir |

`tune` apprend la variante simple (`nbChainCanBeGood:10`, `nbChainSeemsGood:1`) : les poids de `CanBeGood` y sont
appris à travers le choix final, ceux de `SeemsGood` par le choix lui-même. Seul le solo et le duel miroir y
jouent : les poids sur les alliés restent mal appris (voir FUNNEL.md, « À changer »).

## Suivi des heuristiques

Poids : ceux du Castor (CHAMPIONS.md, la Loutre plus les neuf poids de fin de chaîne) pour les apprises, 0 pour
les candidates et les à confirmer.

### `CanBeGood` (sans géométrie)

| Signal | Règle | Statut | Poids | Mesure |
|---|---|---|---|---|
| `damage` | `CardValue` | apprise (ancre) | 1 | |
| `heal` | `CardValue` | apprise | 1,017 | |
| `shield` | `CardValue` | apprise | 1,123 | |
| `summon` | `CardValue` | apprise | 2,596 | |
| `status` | `CardValue` | apprise | 0,522 | |
| `move` | `CardValue` | apprise | 0,095 | proche de 0 : à confirmer |
| `reachClosed` | `Reach` | apprise | 1,062 | |
| `reachOpened` | `Reach` | apprise | -0,775 | |
| `roughCardSpent` | `Cost` | apprise | -1,858 | |
| `roughUsableUsed` | `Cost` | à confirmer | 0,004 | 0,004 / 0,021 / -0,053 chez Loutre / Hérisson / Renard : proche de 0 |
| `roughInReach` | `RoughReach` | supprimée (1er déc. 2026) | 0 | effet nul sur les victoires (contrôle du 1er décembre) ; recherches +0,19 / +0,07, même signe, faible |
| `roughOutOfReach` | `RoughReach` | supprimée (1er déc. 2026) | 0 | effet nul sur les victoires (contrôle du 1er décembre) ; recherches -0,09 / +0,09 : signes contraires |
| `roughDamage` | `RoughKill` | supprimée (1er déc. 2026) | 0 | effet nul sur les victoires (contrôle du 1er décembre) ; recherches -0,07 / +0,11 : signes contraires |
| `roughKill` | `RoughKill` | supprimée (1er déc. 2026) | 0 | effet nul sur les victoires (contrôle du 1er décembre) ; recherches +0,03 / +0,27 : même signe, très inégal |
| `roughHeal`, `roughShield` | `RoughCare` | candidate | 0 | inertes dans l'arène de `tune`, même avec équipes (moins de 3 % des choix) |
| `roughDeadCard`, `roughTree` | `Synergy` | candidate | 0 | `roughDeadCard` inerte ; `roughTree` pas cherché au tour 1 avec équipes |
| `roughEarlyDamage` | `RoughTempo` | supprimée (1er déc. 2026) | 0 | -0,01 / -0,04 : convergé vers 0 sur deux graines (1er décembre) |
| `roughEarlyCare` | `RoughTempo` | candidate | 0 | inerte |
| `roughSummonEarly` | `RoughTempo` | candidate | 0 | inerte |
| `roughDecisiveKill` | `RoughDecisiveKill` | supprimée (1er déc. 2026) | 0 | effet nul sur les victoires (contrôle du 1er décembre) ; recherches +0,11 / -0,19 : signes contraires |
| `roughMulti` | `RoughMulti` | supprimée (1er déc. 2026) | 0 | effet nul sur les victoires (contrôle du 1er décembre) ; recherches +0,05 / -0,07 : proche de 0 |
| `roughRedundantStatus` | `RoughStatus` | candidate | 0 | inerte |
| `roughWastedUsable` | `RoughUsable` | supprimée (1er déc. 2026) | 0 | effet nul sur les victoires (contrôle du 1er décembre) ; recherches -0,08 / -0,08 : même signe, faible, très dispersé |
| `roughFreeUsed` | `RoughSlots` | supprimée (1er déc. 2026) | 0 | effet nul sur les victoires (contrôle du 1er décembre) ; recherches +0,09 / +0,11 : le plus net du lot A |
| `roughUnusedSlots` | `RoughSlots` | supprimée (1er déc. 2026) | 0 | effet nul sur les victoires (contrôle du 1er décembre) ; recherches -0,09 / +0,30 : signes contraires |
| `roughRetreat` | `RoughRetreat` | supprimée (1er déc. 2026) | 0 | effet nul sur les victoires (contrôle du 1er décembre) ; recherches -0,01 / +0,19 : inégal |

### `SeemsGood` (monde imaginé)

| Signal | Règle | Statut | Poids | Mesure |
|---|---|---|---|---|
| `foeDamage` | `Hit`, `Benefit` | apprise (ancre) | 1 | |
| `foeKill` | `Hit` | apprise | 1,938 | |
| `earlyDamage` | `Hit` | apprise | 0,952 | |
| `minionDamage` | `Hit` | apprise | 0,314 | |
| `wastedBlow` | `Hit` | apprise | -0,336 | |
| `allyDamage`, `allyKill` | `Hit` | apprise (solo seulement) | -1,048 / -3,144 | mal appris : voir FUNNEL.md, équipes |
| `allyHeal`, `allyShield`, `allyStatus` | `Benefit` | apprise (solo seulement) | 1,048 / 1,789 / 0,109 | idem |
| `foeStatus` | `Benefit` | à confirmer | 0,044 | proche de 0 |
| `summonPlaced` | `Benefit` | apprise | -0,185 | |
| `tickDamage` | `Benefit` | apprise | 0,619 | |
| `endDistance` | `EndPlace` | à confirmer | 0,025 | proche de 0 |
| `endFacing` | `EndPlace` | apprise | 0,5 | |
| `cardSpent` | `Cost` | apprise | -0,237 | |
| `usableUsed` | `Cost` | à confirmer | 0,077 | 0,077 / 0,021 / 0,417 selon le champion |
| `wallSlam` | `Propulsion` | apprise | 1,048 | |
| `incomingDamage` | `Danger` | apprise | -1,19 | |
| `retaliationDamage`, `retaliationStatus` | `Danger` | apprise | 1,048 / 0,105 | |
| `guardedDamage`, `silencedDamage` | `Danger` | à confirmer | 0,063 / -0,079 | proches de 0 |
| `pushedOutDamage` | `Danger` | à confirmer | 0 | jamais cherché : 0 depuis le départ |
| `endThreatGap` | `EndThreatGap` | apprise (Castor) | 0,116 | 0,134 / 0,097 selon la graine ; graine 3 : +0,02 (même signe, faible) : se tenir loin de qui menace |
| `endCornered` | `EndCornered` | à confirmer (Castor) | -0,105 | -0,101 / -0,108 ; graine 3 : +0,15, signe contraire |
| `endAllyGap` | `EndAllyGap` | apprise (Castor) | 0,159 | 0,133 / 0,184 : signe contraire à l'intuition (-0,1) et à la recherche sans équipes (-0,17), à comprendre ; graine 3 : +0,02, même signe, faible |
| `endReadiness` | `EndReadiness` | apprise (Castor) | -0,112 | -0,093 / -0,130 : signe contraire à l'intuition (+0,5), à comprendre ; graine 3 : -0,11, confirmé |
| `endCrowd` | `EndCrowd` | apprise (Castor) | -0,068 | -0,064 / -0,071 ; graine 3 : -0,01 : faible |
| `foesHit` | `FoesHit` | à confirmer (Castor) | -0,042 | -0,069 / -0,014 : même signe, faible, contraire à l'intuition ; graine 3 : +0,14, signe contraire |
| `endFlank` | `EndFlank` | à confirmer (Castor) | 0,048 | +0,124 / -0,027 ; graine 3 : -0,01 : signes contraires |
| `idleTurn` | `IdleTurn` | à confirmer (Castor) | 0,038 | +0,115 / -0,039 ; graine 3 : +0,01 : signes contraires |
| `lostStride` | `LostStride` | à confirmer (Castor) | -0,021 | -0,092 / +0,051 ; graine 3 : +0,01 : signes contraires |
| `endSight` | `EndSight` | candidate | 0 | aucun effet : la vue est pleine sauf brouillard |
| `lethalTaken` | `Danger` | à confirmer | 0 | les coups devinés prennent toute notre vie ; 0,9 % des choix ; -0,11 / +0,15 ; sans effet au contrôle de groupe |
| `foeShare` | `Hit` | à confirmer | 0 | part de sa vie restante retirée à chaque ennemi décisif ; 2,1 % ; -0,09 / -0,20 ; sans effet au contrôle de groupe |
| `focusFire` | `FocusFire` | à confirmer | 0 | dégâts sur un ennemi qu'un allié vise aussi ce round ; 0,5 % ; -0,01 / 0,01 : vers 0 sur deux graines |
| `staleStatus` | `StaleStatus` | à confirmer | 0 | statuts posés sur qui les porte déjà, nous compris ; 1,9 % ; -0,22 / +0,13 ; sans effet au contrôle de groupe |
| `endBehind` | `EndBehind` | à confirmer | 0 | ennemis à 3 m dans le dos desquels on finit ; 19,7 % ; -0,32 / -0,08 |
| `endFoeReach` | `EndFoeReach` | à confirmer | 0 | ennemis dont la plus longue frappe en vue atteint notre arrivée ; 22,0 % ; +0,13 / -0,37 |
| `foeCornered` | `FoeCornered` | à confirmer | 0 | ennemis laissés à moins d'1 m d'un mur ; 0,9 % ; -0,12 / +0,43 ; sans effet au contrôle de groupe |

## Journal des tours

Les tours avant le 30 novembre 2026, 23 h, ont été joués sans combat en équipe : leurs poids sur les alliés restent à apprendre.

### Mesure de départ avec équipes (30 novembre 2026, `tune meet`, 2 000 combats par champion)

Vraies victoires, sur les quatre suites de `tune` (voir CLI.md).

| Champion | Note | Monstres | Duel | Équipe contre monstres | Duel d'équipe |
|---|---|---|---|---|---|
| Loutre | 0,566 | 21,0 % | 53,6 % | 44,8 % | 54,2 % |
| Renard | 0,546 | 21,2 % | 49,8 % | 42,2 % | 53,2 % |
| Hérisson | 0,537 | 20,2 % | 49,0 % | 47,0 % | 49,0 % |

La Loutre garde la tête en équipe, sauf contre monstres où le Hérisson (47,0 %) la dépasse de 2,2 points, dans
la marge. Les poids sur les alliés restent ceux du solo : c'est ce que les prochains tours doivent apprendre.

### Tour 1, graine 1, départ Loutre (`tune screen --only`, puis `search`, puis `report`)

**Lot A, `CanBeGood`** : 18 signaux regardés, 12 cherchés. `search` s'est arrêté à 14 générations (24,8 min), sans
avoir convergé : la Loutre en a eu 201. Les notes de génération sont bruitées (0,42 à 0,59), donc ces moyennes
disent une direction, pas un réglage.

| Signal | Décisions changées (`screen`) | Départ -> moyenne ± dispersion | Verdict |
|---|---|---|---|
| `roughMulti` | 21,8 % | 0,00 -> 0,03 ±0,08 | proche de 0 : à confirmer sur la graine 2 |
| `roughDamage` | 21,1 % | 0,00 -> -0,22 ±0,14 | garder, signe négatif : le dégât déjà compté par `damage` est surpondéré |
| `roughUnusedSlots` | 20,4 % | 0,00 -> 0,22 ±0,11 | garder, signe positif : chaînes plus courtes |
| `roughFreeUsed` | 18,8 % | 0,00 -> 0,08 ±0,10 | garder |
| `roughEarlyDamage` | 17,4 % | 0,00 -> 0,16 ±0,08 | garder |
| `roughOutOfReach` | 13,2 % | 0,00 -> -0,41 ±0,15 | garder : éviter les coups hors portée |
| `roughWastedUsable` | 10,6 % | 0,00 -> 0,08 ±0,08 | garder (signe contraire à l'intuition) |
| `roughInReach` | 10,2 % | 0,00 -> 0,00 ±0,06 | proche de 0 : à confirmer sur la graine 2 |
| `roughKill` | 6,0 % | 0,00 -> -0,09 ±0,06 | garder, faible |
| `roughRetreat` | 5,1 % | 0,00 -> 0,17 ±0,09 | garder |
| `roughDecisiveKill` | 4,9 % | 0,00 -> -0,09 ±0,16 | garder, très dispersé |
| `roughTree` | 3,9 % | 0,00 -> -0,07 ±0,09 | garder, faible |
| `roughSummonEarly` | 2,5 % | non cherché | inerte dans cette arène (sous 3 %) |
| `roughEarlyCare` | 2,1 % | non cherché | inerte dans cette arène |
| `roughRedundantStatus` | 1,4 % | non cherché | inerte dans cette arène |
| `roughDeadCard` | 0,7 % | non cherché | inerte dans cette arène |
| `roughShield` | 0,5 % | non cherché | inerte dans cette arène |
| `roughHeal` | 0,2 % | non cherché | inerte dans cette arène |

Les six signaux inertes changent presque aucune décision : l'arène de `tune` (solo, miroir) ne les met pas à
l'épreuve (pas d'allié à soigner ni à protéger, peu de statuts). Ils ne sont pas à retirer pour autant : ils
attendent les combats en équipe.

**Lot B, `SeemsGood`** : 10 signaux regardés, 9 cherchés. Le premier `search` a été tué par le système (mémoire),
puis repris avec 6 threads : 15 générations au total, sans avoir convergé non plus.

| Signal | Décisions changées (`screen`) | Départ -> moyenne ± dispersion | Verdict |
|---|---|---|---|
| `idleTurn` | 52,2 % | 0,00 -> -0,08 ±0,12 | garder, faible, très dispersé |
| `endThreatGap` | 41,5 % | 0,00 -> 0,10 ±0,11 | garder ; graine 3 : +0,02 (même signe, faible) : se tenir loin de qui menace |
| `lostStride` | 30,3 % | 0,00 -> -0,04 ±0,05 | proche de 0 : à confirmer sur la graine 2 |
| `endCornered` | 29,6 % | 0,00 -> -0,16 ±0,08 | garder : éviter les murs |
| `endFlank` | 28,2 % | 0,00 -> -0,10 ±0,05 | garder : éviter le dos aux ennemis |
| `endCrowd` | 20,7 % | 0,00 -> -0,00 ±0,11 | proche de 0 : à confirmer sur la graine 2 |
| `endReadiness` | 7,2 % | 0,00 -> 0,12 ±0,10 | garder |
| `foesHit` | 5,1 % | 0,00 -> 0,02 ±0,09 | proche de 0 : à confirmer (il était le meilleur du dépistage à 0,5 : +2,9) |
| `endAllyGap` | 3,3 % | 0,00 -> -0,17 ±0,10 | garder : rester près des alliés |
| `endSight` | 0,0 % | non cherché | inerte (la vue est pleine hors brouillard) |

Les signes appris sont ceux de l'intuition pour `endCornered`, `endFlank`, `endThreatGap` et `endReadiness`.

### Tour 1 avec équipes (1er décembre 2026, graine 1, `slicesRun.mjs AB 1 5 20 100 4`)

Départ Loutre. Lot A (`teamA1`) : à garder `roughInReach` +0,21, `roughFreeUsed` +0,13, `roughDecisiveKill` +0,10,
`roughDamage` -0,18, `roughOutOfReach` -0,14, `roughUnusedSlots` -0,08 ; proches de 0 `roughMulti`,
`roughEarlyDamage`, `roughWastedUsable`, `roughKill`, `roughRetreat` ; inertes `roughHeal`, `roughShield`,
`roughDeadCard`, `roughSummonEarly`. Lot B (`teamB1`) : voir plus bas.

### Tour 1 avec équipes, bilan (1er décembre 2026, graines 1 et 2)

Quatre recherches de 93 à 100 min (`teamA1`, `teamA2`, `teamB1`, `teamB2`, dans `command_line/tune-runs/2026-12-01/`),
la graine 2 reprenant les mêmes signaux que la graine 1 (`screen.json` copié). Les poids de la ligne « Castor » sont
la moyenne des secondes moitiés des deux graines.

| Lot | Verdict de `report` sur deux graines |
|---|---|
| A, `CanBeGood` | un seul retrait : `roughEarlyDamage`. Les deux graines se contredisent sur `roughUnusedSlots` (-0,09 / +0,30), `roughDecisiveKill` (+0,11 / -0,19), `roughKill` (+0,03 / +0,27), `roughRetreat` (-0,01 / +0,19) |
| B, `SeemsGood` | aucun retrait. Concordent : `endThreatGap`, `endCornered`, `endAllyGap`, `endReadiness`, `endCrowd`, `foesHit`. Se contredisent : `endFlank`, `idleTurn`, `lostStride` |

`tune final` (4 000 combats par finaliste) a départagé la Loutre, les défauts et trois candidats : `tour1` (lots A
et B), `tour1 A`, `tour1 B` (la Loutre plus les neuf poids du lot B). `tour1 B` est sorti premier (0,589 contre
0,573 pour la Loutre). Son `validate` contre la Loutre, 4 000 combats par suite : **+0,76 ±0,68 points, ADOPTÉ**,
sans perte dans aucune suite, équipes comprises (détail dans CHAMPIONS.md). Mais le contrôle en duel contre
`random` donne -1,84 ±0,79 : le gain est mince et à confirmer.

Retenir pour les prochains tours :

- Cent minutes de recherche ne suffisent pas à fixer des poids de `CanBeGood` : le lot A, qui touche surtout des
  signaux « rough » dont chacun change peu de choix, n'a rien donné d'adoptable. Les signaux du lot B, qui changent
  plus de décisions, concordent mieux entre graines.
- `roughEarlyDamage` est retirée, et supprimée avec le reste du lot A (voir plus bas).
- Pour un prochain `validate`, ajouter une graine de plus (la graine 3) avant d'adopter, vu la marge.

Temps (`pin2.mjs`, un thread épinglé, 2 répétitions, 10 contre 30 combats par kit, `smart8` de 26 à 35 ms par
round) : Loutre ×0,23 `smart8` (1,5 et 6,3 ms par round), Castor ×0,33 (3,4 et 8,4 ms). Les mesures sont très
bruitées d'une répétition à l'autre, mais le Castor coûte de façon constante environ 2 ms de plus par round : les
neuf règles de fin de chaîne s'exécutent maintenant. Les deux restent sous la limite de ×0,5 `smart8`.

**Contrôle d'effet du lot A** (`diag.mjs`, mêmes combats pour tous, 4 000 combats pour les trois premiers) :

| Candidat | Note |
|---|---|
| Castor | 0,589 |
| Castor + lot A de la graine 1 | 0,593 |
| Castor + lot A de la graine 1, ×3 | 0,586 |
| Castor + lot A de la graine 2 (2 000 combats) | 0,574 |
| Castor + lot A de la graine 2, ×3 (2 000 combats) | 0,573 |

Aucun candidat ne sort de la marge, même avec des poids triplés : le lot A est **sans effet sur les victoires**.
Les contradictions entre graines viennent donc d'un paysage plat (`CanBeGood` ne présélectionne que 10 chaînes que
`SeemsGood` reclasse), pas d'une recherche en panne. Les dix signaux cherchés du lot A sont **supprimés du code**
(règles `RoughReach`, `RoughKill`, `RoughDecisiveKill`, `RoughMulti`, `RoughUsable`, `RoughSlots`,
`RoughRetreat`, la part dégâts de `RoughTempo`, et les champs de `Situation` que seules elles lisaient). Le Castor
reste le champion, sans changement de poids.

**Graine 3 du lot B** (`teamB3`, 100 min, `screen.json` de `teamB1`, 2 décembre) : `endReadiness` (-0,11),
`endCrowd` (-0,01) et `endAllyGap` (+0,02) gardent leur signe ; `endThreatGap` reste positif mais faible (+0,02) ;
`endCornered` (+0,15) et `foesHit` (+0,14) changent de signe. Joués sur les mêmes combats (`diag3.mjs`) :

| Candidat | Note (4 000 combats, sauf B3 : 2 000) |
|---|---|
| Castor (graines 1 et 2) | 0,589 |
| B123 (moyenne des trois graines) | 0,586 |
| Loutre | 0,573 |
| B3 seul | 0,576 |
| défauts | 0,525 |

Le Castor et B123 sont à égalité, tous deux au-dessus de la Loutre d'environ 0,015 ; la graine 3 seule ne fait pas
mieux que la Loutre. Le gain du lot B est donc réel mais mince, et il tient surtout à `endReadiness`,
`endThreatGap`, `endAllyGap` et `endCrowd`. Le Castor reste le champion, sans changement.

Reste à faire : un tour 2 sur les idées plus bas (viser `SeemsGood`, où les signaux ont un effet) ; au prochain
tour, ne plus chercher que les signaux qui ont tenu sur les trois graines, et leur appliquer le contrôle d'effet.

### Tour 2 (3 décembre 2026, départ Castor, graines 1 et 2)

Sept signaux `SeemsGood`, tous cherchés (`--threshold 0`), deux recherches de 90 min (`all1`, `all2`, dans
`command_line/tune-runs/2026-12-03/`). Les poids de chaque graine sont dans le tableau ci-dessus. `focusFire`
converge vers 0 sur les deux ; `endBehind` et `foeShare` gardent leur signe ; les quatre autres en changent.

**Contrôle d'effet** (`diag.mjs`, mêmes combats pour tous ; « petits » : les cinq signaux qui changent moins de
3 % des choix ; « tout » : les sept ; moyenne de la seconde moitié de chaque recherche) :

| Candidat | Note (2 000 combats) | Note (4 000 combats) |
|---|---|---|
| Castor | 0,574 | 0,578 |
| petits1 / petits1×3 | 0,577 / 0,576 | |
| petits2 / petits2×3 | 0,577 / 0,581 | / 0,581 |
| tout1 / tout2 | 0,578 / 0,575 | 0,579 / |
| défauts | 0,522 | 0,514 |

Aucun candidat ne sort de la marge, même triplé. `validate` du meilleur (petits2×3) contre le Castor, 1 000 combats
par suite : **+0,01 ±0,71 point, REFUSÉ** (contre les défauts : +5,44 ±1,83). Les cinq petits signaux sont sans
effet mesurable, même en groupe ; `endBehind` et `endFoeReach` n'apportent rien aux poids trouvés, mais n'ont pas
été joués triplés. Le Castor reste le champion. Un effet de moins d'un point environ échapperait à cette mesure.

**Reste à faire** (noté le 3 décembre, rien de lancé) :

1. Jouer `endBehind` et `endFoeReach` **triplés** sur le Castor (contrôle d'effet, environ 20 min).
2. Supprimer en une fois le code de ce qui reste sans effet (règles, signaux, poids, tests) : les cinq petits
   signaux, et ces deux-là selon le contrôle. Leurs lignes passent alors à `retirée`.
3. Avant d'ajouter d'autres heuristiques, **regarder des combats perdus** pour trouver les décisions réellement
   mauvaises : les deux tours réglés n'ont donné qu'un gain mince (le Castor), et d'autres signaux du même genre
   rapporteraient probablement peu.

## Idées pas encore codées

Toutes au statut `idée` : notées le 1er décembre 2026 d'après ce que les règles peuvent lire (fiche de la carte,
`Situation`, monde imaginé, coups devinés). Aucune n'est codée ni mesurée. Les noms de signaux sont provisoires.

### `CanBeGood` (sans géométrie, doivent rester légères)

| Signal | Ce qu'il compte | Donnée lue | Ce qui manque aujourd'hui |
|---|---|---|---|
| `roughSelfHurt` | les cœurs que la chaîne prend à notre unité, au plus sa vie | `sheet.self.damage`, `Situation.life` | `CardValue` ne voit pas ces dégâts |
| `roughSelfKill` | 1 si ces dégâts atteignent la vie de l'unité | idem | un suicide n'est vu qu'au tri suivant |
| `roughAllyHurt` | les dégâts possibles sur les alliés, quand il y en a | `sheet.ally`, `Situation.allies` | les alliés ne sont vus qu'au tri suivant |
| `roughOverkill` | les dégâts au-delà de la vie de tous les ennemis | `sheet.foe`, `Situation.foeLife` | `roughDamage` les plafonne sans les compter |
| `roughWide` | le nombre de places qu'un coup couvre, pour sa fiabilité quand on vise mal | `sheet.foe.length` | `roughMulti` le plafonne au nombre d'ennemis |
| `roughAimed` | un coup joué après un bloc qui se tourne ou va vers un ennemi | `turnsToward`, `movesToward`, ordre des blocs | aucun signal ne récompense viser puis frapper |
| `roughHurtCare` | soins et boucliers sur soi, d'autant plus que la vie est basse | `sheet.self`, `Situation.life`, `maxLife` | `roughHeal` et `roughShield` ignorent l'urgence |
| `roughDefense` | un bloc qui répond aux coups reçus, joué tôt | `sheet.reactions` (`blow:`), `action` | les défenses ne valent rien au premier tri |

Les sept idées de `SeemsGood` ont été codées le 3 décembre 2026 : voir leurs lignes au statut `candidate`.
