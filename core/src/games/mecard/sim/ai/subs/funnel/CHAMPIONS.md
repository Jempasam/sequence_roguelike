# Champions de la variante simple

Des jeux de poids pour `funnel` réglé en
`nbChainIsValid:30;nbChainCanBeGood:10;nbChainSeemsGood:1;nbChainIsGood:1;positions:start`.
Notés du 29 novembre au 1er décembre 2026. Le Castor est le champion en titre, adopté dans `funnel_simple` le
1er décembre ; la Loutre l'a été avant lui.

| Champion | D'où il vient | Ce qui le distingue |
|---|---|---|
| **Castor** | la Loutre plus neuf poids de fin de chaîne (lot B, voir [HEURISTICS.md](HEURISTICS.md)), moyenne de deux recherches de graines 1 et 2 | se tient loin de qui menace, près de ses alliés, loin des murs ; gain mince sur la Loutre |
| **Loutre** | recherche partie du mélange Hérisson et Renard (20 poids, 201 générations), moyenne des 20 dernières ; adoptée dans `funnel_simple` | économise ses cartes dès le tri, invoque volontiers, frappe tôt, bouge peu |
| **Hérisson** | recherche à 24 poids sur combats entiers contre des monstres ; ancien champion | se protège : protection et danger pèsent plus, il bouge davantage |
| **Renard** | dernière moyenne de `tune search` (18 poids, 12 générations) | économe en cartes dès le tri, frappe tôt, évite les coups dans le vide, aime ses usables |
| **Hibou** | les poids par défaut, écrits à la main | la référence |

## Résultats

### Validation de la Loutre

Sur des combats jamais vus, écarts en points de vraies victoires (marge à 95 %). 11 000 combats par ligne,
6 500 pour le contrôle contre `random`, qui ne compte pas dans le verdict.

| Contre | Monstres | Duel | Global | Contrôle contre `random` |
|---|---|---|---|---|
| le Hérisson | +0,3 ±0,7 | +5,4 ±1,2 | **+2,9 ±0,7** | +2,4 ±1,4 |
| le Hibou | +1,8 ±0,7 | +8,9 ±1,2 | **+5,3 ±0,7** | +4,0 ±1,5 |

Vraies victoires, Hibou, Hérisson, Loutre : monstres 17,5 %, 19,0 %, 19,3 % ; duel 43,7 %, 47,1 %, 52,6 %.

### Départage des trois premiers

Départage : les mêmes combats pour les trois (graine 1), vraies victoires. Le duel est le miroir contre le Hibou.

| Champion | Note | Monstres | Duel | Combats |
|---|---|---|---|---|
| Hérisson | 0,500 | 21,7 % | 48,2 % | 8000 |
| Renard | 0,494 | 20,6 % | 48,1 % | 8000 |
| Hibou | 0,476 | 21,2 % | 44,7 % | 8000 |

Ce jour-là, seul le Hérisson a été validé contre le Hibou sur des combats jamais vus : +2,7 ±1,0 points (voir
[FUNNEL.md](FUNNEL.md)). Le Renard ne l'a pas été.

### Validation du Castor (1er décembre 2026)

Sur des combats jamais vus, contre la Loutre : 4 000 combats par suite, 13 000 pour le contrôle contre `random`,
qui ne compte pas dans le verdict. Écarts en points de vraies victoires (marge à 95 %).

| Suite | Loutre -> Castor | Écart |
|---|---|---|
| Monstres | 21,0 % -> 21,6 % | +0,63 ±0,80 |
| Duel miroir contre les défauts | 53,3 % -> 54,2 % | +0,90 ±1,48 |
| Équipe contre monstres | 47,2 % -> 47,6 % | +0,35 ±1,40 |
| Duel d'équipe contre les défauts | 55,4 % -> 56,5 % | +1,15 ±1,59 |
| **Global** | | **+0,76 ±0,68, ADOPTÉ** |
| Contrôle, duel contre `random` | 61,3 % -> 59,5 % | **-1,84 ±0,79** |

Contre les défauts : global +5,65 ±0,91. Le verdict est juste au-dessus de la marge, et le contrôle contre
`random` va à contre-sens (hors verdict) : le gain est à confirmer, par exemple par une validation sur une autre
graine ou une recherche plus longue.

