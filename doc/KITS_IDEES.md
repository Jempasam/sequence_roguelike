# Idées de kits : 29 kits (v2, après commentaires)

Idées brutes, ni équilibrées ni dédoublonnées sauf mention. Chaque kit a une ligne Avantage / Contrainte et trois tableaux : cartes, objets, usables.

Colonne `x` :
- `D` : nouveau, dans le deck de base (3 cartes par kit au plus, plus 1 objet et 1 usable).
- `B` : nouveau, dans le booster du kit, hors deck de base.
- `E` : existe déjà et est dans le kit, seul le nom est donné.

Colonne `Input->Output` : ce que la carte prend et ce qu'elle donne. `∅` = ne prend rien. Types : action, préparation, élément, potion, module, bête, carte. Pour un objet ou un usable : `-`.

Tous les decks commencent par les cartes communes (E) : Dash arrière, Viser, Viser, Attendre, et finissent par Esquive. Elles ne sont pas répétées ci-dessous.

Une carte n'est écartée que si elle est un doublon exact d'une carte existante (nommée dans « Écartées »). Quand une idée ressemble sans être identique, elle reste, avec ce qui la différencie, ou elle est listée dans « À trancher ».

## Inspirations
- Kits 1 à 16 : classes de Dofus. Fracasseur (Iop), Tireur d'élite (Cra), Verbomage (Eniripsa), Flagellant (Sacrieur), Faiseur de poupées (Sadida), Dompteur (Osamodas), Chercheur d'or (Enutrof), Rôdeur (Sram), Horloger (Xélor), Flambeur (Ecaflip), Bastionnaire (Féca), Lutteur (Pandawa), Sapeur (Roublard), Comédien (Zobal), Vaporiste (Steamer), Passeur (Éliotrope).
- Kits 17 à 24 : classes de Mewgenic. Traqueur (Chasseur de chats), Sorcier errant (Sorcier de gouttière), Détrousseur (Voleur de gouttière) ; Combattant, Gardien, Clerc, Nécromancien et Psychique gardent leur nom.
- Kits 25 à 29 : thèmes transversaux (marques, taille, objets invoqués, bombes).

## Carte de départ du lot
| x | Nom | Input->Output | Description |
|---|---|---|---|
| D | Écu | ∅->action | Prend Écu 1 (annule une attaque subie). |

---

# Mécaniques à créer

Relues contre le code. Corrections au tableau de règles plus bas : **Écho** existe en partie (`process/subs/echo.ts` avec `echoOf`/`isEcho`, `Parroting`, `Mimicking`) ; **Triple diagonale** est la `Double diagonale` existante (`card/subs/modifier/DoubleDiagonal.ts`) avec un pas « en face » en plus ; le statut `GIANT` « géant » existe déjà (`BubbleStatuses.ts`) et ne touche pas la taille.