Confirmation par une graine 3 du lot B (2 décembre, mêmes combats, 4 000 chacun) : Castor 0,589, moyenne des trois
graines 0,586, Loutre 0,573 ; la graine 3 seule fait 0,576 (2 000 combats). Le gain sur la Loutre, environ 0,015, se
reproduit avec la moyenne des trois graines, mais pas avec la graine 3 seule : il tient surtout à `endReadiness`,
`endThreatGap`, `endAllyGap` et `endCrowd`. Le Castor reste le champion.

Le départage de `tune final` (4 000 combats par finaliste) : Castor 0,589, `tour1 A` (les poids de `CanBeGood`)
0,582, Loutre 0,573, défauts 0,525. Le Castor est le candidat « lot B seul » : les poids de `CanBeGood` du lot A
n'ont pas été adoptés (les deux graines se contredisent).

## Poids

Arrondis à 3 décimales ; les valeurs exactes sont dans les lignes `--ai` plus bas.

### Tri des chaînes (`CanBeGood`)

| Poids | Loutre | Hérisson | Renard | Hibou |
|---|---|---|---|---|
| `damage` | 1 | 0,543 | 1 | 1 |
| `heal` | 1,017 | 0,388 | 0,639 | 1 |
| `shield` | 1,123 | 1,537 | 1 | 1 |
| `summon` | 2,596 | 1,281 | 0,625 | 1 |
| `status` | 0,522 | 0,137 | 0,227 | 0,1 |
| `move` | 0,095 | 0,532 | 0,33 | 0,2 |
| `reachClosed` | 1,062 | 0,986 | 0,057 | 1 |
| `reachOpened` | -0,775 | -1,275 | -1 | -1 |
| `roughCardSpent` | -1,858 | -0,102 | -0,822 | -0,1 |
| `roughUsableUsed` | 0,004 | 0,021 | -0,053 | -0,1 |

### Choix final (`SeemsGood`)

| Poids | Loutre | Hérisson | Renard | Hibou |
|---|---|---|---|---|
| `foeDamage` | 1 | 0,913 | 1 | 1 |
| `foeKill` | 1,938 | 1,005 | 3 | 3 |
| `earlyDamage` | 0,952 | 0,319 | 0,788 | 0,3 |
| `minionDamage` | 0,314 | 0,3 | 0,3 | 0,3 |
| `tickDamage` | 0,619 | 0,217 | 1 | 1 |
| `wastedBlow` | -0,336 | -0,417 | -1,379 | -0,5 |
| `wallSlam` | 1,048 | 1 | 1 | 1 |
| `pushedOutDamage` | 0 | 0 | 0 | 0 |
| `allyDamage` | -1,048 | -1 | -1 | -1 |
| `allyKill` | -3,144 | -3 | -3 | -3 |
| `incomingDamage` | -1,19 | -1,313 | -1,329 | -1 |
| `guardedDamage` | 0,063 | 0,115 | 0 | 0 |
| `silencedDamage` | -0,079 | -0,144 | 0 | 0 |
| `retaliationDamage` | 1,048 | 1 | 1 | 1 |
| `retaliationStatus` | 0,105 | 0,1 | 0,1 | 0,1 |
| `allyHeal` | 1,048 | 1 | 1 | 1 |
| `allyShield` | 1,789 | 1,905 | 1,491 | 1 |
| `allyStatus` | 0,109 | 0,057 | -0,229 | 0,1 |
| `foeStatus` | 0,044 | 0,273 | 0,378 | 0,1 |
| `summonPlaced` | -0,185 | 0,697 | 0,103 | 1 |
| `endDistance` | 0,025 | -0,102 | 0,057 | -0,05 |
| `endFacing` | 0,5 | 0,317 | 0,465 | 0,3 |
| `cardSpent` | -0,237 | -0,102 | -0,25 | -0,1 |
| `usableUsed` | 0,077 | 0,021 | 0,417 | -0,1 |

### Poids du Castor

Ceux de la Loutre (tableaux ci-dessus), plus neuf poids du choix final qui valaient 0 :

| Poids | Castor | Graine 1 / graine 2 |
|---|---|---|
| `endThreatGap` | 0,116 | 0,134 / 0,097 |
| `endCornered` | -0,105 | -0,101 / -0,108 |
| `endAllyGap` | 0,159 | 0,133 / 0,184 |
| `endReadiness` | -0,112 | -0,093 / -0,130 |
| `endCrowd` | -0,068 | -0,064 / -0,071 |
| `foesHit` | -0,042 | -0,069 / -0,014 |
| `endFlank` | 0,048 | 0,124 / -0,027 |
| `idleTurn` | 0,038 | 0,115 / -0,039 |
| `lostStride` | -0,021 | -0,092 / 0,051 |

Les trois derniers changent de signe d'une graine à l'autre : leur poids est une moyenne proche de 0.

## Les jouer

Chaque ligne donne tous les poids : elle reste vraie si les poids par défaut changent. Le préréglage
`funnel_simple` est le Castor arrondi à 3 décimales.

### Castor

```
--ai "funnel(nbChainIsValid:30;nbChainCanBeGood:10;nbChainSeemsGood:1;nbChainIsGood:1;positions:start;weights.heal:1.017;weights.shield:1.123;weights.summon:2.596;weights.status:0.522;weights.move:0.095;weights.reachClosed:1.062;weights.reachOpened:-0.775;weights.allyDamage:-1.048;weights.allyHeal:1.048;weights.allyShield:1.789;weights.allyStatus:0.109;weights.foeStatus:0.044;weights.endDistance:0.025;weights.cardSpent:-0.237;weights.usableUsed:0.077;weights.foeKill:1.938;weights.allyKill:-3.144;weights.wastedBlow:-0.336;weights.earlyDamage:0.952;weights.minionDamage:0.314;weights.endFacing:0.500;weights.summonPlaced:-0.185;weights.incomingDamage:-1.190;weights.guardedDamage:0.063;weights.retaliationDamage:1.048;weights.retaliationStatus:0.105;weights.silencedDamage:-0.079;weights.tickDamage:0.619;weights.wallSlam:1.048;weights.roughCardSpent:-1.858;weights.roughUsableUsed:0.004;weights.endCrowd:-0.068;weights.endFlank:0.048;weights.endAllyGap:0.159;weights.endCornered:-0.105;weights.endReadiness:-0.112;weights.endThreatGap:0.116;weights.foesHit:-0.042;weights.lostStride:-0.021;weights.idleTurn:0.038)"
```

### Loutre

```
--ai "funnel(nbChainIsValid:30;nbChainCanBeGood:10;nbChainSeemsGood:1;nbChainIsGood:1;positions:start;weights.damage:1;weights.heal:1.0166921040972412;weights.shield:1.123347523942094;weights.summon:2.595826384497383;weights.status:0.522468476871228;weights.move:0.09548009753708629;weights.reachClosed:1.061740424783459;weights.reachOpened:-0.7754208117720628;weights.foeDamage:1;weights.allyDamage:-1.0479279956769298;weights.allyHeal:1.0479279956769298;weights.allyShield:1.7893334734183404;weights.allyStatus:0.10920144882488511;weights.foeStatus:0.04409373309019694;weights.endDistance:0.02546298958702172;weights.cardSpent:-0.23669143901321182;weights.usableUsed:0.07654975511378848;weights.foeKill:1.937985933030579;weights.allyKill:-3.1437839870307895;weights.wastedBlow:-0.3364935276540296;weights.earlyDamage:0.9521532463528821;weights.minionDamage:0.31437839870307893;weights.endFacing:0.5003170109303656;weights.summonPlaced:-0.1854654144387704;weights.incomingDamage:-1.1895795521162251;weights.retaliationDamage:1.0479279956769298;weights.retaliationStatus:0.104792799567693;weights.tickDamage:0.618952348960625;weights.wallSlam:1.0479279956769298;weights.guardedDamage:0.06310112235361406;weights.silencedDamage:-0.07913471285397859;weights.pushedOutDamage:0;weights.roughCardSpent:-1.8580448950153652;weights.roughUsableUsed:0.0036157221681008948)"
```

### Hérisson