## Forme de chaque mécanique
### Dossier dans `battle/mecanic/`
| Mécanique | Dossier | Contenu et précisions |
|---|---|---|
| Porter (ex-Accroche généralisée) | `carry/` | Quand le porteur bouge, les portés ont le mouvement relatif (offset gardé dans le repère du porteur, comme `Hook` de `Links.ts`). Le lien est la mécanique ; sa création ne l'est pas : `Accroche` = je m'accroche à quelqu'un et je le porte, lance perçante = je frappe quelqu'un et il me porte (rôles inversés, comme `Skewering` à l'envers). Le jet est une carte au-dessus qui lâche puis déplace (modèle `SlingshotPull`). `Lasso` (traction ponctuelle) reste à part. |
| Visibilité + Caché | `visibility/` | Nouveau hook moteur : la secretisation (`Battle.secretize`, `secretizeSave`) retire du save les unités que le viewer ne voit pas, donc les IA et le joueur décident sans elles ; la simulation réelle garde tout le monde (les zones touchent toujours). Le dossier porte le mot clé, `hide`/`reveal`, le signal. Extension possible : brouillard de guerre via un prédicat `canSee(viewer, unit)` dépendant de la distance (utile à `Masque d'ombre`). |
| Chance | `luck/` | `battle.rng` est appelé en direct partout (`GambleCard`, `Shotgun`, `RandomCard`, visée aléatoire) : il faut un `roll`/`pick` biaisé que tous les sites utilisent, sans tirer deux fois (la séquence seedée, les rejeux et l'hôte en dépendent). |
| Point faible | `weakpoint/` | `inTheBack` et `BACKSTAB = 2` sont dans `Dagger.ts` : le côté faible devient une propriété d'unité (tirée au début du combat, sauvegardée ou dérivée de la seed), `Dague` et `Assassinat` migrent dessus. |
| Taille | `size/` | `stats.size` existe et pilote déjà le hitbox ; reste Grand/Petit comme modificateurs, une lecture pour les cartes, et la résolution des chevauchements. |
| Cadavre | `corpse/` (helpers, mots clés, aperçus) | Le vrai travail est un **hook moteur** : `Unit.die` laisse un corps, `Battle.corpses`, relèvement. Voir plus bas. |
| Détonation | facultatif | Voir « Explosions ». |

### Autre couche, pas de dossier
| Idée | Où |
|---|---|
| Écu | Sous-classe de `Guard` sans réaction, ou drapeau « s'use par étape » sur `Guard`. |
| Perçant | Drapeau `piercing` sur `IncomingDamage`/`HeartDamage`/`Hearts.damage`, à propager par `strike`, `explode`, `Vulnerability`, `Bonds`. |
| Écho | Statut à charges, réutilise `echoOf`/`isEcho`. |
| Marque longue | Compose les statuts existants `Mark`, `FRAGILE`, `BLEEDING` (`Wounds.ts`). |
| Nuage | `Hazard` qui recalcule l'appartenance sur `RELOCATED`/`moved`/`spawned` (modèle `Soapy`). |
| Masque | Groupe exclusif sur `StatusType` lu par `applyStatus` (servirait aussi à Grand/Petit). |
| Cœurs échangés ou donnés, Soin en chaîne | Méthodes de `Hearts` ; `onHeal` n'a ni source ni `derived`. |
| Mémoire de poses | Statut ou process : photo `{position, direction}` à chaque round. |
| Portail | Pas de dossier pour l'instant : un corps traversable lié + `teleport` + un détour de `rayFrom` pour les tirs. |
| Vol | Prérequis moteur : or par unité, retrait d'or, transfert d'objet. |
| Triple diagonale | `ModifierCard` : refactorer `doubled` pour prendre la liste des côtés. |

### Précisions et points à trancher
- **Porter** : le porté ne peut pas agir (filtre à écrire dans `playTurn`/`stepStarted`) ; le porté reste tangible et peut être bloqué (préférer `Leap` + `unblock`, comme `Haunting`) ; chaîne A porte B porte C ; mort du porteur ; jet par `shoveViolently` ou par le calcul de `SlingshotPull`.
- **Visibilité** : le save référence les unités par index, retirer une unité impose de réindexer tout le save ; les liens vers une unité retirée tombent ; le viewer ne se retire jamais ; visibilité par camp ou par unité ; un Caché reste-t-il invisible tout le round ; « première attaque » = `attacking` (même sans toucher) ou `hitting` (touche) ; un tir en ligne (`rayFrom`) touche toujours un Caché.
- **Portail** : anti-boucle (sortir de B puis rentrer dans A) ; les zones en ligne calculées d'un bloc (`MegaLaser`, `Volleys`, `Ricochet`, `Spit`, `Shotgun`, `LaserLink`) sont à revoir pour les tirs.
- **Explosions** : `battle.explode` est déjà la règle commune ; le dupliqué, ce sont les déclencheurs (mort, perte de cœur, contact, mèche) et leurs aperçus. Un dossier apporterait un mot clé « explose » unique, des signaux, `shown.ts` et une seule garde de récursion (`effectDepth`, `derived`). Il ne vaut le coup que si au moins deux des nouveaux déclencheurs (contact, dégât) sont écrits.
- **Cadavre** : l'unité morte reste déjà dans `battle.units` avec `alive === false` ; à définir : accesseur `Battle.corpses` (hors `zone`), relèvement (recréer processus, pas et plan : `Resurrection` agit avant `die`), sauvegarde d'une unité sans cœur, fin de combat, texte « tombe ». Marqueur par champ, pas par statut (`die` les retire).
- **Taille** : un changement de taille crée des chevauchements que rien ne résout ; « Grand » lit-il le statut ou la valeur (des monstres ont `size: 2`) ; le clone passe par `bases` et garderait Grand sans le statut.
- **Écu/Perçant** : Écu égale l'Esquive sauf l'usure par étape, dire ce qui le termine ; dire si Perçant traverse l'esquive (c'est une `Guard`) ; il ne sert que contre les gardes physiques.
- **Vol** : à cadrer avant les cartes (Détrousseur) ; Passeur, Clerc et Nécromancien dépendent du détour de tir, du relèvement et de Cadavre.

### Tableau de règles (v1, à lire avec les corrections ci-dessus)

| Mécanique | Règle | Cartes qui s'en servent |
|---|---|---|
| Écu | Garde qui annule une attaque physique subie, sans recul, et ne s'use pas par étape (le `Bouclier en bois` existant repousse l'attaquant et perd un niveau à chaque étape). | Écu, Armure de bastion, Bastion, Plaid, Mur de bouclier |
| Perçant | Un coup perçant ignore les gardes. Prérequis moteur : un drapeau sur les dégâts reçus, lu par les gardes. | Couper, Piqûre, Châtiment divin |
| Caché | Statut : l'unité n'est plus visée par les ciblages automatiques (viser, plus proche), perdu à sa première attaque. Un coup de zone la touche encore. Un piège peut être caché, ce qui rend le `Piège à ours` invisible aux adversaires. | Invisibilité, Masque d'ombre, Cache dans la botte, Piège à ours, Cloche d'alerte |
| Nuage | Zone qui donne Caché aux unités dedans, tant qu'elles y restent. | Nuage de vapeur, Tempête de poils |
| Cadavre | Une unité morte laisse son corps sur le terrain, sans collision, ciblable seulement par les cartes qui le disent. Aujourd'hui elle disparaît. Un cadavre peut être relevé avec 2 cœurs bleus. | Résurrection légère, Fosse commune, Faux funèbre |
| Taille | Statuts Grand (taille +, portée et dégâts en plus, plus facile à toucher) et Petit (taille -, esquive, dégâts en moins). Des cartes lisent la taille de la cible ou de l'unité. | Gigantisme, Piétinement, Rapetissement, Dé à coudre |
| Masque | Groupe de statuts exclusifs : en prendre un retire les autres. Exception : Théâtre. | Kit Comédien |
| Porter (ex-Accroche généralisée) | L'accroche existante (`Accroche`, `Lasso`) devient un lien de prise : le porté suit le porteur, ne peut pas agir, peut être jeté en ligne droite avec dégâts à l'arrivée. Les cartes qui interagissent le font avec la prise, pas avec la portée. | Soulevé, Lancer, Grimpe, Lasso |
| Portail | Deux corps liés : une unité ou un tir qui entre par l'un sort par l'autre. | Kit Passeur |
| Marque longue | Une marque de plusieurs rounds, posée sur une unité tirée au hasard, par famille d'effets (dégâts, fragilité, saignement). | Marque du chasseur, Augment prismatique |
| Point faible | Chaque unité a un côté faible (dos, flanc) tiré au début du combat ; un coup venu de ce côté fait des dégâts en plus. Généralise le « ×2 dans le dos » de `Dague` et `Assassinat`. | Point faible, Coup dans le dos |
| Vol | Prend un objet ou de l'or à une unité. L'objet est rendu à la fin du combat. Peu de monstres portent un objet, donc le vol vise surtout l'or. | Pickpocket, Butin, Crochet |
| Cœurs échangés ou donnés | Échange les cœurs de deux unités, ou en donne. | Folie sacrificielle, Mot de sacrifice |
| Soin en chaîne | Un soin, un don de cœur ou un statut positif donné saute à un voisin. | Chaîne de soins |
| Explose au contact / au dégât | Statuts infinis : l'unité explose quand un corps la touche, ou quand elle subit un dégât. | Dynamite à mèche, Bombe collante |
| Écho | Statut : tes N prochaines actions sont jouées deux fois. | Sablier d'horloger, Aiguille d'horloger |
| Mémoire de poses | L'unité garde ses positions des derniers rounds. | Raulebaque |
| Chance | Statut : tes prochains tirages au sort te favorisent. Le mot clé Hasard existe déjà. | Chance du flambeur, Trèfle |
| Triple diagonale | Modificateur : l'action est jouée en face, à 45° à gauche puis à 45° à droite. | Mur de ronces |