```
--ai "funnel(nbChainIsValid:30;nbChainCanBeGood:10;nbChainSeemsGood:1;nbChainIsGood:1;positions:start;weights.damage:0.542745527274578;weights.heal:0.38787224876438803;weights.shield:1.5367890578599037;weights.summon:1.281128108643665;weights.status:0.1365849497674544;weights.move:0.5324497897377173;weights.reachClosed:0.985518842939068;weights.reachOpened:-1.275092876282257;weights.roughCardSpent:-0.1024678551416842;weights.roughUsableUsed:0.02084373269588979;weights.foeDamage:0.9125286605994317;weights.foeKill:1.0050210258355827;weights.earlyDamage:0.3189496248549607;weights.minionDamage:0.3;weights.tickDamage:0.21709485534439066;weights.wastedBlow:-0.4172580877032298;weights.wallSlam:1;weights.pushedOutDamage:0;weights.allyDamage:-1;weights.allyKill:-3;weights.incomingDamage:-1.3129571579917725;weights.guardedDamage:0.11516316532732859;weights.silencedDamage:-0.14442538705512342;weights.retaliationDamage:1;weights.retaliationStatus:0.1;weights.allyHeal:1;weights.allyShield:1.904684201792519;weights.allyStatus:0.056548316309199716;weights.foeStatus:0.2733876147783083;weights.summonPlaced:0.6971504942021628;weights.endDistance:-0.10152639304731348;weights.endFacing:0.3172362684645422;weights.cardSpent:-0.1024678551416842;weights.usableUsed:0.02084373269588979)"
```

### Renard

```
--ai "funnel(nbChainIsValid:30;nbChainCanBeGood:10;nbChainSeemsGood:1;nbChainIsGood:1;positions:start;weights.damage:1;weights.heal:0.6392639292795295;weights.shield:1;weights.summon:0.6249179640423225;weights.status:0.22682297058179063;weights.move:0.3298367442780992;weights.reachClosed:0.05700369836055581;weights.reachOpened:-1;weights.roughCardSpent:-0.8223927771236643;weights.roughUsableUsed:-0.05271243031810503;weights.foeDamage:1;weights.foeKill:3;weights.earlyDamage:0.7884367691149274;weights.minionDamage:0.3;weights.tickDamage:1;weights.wastedBlow:-1.3785782458117206;weights.wallSlam:1;weights.pushedOutDamage:0;weights.allyDamage:-1;weights.allyKill:-3;weights.incomingDamage:-1.328785564731976;weights.guardedDamage:0;weights.silencedDamage:0;weights.retaliationDamage:1;weights.retaliationStatus:0.1;weights.allyHeal:1;weights.allyShield:1.491407352665305;weights.allyStatus:-0.22850023543321338;weights.foeStatus:0.3776361894730222;weights.summonPlaced:0.10283797674863042;weights.endDistance:0.057059917618177476;weights.endFacing:0.464711763809152;weights.cardSpent:-0.24950888563617157;weights.usableUsed:0.41687362146152873)"
```

### Hibou

```
--ai "funnel(nbChainIsValid:30;nbChainCanBeGood:10;nbChainSeemsGood:1;nbChainIsGood:1;positions:start;weights.damage:1;weights.heal:1;weights.shield:1;weights.summon:1;weights.status:0.1;weights.move:0.2;weights.reachClosed:1;weights.reachOpened:-1;weights.roughCardSpent:-0.1;weights.roughUsableUsed:-0.1;weights.foeDamage:1;weights.foeKill:3;weights.earlyDamage:0.3;weights.minionDamage:0.3;weights.tickDamage:1;weights.wastedBlow:-0.5;weights.wallSlam:1;weights.pushedOutDamage:0;weights.allyDamage:-1;weights.allyKill:-3;weights.incomingDamage:-1;weights.guardedDamage:0;weights.silencedDamage:0;weights.retaliationDamage:1;weights.retaliationStatus:0.1;weights.allyHeal:1;weights.allyShield:1;weights.allyStatus:0.1;weights.foeStatus:0.1;weights.summonPlaced:1;weights.endDistance:-0.05;weights.endFacing:0.3;weights.cardSpent:-0.1;weights.usableUsed:-0.1)"
```