## Mécaniques existantes réutilisées
Sans prérequis moteur, contrairement à Porter, Caché et Cadavre :
- Poussée violente (choc de 1 dégât par obstacle) : `Lancer` (Lutteur), `Tir repoussant` (Tireur d'élite). Elle s'emboîte avec `Queue de billard` et `Cuite`.
- Élan (`Momentum`) : `Virage serré` (Combattant), qui lui rend la maniabilité (il se perd au-delà de 10° de rotation).
- Rituel d'éléments : `Rituel` (Sorcier errant) contourne le « un seul élément en main » et permet les réactions.
- Observers de douleur : `Rancune`, `Fièvre de combat` (Flagellant).
- Suivi d'une unité : `Grimpe` (Lilliputien), statut sur le modèle de `Lance perforante`.
- `Forme éthérée` : `Fuite` (Détrousseur) sans passer par Caché.
- `Surchauffe` : `Os surchauffé` (Nécromancien). `Vulnérabilité` : Chasseur de points faibles.

## Modifications de cartes existantes
- `Mine` : le rayon de déclenchement est élargi (remplace Bombe de proximité).
- `Piège à ours` : devient invisible aux adversaires, avec Caché (remplace Piège sournois).
- `Marque` : touche à distance, portée limitée (remplace Flèche marquante).
- `Provocation` : reste telle quelle. Provocation lourde est écartée.

## Bombes
Toute carte de bombe s'écrit avec quatre champs : entrée (∅, potion, élément), déclencheur (mèche, contact, dégât, retard), effet, lanceur touché ou non. La `Bombe` existante : ∅->action, lancée devant, joue juste après toi, explose en 1,5 m, toi compris.

## À trancher
- Bombe à écho : `Bombe` + `Répéter ×2` pose déjà deux bombes qui explosent chacune une fois. Une seule bombe qui explose deux fois est différente. Recommandé : écarter.
- Mot de soin : `Bandage` et `Potion de soin` soignent sur soi ; `Potion jetable` + `Potion de soin` soigne en zone. La différence est « soigne l'allié devant ». Collage nommé ou carte.
- Charge de bouclier : `Bélier` fonce et repousse ; l'idée donne une garde en chargeant.
- Aura sacrée : zone qui soigne sans corps, contrairement à `Totem`.
- Jeu de pattes : `Esquive` puis `Coup d'épée` existent en deux cartes, l'idée les met en une étape.
- Tourelle de soutien : tu l'as notée comme `Totem` ; elle cible l'allié le plus proche au lieu d'un rayon.

---

# Kits

## 1. Fracasseur
Gros coups, force qui monte.
- Avantage : frappes lourdes, force.
- Contrainte : chaque coup lourd coûte 1 cœur ; à court de cœurs, le kit ne joue plus ses meilleures cartes.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Estoc | | |
| E | Grande estoc | | |
| D | Épée céleste | ∅->action | Frappe en zone large (cône de 3 m) devant : 2 dégâts, +2 si une seule unité est touchée. Perd 1 cœur. |
| D | Couper | ∅->action | Frappe devant, Perçant (ignore les gardes). Perd 1 cœur. |
| D | Tempête de puissance | ∅->action | Frappe tout autour : 2 dégâts, +1 par cœur que tu as perdu. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Pierre à aiguiser | | |
| D | Casque de fracasseur | - | Début du combat : +1 force. Chaque cœur perdu donne +1 dégât au prochain coup, une fois par round. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Élixir de force | | |
| D | Parchemin de force | - | +2 force ce round. 2 utilisations par combat. |

Écartées : Colère du fracasseur (`Frappe démoniaque` fait déjà un coup lourd, la force permanente est trop forte), Bond (`Saut sur tête`, `Dash dégât`), Concentration du fracasseur (ressemble à plusieurs cartes existantes).

## 2. Tireur d'élite
Tirs lointains, tirs spéciaux.
- Avantage : portée, tirs qui placent.
- Contrainte : ne peut pas bouger le round où il tire ; au corps à corps, il perd son avantage.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Tir | | |
| E | Arbalète | | |
| E | Ricochet | | |
| D | Tir entravant | ∅->action | Tire : la cible touchée est en racines 1 étape. |
| D | Tir repoussant | ∅->action | Tire : la cible touchée est repoussée violemment de 1 m (choc de 1 dégât contre un mur ou une unité). |
| D | Tir critique | ∅->action | Tire : dégâts doublés si la cible est à plus de 4 m. |
| B | Flèche punitive | ∅->action | Tire : +1 dégât par mètre parcouru par la cible ce round. |
| B | Œil de lynx | ∅->action | +1 m de portée pendant 3 rounds. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Longue-vue | | |
| D | Carquois enchanté | - | Le premier Tir de chaque round qui touche à plus de 4 m donne +1 précision jusqu'à la fin du round. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| D | Flèche d'argent | - | Donne un Tir à ta main, dégâts doublés. 3 utilisations. |

Écartées : Flèche enflammée (`Étincelle` = Petit sort + Feu).

## 3. Verbomage
Soins, mots magiques.
- Avantage : soins puissants sur les alliés, buffs.
- Contrainte : ne se soigne que par `Bandage` et `Prière` ; tous ses mots visent un allié.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Bandage | | |
| E | Prière | | |
| D | Mot d'éclat | ∅->action | Soigne de 2 cœurs l'unité devant et blesse de 2 les unités à 1 m d'elle. Les deux valeurs montent avec le soin. |
| D | Mot stimulant | ∅->action | Le prochain coup de l'allié devant fait +2 dégâts. |
| D | Mot de soin | ∅->action | À trancher : soigne de 2 cœurs l'allié devant. |
| B | Mot de sacrifice | ∅->action | Donne 3 cœurs à un allié, et en perd autant. |
| B | Mot de prévention | ∅->action | Pose Écu 1 sur l'allié devant. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Trousse de soin | | |
| D | Baguette de verbomage | - | Tes soins sur un allié soignent 1 cœur de plus. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Potion de soin | | |
| D | Poudre de vie | - | Soigne 1 cœur chaque allié à 3 m. 2 utilisations. |

Écartées : Mot interdit (bof).

## 4. Flagellant
Douleur convertie en dégâts.
- Avantage : dégâts qui montent avec la douleur.
- Contrainte : chaque carte coûte des cœurs ; plus il est faible, plus il est dangereux, mais plus il meurt vite.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Coup du sacrifice | | |
| E | Soif de sang | | |
| E | Rancune | | |
| E | Fièvre de combat | | |
| D | Châtiment | ∅->action | Frappe : +1 dégât par cœur perdu ce round. |
| D | Douleur partagée | ∅->action | Les dégâts que tu subis ce round sont aussi infligés à l'unité la plus proche. |
| D | Transposition de douleur | ∅->action | Perds 2 cœurs, inflige 2 dégâts à chaque unité à 2 m. |
| B | Punition | ∅->action | Dégâts égaux aux attaques subies ce round. |
| B | Frénésie sanglante | ∅->action | Perd 1 cœur par round, +1 force à chaque fois. |
| B | Folie sacrificielle | ∅->action | Échange place et cœurs avec un allié. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Pacte de sang | | |
| D | Bracelet d'épines | - | Chaque dégât subi blesse de 1 l'attaquant au corps à corps. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Fiole de sang | | |
| D | Élixir de douleur | - | Perds 1 cœur, gagne 2 rounds de force. |

## 5. Faiseur de poupées
Poupées et ronces.
- Avantage : invocations qui absorbent et soignent.
- Contrainte : ses poupées ont peu de cœurs ; il doit en reposer sans cesse.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Plante | | |
| E | Ronces | | |
| D | Poupée gonflable | ∅->action | Invoque une poupée qui prend les coups et soigne en mourant. |
| D | Triple diagonale | action->action | L'action est jouée en face, puis à 45° à gauche et à droite, en une étape. |
| D | Mur de ronces | ∅->action | Fusion nommée : Triple diagonale + Ronces. |
| B | Poupée sanguine | action->action | La poupée de l'action qui suit frappe quand on la blesse. Fusion nommée possible. |
| B | Sacrifice poupesque | ∅->action | Échange de place avec une de tes invocations. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Poupée de chiffon | | |
| D | Graine éternelle | - | Chaque invocation qui disparaît laisse une ronce. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Sac de plantes | | |
| D | Arrosoir | - | Soigne de 2 cœurs une de tes invocations. 3 utilisations. |

Écartées : Arbre de vie (`Totem`), Ronce multiple (une carte qui n'est qu'un cran plus forte ; remplacée par Triple diagonale et Mur de ronces), Cadeau de la nature (`Pioche`).

## 6. Dompteur
Bêtes dressées.
- Avantage : bêtes qui se renforcent entre elles.
- Contrainte : peu d'attaques directes ; il faut des bêtes en vie.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Loup | | |
| E | Invocation | | |
| D | Crapaud explosif | ∅->action | Invoque un crapaud qui explose au premier contact. |
| D | Cri du Tofu | ∅->action | Tous tes alliés de la même famille d'invocation que ta bête avancent d'un pas. |
| D | Griffe commune | ∅->action | Ta bête invoquée frappe en même temps que toi, via sa famille de cartes. |
| B | Bouftou charge | ∅->action | Bête lourde qui repousse en frappant. |
| B | Dragonnet | ∅->action | Bête qui crache sur la ligne devant. |
| B | Laisse spirituelle | ∅->action | Contrôle une bête adverse 2 rounds. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Collier de crocs | | |
| D | Flûte de dompteur | - | Chaque bête invoquée gagne 1 cœur bouclier. Renommé : `Sifflet` existe déjà (usable). |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Chapeau magique | | |
| D | Œuf de dragon | - | Invoque un dragonnet devant toi. Une fois par combat. |

## 7. Chercheur d'or
Pièces, trésors.
- Avantage : les pièces au sol font des dégâts et des cœurs.
- Contrainte : sans pièces sur le terrain, il frappe faible.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Pièce | | |
| E | Pioche | | |
| D | Maladresse | ∅->action | Jette des pièces en cercle autour de toi. |
| D | Cupidité | ∅->action | +1 dégât à la prochaine attaque par pièce sur le terrain. |
| B | Chance du chercheur | ∅->action | Retire la pire carte de ta main. |
| B | Pluie de pièces | ∅->action | 5 pièces tombent aux alentours. |
| B | Coffre piégé | ∅->action | Coffre qui explose à l'ouverture et laisse des pièces. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Gant de pêcheur | | |
| D | Sac d'or | - | Chaque pièce ramassée donne 1 cœur bouclier. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| D | Pelle pliante | - | Pose une pièce devant toi. 6 utilisations. |

Écartées : Pelle (intérêt à trouver : ramasser la pièce sous la cible se fait déjà en marchant dessus).

## 8. Rôdeur
Pièges, dos, invisibilité.
- Avantage : dégâts énormes dans le dos ou sur un piégé.
- Contrainte : fragile de face ; il doit disparaître ou piéger avant de frapper.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Piège à ours | | |
| E | Coup d'assassin | | |
| D | Invisibilité | ∅->action | Caché 2 rounds, perdu à la première attaque. |
| D | Coup dans le dos | ∅->action | Dégâts doublés dans le dos, triplés si la cible est piégée. |
| D | Piège de masse | ∅->action | Piège en croix, 4 cases. |
| B | Concentration de chakra | action->action | Le prochain piège est joué deux fois (Répéter ×2 restreint aux pièges). |
| B | Piège répulsif | ∅->action | Piège qui repousse en zone. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Yeux dans le dos | | |
| D | Semelles silencieuses | - | Pas de dégât de piège pour toi. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Bocal de silence | | |
| D | Poudre aveuglante | - | Les ennemis à 2 m tournent le dos. 2 utilisations. |

Écartées : Piège sournois (le `Piège à ours` devient invisible).

## 9. Horloger
Temps, rejeu, Écho.
- Avantage : actions jouées deux fois, positions rejouées.
- Contrainte : il doit préparer ; ses cartes sont fortes seulement dans un ordre précis.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Manipulation temporelle | | |
| E | Répétition | | |
| D | Sablier d'horloger | ∅->action | Prend Écho 1. |
| D | Raulebaque | ∅->action | Remet l'unité devant à sa position d'il y a deux rounds (mémoire de poses). |
| D | Cadran d'horloger | ∅->action | Pose un cadran qui explose tous les 2 rounds. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Sablier | | |
| D | Aiguille d'horloger | - | Chaque Écho que tu prends dure 1 niveau de plus. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Montre magique | | |
| D | Sablier de poche | - | Prend Écho 1. 2 utilisations par combat. |

Écartées : Rembobinage (mouai), Momification et Contre-temps (`Trou de mémoire`).

## 10. Flambeur
Hasard, tout ou rien.
- Avantage : gros gains aléatoires, tirages refaits.
- Contrainte : chaque carte peut se retourner contre lui.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | 50 % | | |
| E | Coup incertain | | |
| D | Pile ou face | ∅->action | Une chance sur deux : gros dégâts, sinon tu les subis. |
| D | Roulette | ∅->action | Frappe une unité tirée au hasard parmi toutes. |
| D | Chance du flambeur | ∅->action | Prend Chance 1 : le prochain tirage au sort te favorise. |
| B | Tout ou rien | action->action | Double les dégâts ou les annule, au hasard. |
| B | Griffe de joueur | ∅->action | Dégâts de 1 à 6 au hasard. |
| B | Bonne étoile | ∅->action | Rejoue une carte tirée au hasard dans la défausse. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Dé pipé | | |
| D | Trèfle du flambeur | - | Un tirage au sort raté par round est refait. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Mélangeur | | |
| D | Dé d'or | - | Tire une carte Hasard dans ta main. 3 utilisations. |

## 11. Bastionnaire
Armures, glyphes, Écu.
- Avantage : gardes qui tiennent, zones protégées.
- Contrainte : presque aucun dégât direct ; il use les ennemis.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Bouclier en bois | | |
| E | Blindage | | |
| D | Glyphe d'agression | ∅->action | Sol piégé durable : dégâts à chaque unité qui y entre, plusieurs fois. |
| D | Armure de bastion | ∅->action | Écu 2, perd 1 niveau par round. |
| D | Glyphe de blocage | ∅->action | Zone infranchissable 2 rounds. |
| B | Bastion | ∅->action | Les Écus de tous tes alliés valent +1. |
| B | Immunité | ∅->action | La prochaine attaque subie est renvoyée entière, une seule fois (le cœur épineux ne renvoie qu'à qui le brise). |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Ceinture de force | | |
| D | Bouclier-poupée | - | Début du combat : prend Écu 1. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Fiole de garde | | |
| D | Rune de glyphe | - | Pose un sol piégé devant toi. 3 utilisations. |

## 12. Lutteur
Porter et jeter.
- Avantage : contrôle des unités saisies, gros dégâts autour.
- Contrainte : porter l'immobilise ; tant qu'il porte, il n'avance pas.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Suplex | | |
| E | Lasso allié | | |
| D | Soulevé | ∅->action | Porte l'unité devant (prise) : elle ne peut plus agir. |
| D | Lancer | ∅->action | Jette l'unité portée en ligne droite, dégâts à l'arrivée. Poussée violente : choc (1 dégât) à chaque unité ou mur heurté en route. |
| D | Cuite | ∅->action | Alcool : +1 dégât reçu et infligé 2 rounds. Renommée : `Vulnérabilité` existe déjà (potion). |
| B | Gueule de bois | ∅->action | Étourdis-toi, gros dégâts autour. |
| B | Souffle d'ivresse | ∅->action | Brouille la direction d'une unité : elle se tourne au hasard à chaque étape. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Ceinture de la mort | | |
| D | Gourde de saké | - | Chaque unité portée soigne 1 cœur. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Élixir de fureur | | |
| D | Bouteille de saké | - | +1 force, -1 précision ce round. |

Écartées : Bambou (pas compris). Le kit ressemble au `Cheval` mais sans le mouvement ; les cartes interagissent avec la prise, pas avec la portée.

## 13. Sapeur
Bombes en chaîne (voir « Bombes »).
- Avantage : bombes qui se cumulent.
- Contrainte : les explosions le touchent aussi ; ses bombes durent peu.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Bombe | | |
| E | Mine | | |
| D | Bombe agglomérée | ∅->action | Entrée ∅. Déclencheur : mèche. Se colle aux bombes à 1 m et n'explose qu'une fois : dégâts additionnés, rayon +0,5 m. Touche le lanceur. |
| D | Bombe à retardement | ∅->action | Entrée ∅. Explose dans 3 rounds, +1 dégât par round passé. Touche le lanceur. |
| D | Pétard | ∅->action | Entrée ∅. Pose une petite bombe à chaque pas ce round. Touche le lanceur. |
| B | Bombe collante | ∅->action | Entrée ∅. Colle à l'unité touchée (explose au contact). |
| B | Dynamite à mèche | ∅->action | Entrée ∅. Explose quand on la frappe (explose au dégât). |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Bombe cardiaque | | |
| D | Bandoulière de bombes | - | Chaque bombe posée gagne 1 cœur bouclier. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Noyau explosif | | |
| D | Mèche lente | - | Retarde l'explosion de la bombe la plus proche de 1 round. 3 utilisations. |

Écartées : Poussée explosive (`Bombe` + une poussée de base).

## 14. Comédien
Masques, rôles.
- Avantage : un masque donne un rôle complet.
- Contrainte : un seul masque à la fois, et chaque masque a un défaut.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Coup d'épée | | |
| E | Provocation | | |
| D | Masque de rage | ∅->action | +1 force, +1 dégât subi, 3 rounds. |
| D | Masque de vitesse | ∅->action | +50 % de déplacement, -1 dégât, 3 rounds. |
| D | Masque d'ombre | ∅->action | Caché hors mêlée 3 rounds (non visé à plus de 1 m). |
| B | Vol de masque | ∅->action | Retire le masque de l'unité devant et le met sur toi. |
| B | Théâtre | ∅->action | Porte deux masques à la fois ce round. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Masque effrayant | | |
| D | Visage de scène | - | Chaque masque dure 1 round de plus. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| D | Boîte à masques | - | Donne un masque tiré au hasard. 3 utilisations. |

Écartées : Changement de masque (inutile : prendre un masque retire déjà l'ancien).

## 15. Vaporiste
Tourelles et vapeur. Ressemble à l'Ingénieur de tourelles existant, en plus abouti.
- Avantage : tourelles qui tirent en cône, en zone, deux fois.
- Contrainte : ses tourelles surchauffent et meurent vite (cœurs de temps).

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Tourelle | | |
| E | Vapeur | | |
| D | Canon d'appoint | ∅->action | Tourelle qui tire en cône. |
| D | Nuage de vapeur | ∅->action | Nuage : les unités dedans sont Cachées. |
| D | Surpression | ∅->action | Une unité invoquée joue ses deux prochaines étapes tout de suite, puis meurt. Renommée : `Surchauffe` existe déjà (carte et statut). |
| B | Tourelle de soutien | ∅->action | Tourelle qui soigne l'allié le plus proche (à trancher vs `Totem`). |
| B | Maintenance | ∅->action | Répare tes tourelles de 2 cœurs. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Engrenage | | |
| D | Chaudière portative | - | Chaque tourelle gagne 1 cœur de temps. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Tourelle pliable | | |
| D | Manomètre | - | Une tourelle tire tout de suite. 3 utilisations. |

Écartées : Tourelle à vapeur (`Tourelle`).

## 16. Passeur
Portails, déplacements. Regroupe deux idées : portails d'unités et portails de tirs.
- Avantage : unités et tirs qui traversent.
- Contrainte : une seule paire de portails à la fois ; les portails ont peu de cœurs de temps.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Blink | | |
| E | Échange | | |
| E | Trou noir | | |
| D | Portail | ∅->action | Invoque deux portails liés, l'un à 0,65 m devant, l'autre à 3 m devant, pour 3 rounds. Ce qui entre par l'un sort par l'autre, unités et tirs. |
| D | Coup de portail | ∅->action | Frappe qui traverse un portail. |
| D | Fermeture | ∅->action | Retire tes portails et blesse de 2 ceux qui s'y trouvent. |
| B | Portail double | ∅->action | Les tirs qui y passent sont dupliqués. |
| B | Portail instable | ∅->action | Change de place au hasard chaque round. |
| B | Portail piégé | ∅->action | 1 dégât à tout ennemi qui le traverse. |
| B | Élan de portail | ∅->action | Chaque téléportation (portail, Blink) donne 1 pas de plus ce round. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Ailes | | |
| D | Œuf turquoise | - | Les portails durent 1 round de plus. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Cerf-volant | | |
| D | Pierre de portail | - | Pose un portail devant toi. 3 utilisations. |

Écartées : Ouverture sauvage (pas compris), Porte d'entrée, Porte de sortie et Portail d'attaque (fondus dans Portail et Portail double), Passage forcé (poussée + portail), Clé de passage et Craie de portail (redondants avec Œuf turquoise et Pierre de portail).

## 17. Combattant
Armes, élan, mêlée.
- Avantage : mêlée solide, enchaînements.
- Contrainte : aucun tir ; il doit s'approcher.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Coup circulaire | | |
| E | Tacle | | |
| D | Jeu de pattes | ∅->action | À trancher : Esquive 1 puis frappe +1 dégât, en une étape. |
| D | Lame affûtée | action->action | La prochaine attaque fait saigner (renommée depuis Griffes affûtées). |
| D | Poussée | ∅->action | Repousse et étourdit. |
| B | Virage serré | ∅->action | Se tourne vers l'ennemi le plus proche sans perdre l'Élan ; si le virage fait au moins 45°, gagne 1 niveau d'Élan (`Momentum` se perd sinon au-delà de 10°). |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Lame ébréchée | | |
| D | Collier clouté | - | Chaque coup au corps à corps donne 1 élan. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Bottes à réaction | | |

Écartées : Mêlée sauvage (`Coup circulaire`), Rage de chat (pas clair), Combo de griffes (`Combo` + un coup, trop fort), Croquette de force (doublon d'`Élixir de force`).

## 18. Traqueur
Distance, pièges, traque.
- Avantage : pièges, tirs de repli.
- Contrainte : fuit au contact ; il doit rester à distance.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Piège à ours | | |
| E | Tir de repli | | |
| D | Tir au jugé | ∅->action | Tire sans te tourner, dans l'axe, avec +1 de portée et -1 dégât. |
| D | Fil piège | ∅->action | Pose un câble de 2 m en travers : toute unité qui le franchit tombe (étourdi 1, dos tourné). |
| D | Filet | ∅->action | Immobilise une unité 2 étapes (racines). |
| B | Chasse à courre | ∅->action | Poursuit une cible, +1 dégât par pas. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Œil du prédateur | | |
| D | Trophée d'oreille | - | Chaque chasse gagnée donne 1 or. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Flasque de glu | | |
| D | Croquette appât | - | Pose un leurre à 3 m. 4 utilisations. |

Écartées : Appât (`Leurre`), Flèche marquante (`Marque` à distance).

## 19. Sorcier errant
Magie variée.
- Avantage : sorts en zone et en chaîne.
- Contrainte : un seul élément en main à la fois.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Électricité | | |
| E | Petit sort | | |
| E | Rituel | | |
| D | Tempête de poils | ∅->action | Nuage de poils : les unités dedans sont Cachées. |
| B | Copie magique | ∅->action | Relance le dernier sort adverse. Utilisation limitée aux combats contre des lanceurs de sorts. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Grimoire | | |
| D | Boule de laine | - | Chaque sort donne 1 étincelle à l'unité la plus proche. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Bâton de Sorcier | | |
| D | Poudre de lune | - | Un élément au hasard dans ta main. 3 utilisations. |

Écartées : Éclair de chat (`Conjuration` + `Électricité`), Sort de glace (`Bruine`), Boule de poil (pas compris), Aura magique (revient à `Répéter ×2`).

## 20. Gardien
Défense lourde.
- Avantage : gardes, retours de dégâts.
- Contrainte : Posture de garde interdit d'avancer.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Blocage | | |
| E | Rempart | | |
| D | Posture de garde | ∅->action | Écu 2, tu ne peux plus avancer ce round. |
| D | Contre-attaque réactive | ∅->action | Renvoie les dégâts subis ce round. |
| D | Mur de bouclier | ∅->action | Écu 1 à l'allié juste derrière toi et à celui juste devant. |
| B | Provocation lourde | ∅->action | Provocation à 4 m (au lieu de 1,15 m). |
| B | Charge de bouclier | ∅->action | À trancher : fonce, repousse et donne Écu 1 à l'arrivée. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Coquille d'escargot | | |
| D | Gamelle de fer | - | La première attaque de chaque round est réduite de 1. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Fiole de garde | | |
| D | Plaid | - | Prend Écu 1. Une fois par combat. |

Écartées : Armure naturelle (pas clair).

## 21. Détrousseur
Vols, esquive.
- Avantage : vol, esquive, coups sur les cibles qui bougent.
- Contrainte : peu de cœurs ; le vol vise surtout l'or.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Dague | | |
| E | Pas de l'ombre | | |
| D | Pickpocket | ∅->action | Frappe et vole 1 or, ou l'objet de la cible s'il en a un (rendu à la fin du combat). |
| D | Coup bas | ∅->action | Dégâts doublés sur une unité qui vient de bouger. |
| B | Fuite | ∅->action | Prend `Forme éthérée` jusqu'à la fin du round : corps sans prise, intouchable, repris dès que tu blesses. N'a pas besoin de Caché. |
| B | Butin | ∅->action | Gagne 1 or par dégât infligé. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Éperons | | |
| D | Gants de soie | - | Les objets que tu voles ne sont pas rendus à la fin du combat. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Fiole de verre | | |
| D | Crochet | - | Vole 1 or à l'ennemi le plus proche. 3 utilisations. |

Écartées : Feinte (`Pas de deux` échange déjà place et orientation), Sac de voleur (`Pioche`).

## 22. Clerc
Soins et protections.
- Avantage : soins, gardes, relèvement.
- Contrainte : presque aucune attaque, seulement Châtiment divin.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Bandage | | |
| E | Purge | | |
| D | Aura sacrée | ∅->action | À trancher : zone sans corps où les alliés guérissent 1 cœur par round. |
| D | Châtiment divin | ∅->action | Dégâts sacrés : Perçant (ignore les gardes), seulement sur les unités blessées. |
| D | Mot de pardon | ∅->action | Retire un mauvais statut d'un allié. |
| B | Résurrection légère | ∅->action | Relève un allié mort à courte portée, avec 2 cœurs bleus (cadavre). Aucun lien avec le statut `Résurrection`. |
| B | Chaîne de soins | action->action | Le soin, le don de cœur ou le statut positif de l'action saute à un voisin. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Amulette de vigueur | | |
| D | Collier de clochette | - | Chaque soin donne 1 cœur bouclier. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Résurrection | | |
| D | Eau bénite | - | Soigne 1 cœur chaque allié à 2 m. 3 utilisations. |

Écartées : Bénédiction (bof).

## 23. Nécromancien
Morts, squelettes.
- Avantage : armées de squelettes, dégâts avec les morts.
- Contrainte : dépend des cadavres ; sans morts, il invoque à petite échelle.

Squelette : 2 cœurs, joue Coup d'épée à chaque round.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Faux | | |
| E | Autopsie | | |
| D | Os animé | ∅->action | Invoque un squelette. |
| D | Fosse commune | ∅->action | Les cadavres du combat reviennent en squelettes. |
| D | Drain de vie | ∅->action | Frappe : 2 dégâts, et te soigne de la moitié. |
| B | Armée d'os | ∅->action | Trois squelettes d'un coup. |
| B | Faux funèbre | ∅->action | +1 dégât par cadavre sur le terrain. |
| B | Danse macabre | ∅->action | Les squelettes agissent deux fois. |
| B | Os surchauffé | ∅->action | Invoque un squelette Surchauffé : +1 force, précision, mouvement, chaîne et pioche, chaque unité qu'il tue prolonge d'un round, il meurt à la fin. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Lanterne à âme | | |
| D | Crâne de chat | - | Chaque squelette gagne 1 cœur bouclier. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Kit de taxidermie | | |
| D | Poussière d'os | - | Invoque un squelette devant toi. 3 utilisations. |

## 24. Psychique
Esprit, télékinésie.
- Avantage : contrôle des unités à distance.
- Contrainte : sorts à courte portée ; fragile en mêlée.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Hypnose | | |
| E | Possession | | |
| D | Télékinésie | ∅->action | Saisit l'unité devant jusqu'à 3 m et la déplace de 2 m sur le côté. |
| D | Onde mentale | ∅->action | Étourdi 1 sur la première unité sur 4 m devant. |
| B | Domination | ∅->action | Contrôle une unité 1 round. |
| B | Poltergeist | ∅->action | Jette un objet au hasard sur les ennemis. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Boussole affolée | | |
| D | Bandeau d'esprit | - | Les ennemis ciblés par tes sorts perdent 1 précision. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Infusion de calme | | |
| D | Herbe à chat | - | Tes attaques ne manquent pas ce round. 2 utilisations. |

Écartées : Lecture de pensées (la chaîne adverse se voit déjà), Illusion (`Clone`).

## 25. Chasseur de points faibles
Marques longues, côtés faibles.
- Avantage : dégâts énormes sur la marque ou le côté faible.
- Contrainte : peu utile contre les foules ; chaque carte demande une cible précise.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Marque | | |
| E | Fragilité | | |
| E | Vulnérabilité | | |
| D | Point faible | ∅->action | Le prochain coup sur la cible, venu de son côté faible, fait +3 dégâts. |
| D | Marque du chasseur | ∅->action | Pose une marque longue (4 rounds) sur une unité tirée au hasard, dans une famille d'effets (dégâts, fragilité, saignement). |
| D | Coup de grâce | ∅->action | Dégâts bonus sous 2 cœurs. |
| B | Cible prioritaire | ∅->action | À la mort d'une unité marquée, la marque passe à une autre. |
| B | Chasse aux faibles | ∅->action | Se tourne vers l'unité marquée la plus proche. |
| B | Augment prismatique | ∅->action | Une marque devient permanente. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Flair de charognard | | |
| D | Loupe de chasseur | - | Chaque coup sur une unité marquée donne 1 or. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Fiole de fragilité | | |
| D | Craie de marque | - | Marque l'unité la plus proche à 5 m. 3 utilisations. |

Écartées : Éclat de verre (dégâts bonus après perte d'un cœur : `Coup d'assassin` fait déjà un bonus sur Fébrile).

## 26. Géant
Taille : grand.
- Avantage : portée, dégâts, effets selon la taille.
- Contrainte : plus facile à toucher.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Éléphant | | |
| E | Poids lourd | | |
| D | Gigantisme | ∅->action | Statut Grand 3 rounds : portée +10 %, dégâts +1. |
| D | Piétinement | ∅->action | Frappe tout autour, plus forte selon la taille. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Bottes de sept lieues | | |
| D | Bague de géant | - | Début du combat : Grand 1. Les statuts Grand durent 1 round de plus. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Élixir de hâte | | |
| D | Champignon géant | - | Grand 1 round. 2 utilisations. |

Écartées : Ombre immense (doublon), Écrasement de petits (peu utile), Enjambée (`Saut`, `Blink`), Croissance continue (revient à rejouer Gigantisme).

## 27. Lilliputien
Taille : petit.
- Avantage : esquive, coups perçants, se glisse.
- Contrainte : dégâts faibles.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Reflet | | |
| E | Écart | | |
| D | Rapetissement | ∅->action | Statut Petit 3 rounds : esquive, dégâts -1. |
| D | Piqûre | ∅->action | Attaque Perçant (ignore les gardes). |
| D | Cache dans la botte | ∅->action | Se glisse sous une unité : Caché. |
| B | Rétrécissement | ∅->action | Rend un ennemi Petit. |
| B | Grimpe | ∅->action | Prend Grimpe 2, plus 1 par point de taille que l'unité la plus proche à moins de 1 m a de plus que toi : tu suis ses déplacements et virages, en gardant ta place à côté d'elle, pendant autant de rounds. Tout autre déplacement de ta part retire Grimpe. Statut, sur le modèle de `Lance perforante`. |
| B | Essaim de petits | ∅->action | Invoque trois lilliputiens. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Semelles collantes | | |
| D | Dé à coudre | - | Petit te donne +1 esquive de plus. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Fiole de verre | | |
| D | Champignon minuscule | - | Petit 1 round. 2 utilisations. |

## 28. Invocateur d'objets
Objets divers invoqués.
- Avantage : objets variés qui font des effets utiles.
- Contrainte : objets fragiles (1 cœur).

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Tonneau | | |
| E | Leurre | | |
| D | Tonneau piégé | ∅->action | Explose quand on le frappe. Un coup sans dégâts ne le déclenche pas (explose au dégât). |
| D | Miroir de poche | ∅->action | Renvoie le premier tir reçu. |
| B | Cloche d'alerte | ∅->action | Révèle les Cachés et étourdit les voisins. |
| B | Coffre | ∅->action | Coffre de 2 cœurs ; détruit, il ajoute à ta main une carte parmi 3 tirées au hasard. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Couronne de roi | | |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Leurre gonflable | | |
| D | Caisse à outils | - | Pose un objet au hasard devant toi. 3 utilisations. |

Écartées : Ressort d'objet (`Ressort`), Épouvantail (`Pièce` et `Leurre` attirent déjà les visées), Cabas (doublon de `Couronne de roi`).

## 29. Démolisseur
Bombes, d'une autre façon que l'Artificière (voir « Bombes »).
- Avantage : bombes qui se déplacent, se chaînent, se mélangent à des potions.
- Contrainte : bombes lourdes, lanceur toujours touché.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Bombe en croix | | |
| E | Charge différée | | |
| D | Bombe à potion | potion->action | Entrée : une potion. Déclencheur : mèche. Lancée devant, elle verse à l'explosion la potion qui la suit sur chaque unité à 1,5 m, toi compris. |
| D | Bombe gravitationnelle | ∅->action | Entrée ∅. Attire les unités à 2 m vers elle, puis explose. |
| D | Bombe en chaîne | ∅->action | Les unités qui ont Kamikaze dans le reste de leur chaîne jouent directement leurs 2 prochaines actions. |
| B | Bombe repoussante | ∅->action | Entrée ∅. Pousse violemment toutes les unités autour. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Réacteur instable | | |
| D | Casque de chantier | - | Les explosions que tu poses ne te blessent pas. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Noyau explosif | | |
| D | Télécommande | - | Fait exploser tes bombes à 5 m. 2 utilisations. Renommé : `Détonateur` existe déjà (objet). |

Écartées : Bombe de proximité (`Mine` à rayon élargi), Bombe de soin (devient Bombe à potion), Bombe à grappin (remplacée par Bombe gravitationnelle), Bombe à écho (voir « À trancher »).
