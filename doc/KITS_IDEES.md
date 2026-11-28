# Idées de kits : 30 kits, 180 cartes nouvelles

Idées brutes, ni équilibrées ni dédoublonnées. Chaque kit a trois tableaux : cartes, objets, usables.

Colonne `x` :
- `D` : nouveau, dans le deck de base (3 cartes par kit, plus 1 objet et 1 usable).
- `B` : nouveau, dans le booster du kit, hors deck de base (3 cartes par kit).
- `E` : existe déjà et est dans le kit, seul le nom est donné.

Colonne `Input->Output` : ce que la carte prend et ce qu'elle donne. `∅` = ne prend rien. Types : action, préparation, élément, potion, module, bête, carte. Pour un objet ou un usable : `-`.

Tous les decks commencent par les cartes communes (E) : Dash arrière, Viser, Viser, Attendre, et finissent par Esquive. Elles ne sont pas répétées ci-dessous.

Mécanismes nouveaux, réutilisés par plusieurs kits :
- Écho : la prochaine action jouée deux fois, un niveau par action. Écu : garde annulant une attaque subie.
- Taille : statuts Grand (portée et dégâts en plus, plus facile à toucher) et Petit (esquive, dégâts en moins).
- Portail : paire de corps invoqués liés ; unités et projectiles entrant par l'un sortent par l'autre.
- Point faible : marque consommée au prochain coup subi, dégâts en plus.

## Carte de départ du lot
| x | Nom | Input->Output | Description |
|---|---|---|---|
| D | Écu | ∅->action | Prend Écu 1 (annule une attaque subie) et Écho 1 (la prochaine action est jouée deux fois). |

---

# Kits inspirés de Dofus

## 1. Iop
Gros coups, force qui monte.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Estoc | | |
| E | Grande estoc | | |
| D | Colère d'Iop | ∅->action | Grosse frappe devant, +1 force pour la suite du combat. | // Frappe démoniaque fait la même chose globalement
| D | Épée céleste | ∅->action | Frappe en zone devant, plus forte si une seule unité est touchée. | // Ca c'est cool. Mais faut une grosse zone ducoups.
| D | Bond | ∅->action | Saute sur la cible et frappe à l'arrivée. | // Dash dégat fait globalement pareil
| B | Concentration d'Iop | action->action | La prochaine attaque fait +3 dégâts, mais perd 1 cœur. | // ressemble à plein d'autres carte existantes
| B | Tempête de puissance | ∅->action | Frappe tout autour, +1 dégât par cœur perdu. | // pas compris.
| B | Couper | ∅->action | Frappe qui ignore les gardes. | // Ok pourquoi pas mais faut que l'engine le permettes

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Pierre à aiguiser | | | 
| D | Casque d'Iop | - | Début du combat : +1 force. Les cœurs perdus donnent +1 dégât au prochain coup. | // Pk pas

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Élixir de force | | |
| D | Parchemin de force | - | +2 force ce round. 2 utilisations par combat. | // ok pas mal

Globalement manque d'une contrainte.
Une kit c'est des avantagesn et un type de contrainte à respecter.

## 2. Cra
Tirs lointains, flèches spéciales.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Tir | | |
| E | Arbalète | | |
| D | Flèche d'immobilisation | ∅->action | Tire : la cible touchée est racines 1 étape. | // Ok cool mais renommer en alternative plus générale
| D | Flèche de recul | ∅->action | Tire : la cible touchée est repoussée de 1 m. | // Ok cool mais  mais renommer en alternative plus générale
| D | Tir critique | ∅->action | Tire : dégâts doublés si la cible est à plus de 4 m. | // Cool
| B | Flèche enflammée | ∅->action | Tire : la cible touchée brûle 2 rounds. | // existe deja :  un Petit Sort+Feu 
| B | Flèche punitive | ∅->action | Tire : +1 dégât par mètre parcouru par la cible ce round. | // Ok
| B | Œil de lynx | ∅->action | +1 m de portée pendant 3 rounds. | // Ok 

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Longue-vue | | |
| D | Carquois enchanté | - | Chaque Tir qui touche à plus de 4 m donne 1 précision pour le round. | // Trop fort

| x | Nom | Input->Output | Description |
|---|---|---|---|
| D | Flèche d'argent | - | Donne un Tir à ta main, dégâts doublés. 3 utilisations. | 

Globalement manque d'une contrainte.
Une kit c'est des avantagesn et un type de contrainte à respecter.

## 3. Eniripsa
Soins, mots magiques.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Bandage | | |
| E | Prière | | |
| D | Mot de soin | ∅->action | Soigne 2 cœurs l'unité devant. | // REssemble à potion lancer + potion de heal
| D | Mot d'éclat | ∅->action | Soigne la cible et blesse les unités à 1 m d'elle. | // Ok pourquoi pas, scale sur le soin (les soins ET les dégats)
| D | Mot stimulant | ∅->action | Prochaine action de l'allié devant : +2 dégâts. | // ok pas mals à reformuler mieux
| B | Mot de sacrifice | ∅->action | Donne 3 cœurs à un allié, en perd autant. | // ok
| B | Mot de prévention | ∅->action | Pose une garde sur l'allié devant. | // ok
| B | Mot interdit | ∅->action | Étourdit la cible, te soigne de 1 cœur. | // bof

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Trousse de soin | | |
| D | Baguette d'Eniripsa | - | Chaque soin sur un allié donne 1 cœur de plus. | // Définie bien : a chaque soin on resoigne ou on donne +1 a la stat de soin ?

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Potion de soin | | |
| D | Poudre de vie | - | Soigne 1 cœur chaque allié à 3 m. 2 utilisations. |

## 4. Sacrieur
Douleur convertie en dégâts.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Coup du sacrifice | | |
| E | Soif de sang | | |
| D | Châtiment | ∅->action | Frappe : +1 dégât par cœur perdu ce combat. | // Trop fort faut équilibrer
| D | Douleur partagée | ∅->action | Les dégâts que tu subis ce round sont aussi infligés à l'unité la plus proche. | // ok
| D | Transposition de douleur | ∅->action | Perds 2 cœurs, inflige 2 dégâts à chaque unité à 2 m. | // ok
| B | Punition | ∅->action | Dégâts égaux aux attaques subies ce round. | // Ok
| B | Frénésie sanglante | ∅->action | Perd 1 cœur par round, +1 force à chaque fois. | // ok
| B | Folie sacrificielle | ∅->action | Échange place et cœurs avec un allié. | // Echanger coeur = bonne idée, donc ok avec ça c'est stylée.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Pacte de sang | | |
| D | Bracelet d'épines | - | Chaque dégât subi blesse de 1 l'attaquant au corps à corps. | // Sympa

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Fiole de sang | | |
| D | Élixir de douleur | - | Perds 1 cœur, gagne 2 rounds de force. |

## 5. Sadida
Poupées et ronces.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Plante | | |
| E | Ronces | | |
| D | Poupée gonflable | ∅->action | Invoque une poupée qui prend les coups, soigne en mourant. | // Bonne idée, ok
| D | Ronce multiple | ∅->action | Trois ronces devant, blessent qui les traverse. | // ok cool, ressemble à une carte existant déjà par cotnre
| D | Arbre de vie | ∅->action | Invoque un arbre qui soigne les voisins chaque round. | // Ressemble à la carte totem
| B | Poupée sanguine | ∅->action | Poupée qui frappe quand on la blesse. | // Cool, on peut en faire une action->action et créer une fusion nommé
| B | Cadeau de la nature | ∅->action | Tire une carte de la pioche. | // PAs compris, ça pioche juste?
| B | Sacrifice poupesque | ∅->action | Échange de place avec une poupée. | // Ok pourquoi pas, mais y a peu de poupée, peut être faut il un truc plus général non?

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Poupée de chiffon | | |
| D | Graine éternelle | - | Chaque invocation qui disparaît laisse une ronce. | // sympa

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Sac de plantes | | |
| D | Arrosoir | - | Soigne de 2 cœurs une de tes invocations. 3 utilisations. | // ok pas mal.

## 6. Osamodas
Bêtes dressées à la façon Dofus.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Loup | | |
| E | Invocation | | |
| D | Crapaud explosif | ∅->action | Invoque un crapaud qui explose au premier contact. | // Ok 
| D | Cri du Tofu | ∅->action | Tous tes alliés bêtes avancent d'un pas. | // ok mais plus général, on peut se baser sur la chaine des invocation la famille de leur cartes
| D | Griffe commune | ∅->action | Ta bête invoquée frappe en même temps que toi. | //même remarque 
| B | Bouftou charge | ∅->action | Bête lourde qui repousse en frappant. | // ok
| B | Dragonnet | ∅->action | Bête qui crache sur la ligne devant. | // ok
| B | Laisse spirituelle | ∅->action | Contrôle une bête adverse 2 rounds. | // ok rigolo ça

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Collier de crocs | | |
| D | Sifflet d'Osamodas | - | Chaque bête invoquée gagne 1 cœur bouclier. | // existe deja non?

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Chapeau magique | | |
| D | Œuf de dragon | - | Invoque un dragonnet devant toi. Une fois par combat. | // Ok

## 7. Enutrof
Pièces, trésors.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Pièce | | |
| E | Pioche | | |
| D | Pelle | ∅->action | Frappe et ramasse la pièce sous la cible. | // A voir là je vois pas l'intérêt
| D | Maladresse | ∅->action | Jette des pièces en cercle autour de toi. | // ok 
| D | Cupidité | ∅->action | +1 dégât à la prochaine attaque par pièce sur le terrain. | // ok
| B | Chance d'Enutrof | ∅->action | Retire la pire carte de ta main. | // ok
| B | Pluie de pièces | ∅->action | 5 pièces tombent aux alentours. | // ok
| B | Coffre piégé | ∅->action | Coffre qui explose à l'ouverture, laisse des pièces. | // ok

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Gant de pêcheur | | |
| D | Sac d'or | - | Chaque pièce ramassée donne 1 cœur bouclier. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| D | Pelle pliante | - | Pose une pièce devant toi. 6 utilisations. |

## 8. Sram
Pièges et dos.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Piège à ours | | |
| E | Coup d'assassin | | |
| D | Piège sournois | ∅->action | Piège invisible : étourdit celui qui passe. | // Pas mal bonne idée
| D | Invisibilité | ∅->action | Plus ciblable 2 rounds, perd l'effet à la première attaque. | // Pas mal bonne idée
| D | Coup dans le dos | ∅->action | Dégâts doublés dans le dos, triplés si la cible est piégée. | // PAs mal
| B | Piège de masse | ∅->action | Piège en croix, 4 cases. | // ok
| B | Concentration de chakra | action->action | Le prochain piège joué deux fois. | // Ok pas mal
| B | Piège répulsif | ∅->action | Piège qui repousse en zone. | // Ok pas mal

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Yeux dans le dos | | |
| D | Semelles silencieuses | - | Pas de dégât de piège pour toi. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Bocal de silence | | |
| D | Poudre aveuglante | - | Les ennemis à 2 m tournent le dos. 2 utilisations. |

## 9. Xélor
Temps, rejeu, Écho.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Manipulation temporelle | | |
| E | Répétition | | |
| D | Rembobinage | ∅->action | Rejoue la dernière action jouée par ton unité. | // mouai
| D | Sablier de Xélor | ∅->action | Prend Écho 1. | // ok
| D | Raulebaque | ∅->action | Remet l'unité devant à sa position d'il y a deux rounds. | // C'est rigolo mais faut voir comment l'implémenter
| B | Momification | ∅->action | L'unité devant ne joue pas sa prochaine action. | // Existe deja
| B | Contre-temps | ∅->action | Annule la prochaine action ennemie. | // existe deja
| B | Cadran de Xélor | ∅->action | Pose un cadran qui explose tous les 2 rounds. | // Sympa

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Sablier | | |
| D | Aiguille de Xélor | - | Chaque Écho que tu prends dure 1 niveau de plus. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Montre magique | | |
| D | Sablier de poche | - | Prend Écho 1. 2 utilisations par combat. |

## 10. Ecaflip
Hasard, tout ou rien.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | 50 % | | |
| E | Coup incertain | | |
| D | Pile ou face | ∅->action | Une chance sur deux : gros dégâts, sinon tu les subis. | // Ok pk pas
| D | Roulette | ∅->action | Frappe une unité tirée au hasard parmi toutes. | // Ok pk pas
| D | Chance d'Ecaflip | ∅->action | Le prochain tirage au sort te favorise. | // Ok pk pas
| B | Tout ou rien | action->action | Double les dégâts ou les annule, au hasard. | // Ok pk pas
| B | Griffe de joueur | ∅->action | Dégâts de 1 à 6 au hasard. | // Ok pk pas
| B | Bonne étoile | ∅->action | Rejoue une carte tirée au hasard dans la défausse. | // Ok pk pas

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Dé pipé | | |
| D | Trèfle d'Ecaflip | - | Un tirage au sort raté par round est refait. | // Ok pk pas

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Mélangeur | | |
| D | Dé d'or | - | Tire une carte Hasard dans ta main. 3 utilisations. |

Peut être faut il ajouter une mécanique de tirage au sort avec les mots clés associés

## 11. Féca
Armures, glyphes, Écu.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Bouclier en bois | | |
| E | Blindage | | |
| D | Écu | ∅->action | Prend Écu 1 et Écho 1. | // Bah non ça donne que Ecu 1.
| D | Glyphe d'agression | ∅->action | Sol piégé : dégâts aux unités qui y entrent. | // peut etre doublon
| D | Armure Féca | ∅->action | Garde de 2 niveaux, perd 1 niveau par round. | // a voir selon l'effet
| B | Glyphe de blocage | ∅->action | Zone infranchissable 2 rounds. | // bien 
| B | Bastion | ∅->action | Les gardes de tous tes alliés valent +1. | // ok 
| B | Immunité | ∅->action | La prochaine attaque subie est renvoyée. | // Rigolo, ressemble à un coeur cactus faut dire en quoi c'est différent

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Ceinture de force | | |
| D | Bouclier-poupée | - | Début du combat : prend Écu 1. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Fiole de garde | | |
| D | Rune de glyphe | - | Pose un sol piégé devant toi. 3 utilisations. |

## 12. Pandawa
Porter et jeter.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Suplex | | |
| E | Lasso allié | | |
| D | Soulevé | ∅->action | Porte l'unité devant : elle ne peut plus agir. | // Ok
| D | Lancer | ∅->action | Jette l'unité portée en ligne droite, dégâts à l'arrivée. | // Ok
| D | Vulnérabilité aqueuse | ∅->action | Alcool : +1 dégât reçu et infligé 2 rounds. | // Ok
| B | Bambou | ∅->action | Porte aussi les invocations. | // PAs compris
| B | Gueule de bois | ∅->action | Étourdis-toi, gros dégâts autour. | // Rigolo
| B | Souffle d'ivresse | ∅->action | Brouille la direction d'une unité. | // Ca c'est cool

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Ceinture de la mort | | |
| D | Gourde de saké | - | Chaque unité portée soigne 1 cœur. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Élixir de fureur | | |
| D | Bouteille de saké | - | +1 force, -1 précision ce round. |

Plusieurs cartes ont déjà un système d'accroche. Je pense qu'il faudra en faire une mécanique général.
Et les cartes intéragissant avec interagiront avec les accroche plutot que la portée.

Au final ce kit ressemble pas mal au cheval mais sans le focus sur le mouvement.

## 13. Roublard
Bombes en chaîne.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Bombe | | |
| E | Mine | | |
| D | Bombe agglomérée | ∅->action | Bombe qui rejoint les voisines et explose avec. | // Ok mais soit plus claire.
| D | Bombe à retardement | ∅->action | Explose dans 3 rounds, +1 dégât par round. | // Sympa
| D | Poussée explosive | ∅->action | Fait exploser une bombe pour repousser. | // Ok pourquoi pas, mais est ce qu'on devriat pas juste utiliser une poussée de base
| B | Pétard | ∅->action | Petite bombe posée à chaque pas. | // Sympa 
| B | Bombe collante | ∅->action | Colle à l'unité touchée. | // Sympa aussi
| B | Dynamite à mèche | ∅->action | La bombe explose quand on la frappe. | // J4aime bien

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Bombe cardiaque | | |
| D | Bandoulière de bombes | - | Chaque bombe posée gagne 1 cœur bouclier. | // Cool

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Noyau explosif | | |
| D | Mèche lente | - | Retarde l'explosion de la bombe la plus proche de 1 round. 3 utilisations. |

Peut être créer des status infinis:
- explose au contact
- explose au dégat

## 14. Zobal
Masques, rôles.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Coup d'épée | | |
| E | Provocation | | |
| D | Masque de rage | ∅->action | +1 force, -1 esquive 3 rounds. | // Esquive n'existe pas je comprend, sinon ok
| D | Masque de vitesse | ∅->action | +50 % de déplacement, -1 dégât 3 rounds. | // Ok
| D | Masque d'ombre | ∅->action | Plus ciblable hors mêlée 3 rounds. | // Ok, cool
| B | Changement de masque | ∅->action | Remplace ton masque par un autre. | // Ok mais je comprend pas
| B | Vol de masque | ∅->action | Prends le masque d'un ennemi. | // Faut expliquer mieux
| B | Théâtre | ∅->action | Porte deux masques à la fois. | // Ok 

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Masque effrayant | | |
| D | Visage de scène | - | Chaque masque dure 1 round de plus. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| D | Boîte à masques | - | Donne un masque tiré au hasard. 3 utilisations. |

Peut être une mécanic de masque, des status effects qui sont exclusif quand on en met un les autres masques disparaissent.

## 15. Steamer
Tourelles et vapeur.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Tourelle | | |
| E | Vapeur | | |
| D | Tourelle à vapeur | ∅->action | Tire sur la plus proche. | // Ok mais existe deja
| D | Canon d'appoint | ∅->action | Tourelle qui tire en cône. | // Ok 
| D | Nuage de vapeur | ∅->action | Zone qui cache les unités. | // Ok mais ducoups faut une mécanic de "cacher"
| B | Tourelle de soutien | ∅->action | Tourelle qui soigne l'allié le plus proche. | // = totem
| B | Surchauffe | ∅->action | Une tourelle tire deux fois puis explose. | // Ok rigolo, on peut probablement faire plus général
| B | Maintenance | ∅->action | Répare tes tourelles de 2 cœurs. | // Ok 

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Engrenage | | |
| D | Chaudière portative | - | Chaque tourelle gagne 1 cœur de temps. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Tourelle pliable | | |
| D | Manomètre | - | Une tourelle tire tout de suite. 3 utilisations. |

// Ressemble pas mal à un kit deja existant, mais en plus abouti

## 16. Eliotrope
Portails.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Blink | | |
| E | Échange | | |
| D | Portail | ∅->action | Invoque une paire de portails liés. | // OK mais soit plus précis
| D | Coup de portail | ∅->action | Frappe qui traverse un portail. | // Sympa, j'aimer le principe
| D | Fermeture | ∅->action | Retire les portails, blesse ceux qui s'y trouvent. | // ok un peu chelou
| B | Portail d'attaque | ∅->action | Le projectile qui y passe est dupliqué. | // cool
| B | Ouverture sauvage | ∅->action | Portail ennemi, au hasard. | // pas compris
| B | Wakfu | ∅->action | Chaque passage donne 1 pas de plus. | // Ok pk pas mais fait plus général.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Ailes | | |
| D | Dofus turquoise | - | Les portails durent 1 round de plus. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Cerf-volant | | |
| D | Pierre de portail | - | Pose un portail devant toi. 3 utilisations. |

---

# Kits inspirés de Mewgenic

## 17. Combattant
Armes, élan, mêlée.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Coup circulaire | | |
| E | Tacle | | |
| D | Mêlée sauvage | ∅->action | Frappe tout autour. | // Existe deja
| D | Jeu de pattes | ∅->action | Esquive, puis frappe plus fort. | // existe plus ou moins deja
| D | Griffes affûtées | action->action | La prochaine attaque fait saigner. | // existe deja nom ? Sinon ok.
| B | Rage de chat | ∅->action | +1 dégât à chaque round de combat. | // pas clair
| B | Combo de griffes | ∅->action | Trois frappes de suite. | // sympa mais un peu fort
| B | Poussée | ∅->action | Repousse et étourdit. | // ok

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Lame ébréchée | | |
| D | Collier clouté | - | Chaque coup au corps à corps donne 1 élan. | // Pourquoi pas 

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Bottes à réaction | | |
| D | Croquette de force | - | +1 force 2 rounds. 3 utilisations. | // Fait doublon non ? 

## 18. Chasseur de chats
Distance, pièges, traque.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Piège à ours | | |
| E | Tir de repli | | |
| D | Tir au jugé | ∅->action | Tire sans viser, dégâts réduits. | // Ok, mais c'est quoi de mieux que juste tir? 
| D | Fil piège | ∅->action | Câble qui fait trébucher. | // explique mieux
| D | Appât | ∅->action | Leurre qui attire les ennemis. | // existe deja 
| B | Flèche marquante | ∅->action | Marque qui augmente les dégâts suivants. | // existe deja mais au corps a corps,
| B | Filet | ∅->action | Immobilise une unité. | // ok pk pas 
| B | Chasse à courre | ∅->action | Poursuit une cible, +1 dégât par pas. | // Rigolo

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Œil du prédateur | | |
| D | Trophée d'oreille | - | Chaque chasse gagnée donne 1 or. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Flasque de glu | | |
| D | Croquette appât | - | Pose un leurre à 3 m. 4 utilisations. |

## 19. Sorcier de gouttière
Magie variée.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Électricité | | |
| E | Petit sort | | |
| D | Éclair de chat | ∅->action | Petit éclair en chaîne. | // Sympa, ressemble à conjuration d'éclair
| D | Boule de poil | ∅->action | Explose en zone. | // pas compris
| D | Sort de glace | ∅->action | Ralentit la cible. | // petit sort + eau
| B | Tempête de poils | ∅->action | Zone qui gêne la vue. | // ok pk pas
| B | Copie magique | ∅->action | Relance le dernier sort adverse. | // Ok mais utilisation super limitée à priori
| B | Aura magique | action->action | Le prochain sort est joué deux fois. | // Un peu naze c'est juste répéter x2 mais en moins bien

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Grimoire | | |
| D | Boule de laine | - | Chaque sort donne 1 étincelle à l'unité la plus proche. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Bâton de Sorcier | | |
| D | Poudre de lune | - | Un élément au hasard dans ta main. 3 utilisations. | // Ok pas mal

## 20. Gardien
Défense lourde.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Blocage | | |
| E | Rempart | | |
| D | Posture de garde | ∅->action | Garde 2 niveaux, tu ne peux plus avancer. | // Pas mal
| D | Contre-attaque réactive | ∅->action | Renvoie les dégâts subis ce round. | // Ok pas mal
| D | Mur de bouclier | ∅->action | Protège l'unité derrière toi. | // pas assez précis je comprend pas
| B | Provocation lourde | ∅->action | Attire tous les ennemis à 4 m. | // cool mais existe plus ou moins deja
| B | Armure naturelle | ∅->action | +1 cœur bouclier à chaque round. | // pas clair
| B | Charge de bouclier | ∅->action | Frappe et pousse. | // fait doublon 

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Coquille d'escargot | | |
| D | Gamelle de fer | - | La première attaque de chaque round est réduite de 1. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Fiole de garde | | |
| D | Plaid | - | Prend Écu 1. Une fois par combat. |

## 21. Voleur de gouttière
Vols, esquive.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Dague | | |
| E | Pas de l'ombre | | |
| D | Pickpocket | ∅->action | Frappe et vole un objet. | // Peu de monstre on des objets.
| D | Feinte | ∅->action | Esquive et échange de place avec la cible. | // Pluot échange de place avec la cible et se retourne
| D | Coup bas | ∅->action | Dégâts doublés sur une unité qui vient de bouger. | // Ok pas mal.
| B | Fuite | ∅->action | Quitte le combat un round. | // j'aime bien.
| B | Butin | ∅->action | Gagne 1 or par dégât infligé. | // ok pas mal
| B | Sac de voleur | ∅->action | Pioche 2 cartes. | // Sympa

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Éperons | | |
| D | Gants de soie | - | Les objets volés restent un combat de plus. | // pas clair faudra que tu précise cette histoire de vol.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Fiole de verre | | |
| D | Crochet | - | Vole un or à l'ennemi le plus proche. 3 utilisations. |

## 22. Clerc
Soins et protections.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Bandage | | |
| E | Purge | | |
| D | Bénédiction | ∅->action | Soigne et pose une garde sur l'unité devant. | // bof chiant
| D | Aura sacrée | ∅->action | Zone où les alliés guérissent chaque round. | // ressemble beaucoups au totem
| D | Châtiment divin | ∅->action | Dégâts sacrés aux ennemis blessés. | // Dit ce qu'est un "dégat sacré"
| B | Résurrection légère | ∅->action | Un allié mort revient avec 1 cœur. | // Ca c'est cool, mais plutot 2 coeur bleu pour équilibrer. Ou une autre contrainte.
| B | Chaîne de soins | action->action | Le soin saute sur un voisin. | // ok pas mal, mais fait le fonctionner pour les dons de coeur, le son et le don de status positif
| B | Mot de pardon | ∅->action | Retire un mauvais statut. | // Ok un peu nul mais ça marche

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Amulette de vigueur | | |
| D | Collier de clochette | - | Chaque soin donne 1 cœur bouclier. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Résurrection | | |
| D | Eau bénite | - | Soigne 1 cœur chaque allié à 2 m. 3 utilisations. |

## 23. Nécromancien
Morts, squelettes.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Faux | | |
| E | Autopsie | | |
| D | Os animé | ∅->action | Invoque un squelette qui frappe. | // Ok mais soit plus précis sur la specificité des squelettes
| D | Fosse commune | ∅->action | Les morts du combat reviennent en squelettes. | // pas mal j'aime bien
| D | Drain de vie | ∅->action | Frappe et te soigne de la moitié. | // ok pas mal
| B | Armée d'os | ∅->action | Trois squelettes d'un coup. | // Ok pourquoi pas
| B | Faux funèbre | ∅->action | +1 dégât par mort sur le terrain. | // PAs mal
| B | Danse macabre | ∅->action | Les squelettes agissent deux fois. | // ok cool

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

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Hypnose | | |
| E | Possession | | |
| D | Télékinésie | ∅->action | Déplace une unité de 2 m. | // soit plus précis
| D | Onde mentale | ∅->action | Étourdit une unité à 4 m. | // ok mais soit plus précis
| D | Lecture de pensées | ∅->action | Montre la prochaine action ennemie. | // aucun sens on le voit deja
| B | Illusion | ∅->action | Copie de toi qui frappe pour de faux. | // Utile dans des conditions très limitées, contre des monstre par exemple, c'est bizarre
| B | Domination | ∅->action | Contrôle une unité 1 round. | // J'aime bien 
| B | Poltergeist | ∅->action | Jette un objet au hasard sur les ennemis. | // ok pourquoi pas .

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Boussole affolée | | |
| D | Bandeau d'esprit | - | Les ennemis ciblés par tes sorts perdent 1 précision. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Infusion de calme | | |
| D | Herbe à chat | - | Tes attaques ne manquent pas ce round. 2 utilisations. |

---

# Kits inspirés des thèmes transversaux

## 25. Chasseur de points faibles
Marques, dégâts conditionnels.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Marque | | |
| E | Fragilité | | |
| D | Point faible | ∅->action | Prochain coup subi par la cible : +3 dégâts, marque consommée. | // PAr point faible, je veux dire le mécaniseme de lol ou on fait des degats supplemenatire depuis des directions données
| D | Coup de grâce | ∅->action | Dégâts bonus sous 2 cœurs. |
| D | Éclat de verre | ∅->action | Dégâts bonus après perte d'un bouclier. | // Pk pas mais pas très original, on pourrait faire pour tout coeur et ça existe dekja
| B | Cible prioritaire | ∅->action | La marque passe à une autre unité à la mort. | // A voir, un peu bizarre
| B | Chasse aux faibles | ∅->action | Frappe les unités marquées en priorité. |
| B | Augment prismatique | ∅->action | Une marque devient permanente. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Flair de charognard | | |
| D | Loupe de chasseur | - | Chaque coup sur une unité marquée donne 1 or. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Fiole de fragilité | | |
| D | Craie de marque | - | Marque l'unité la plus proche à 5 m. 3 utilisations. |

On a déjà un effet marque, pk pas un truc qui tourn autour.
Ca serait pertinent de pouvoir donner une marque longue à une unité random pour vraiment avoir un coté chasseur.
A voir pour bien définir le système de marque.
Mais généraliser si on peut.
Sachant que tu peux généraliser à des famille d'effet si tu veux limiter par exemple.
A voir, trouve un truc bien.

## 26. Géant
Taille : grand.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Éléphant | | |
| E | Poids lourd | | |
| D | Gigantisme | ∅->action | Grand 3 rounds : portée +1, dégâts +2. | // Ok mais en faire un status, ça me parait un peut trop fort par contre.
| D | Piétinement | ∅->action | Frappe tout autour, plus fort si grand. | // Pas mal ça, des effet conditionnés à la taille
| D | Ombre immense | ∅->action | Protège les alliés derrière toi. | // doublon un peu non ou inutile
| B | Écrasement de petits | ∅->action | Repousse les petits. | // Ok mais c'est peu utile en l'état et globalement un équivalent moins fort de truc existants
| B | Enjambée | ∅->action | Franchit les obstacles. | // Doublon avec blink un peu, ou faut détailler
| B | Croissance continue | ∅->action | +1 niveau de Grand par round. | // Ok mais si c'est une carte on peut l'utiliser en boucle donc ça risuqe d'être bizarre le "par round"

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Bottes de sept lieues | | |
| D | Bague de géant | - | Les statuts Grand durent 1 round de plus. | // Ok pk pas, mais j'ajouterais aussi (Début du comba donne Grand +1)

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Élixir de hâte | | |
| D | Champignon géant | - | Grand 1 round. 2 utilisations. |

## 27. Lilliputien
Taille : petit.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Reflet | | |
| E | Écart | | |
| D | Rapetissement | ∅->action | Petit 3 rounds : esquive, dégâts -1. |
| D | Piqûre | ∅->action | Attaque qui ignore les gardes. |
| D | Cache dans la botte | ∅->action | Se glisse sous une unité, plus ciblable. |
| B | Rétrécissement | ∅->action | Réduit un ennemi. |
| B | Grimpe | ∅->action | Monte sur une unité et suit ses déplacements. |
| B | Essaim de petits | ∅->action | Invoque trois lilliputiens. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Semelles collantes | | |
| D | Dé à coudre | - | Petit te donne +1 esquive de plus. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Fiole de verre | | |
| D | Champignon minuscule | - | Petit 1 round. 2 utilisations. |

// MEme remarque que géant sur certains cas
// Des doublons aussi 

## 28. Invocateur d'objets
Objets divers invoqués.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Tonneau | | |
| E | Leurre | | |
| D | Tonneau piégé | ∅->action | Explose quand on le frappe. | // OK pk pas mais peut etre doublon, doit ne pas exploser sur un coup sans degats
| D | Miroir de poche | ∅->action | Renvoie le premier projectile reçu. |
| D | Ressort d'objet | ∅->action | Fait sauter de 2 m l'unité qui le touche. | // probable doublon
| B | Épouvantail | ∅->action | Leurre qui attire les tirs. |
| B | Cloche d'alerte | ∅->action | Révèle les invisibles et étourdit les voisins. | // probable doublon
| B | Coffre | ∅->action | Contient une carte au hasard. | // FAut que ça soit équilibré donc pas trop nul

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Couronne de roi | | |
| D | Cabas | - | Chaque objet invoqué gagne 1 cœur bouclier. | // doublon

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Leurre gonflable | | |
| D | Caisse à outils | - | Pose un objet au hasard devant toi. 3 utilisations. | // marrant

## 29. Portailiste
Portails, déplacements.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Échange | | |
| E | Trou noir | | |
| D | Porte d'entrée | ∅->action | Portail devant toi. | // On peut mélanger les deux ensemble ;
| D | Porte de sortie | ∅->action | Portail derrière toi. | // On peut mélanger les deux ensemble ;
| D | Passage forcé | ∅->action | Pousse une unité dans un portail. | // Doublon probable
| B | Portail piégé | ∅->action | Dégâts à qui le traverse. | // A voir comment équilbrer
| B | Portail instable | ∅->action | Change de place au hasard chaque round. | // Pk pas 
| B | Portail double | ∅->action | Les projectiles qui y passent sont dupliqués. | // Ok sympa 

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Aimant | | |
| D | Clé de passage | - | Chaque portail traversé donne 1 élan. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Ressort | | |
| D | Craie de portail | - | Pose un portail à 3 m. 3 utilisations. |

## 30. Démolisseur
Bombes, d'une autre façon que l'Artificière.

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Bombe en croix | | |
| E | Charge différée | | |
| D | Bombe de proximité | ∅->action | Explose quand une unité passe à côté. | // OK ,mais ressemble à mine.
| D | Bombe de soin | ∅->action | Soigne en zone. | // On dirait le totem
| D | Bombe à grappin | ∅->action | Attire les unités avant d'exploser. | // Ok mais plutot "bombe gravitationnel"
| B | Bombe en chaîne | ∅->action | Chaque bombe déclenche ses voisines. | // Plutot, "les unité ayant la carte kamikaze dans le reste de leur chaine jouent directement leur 2 probhaine actions"
| B | Bombe repoussante | ∅->action | Pousse violemment. | // Ok
| B | Bombe à écho | ∅->action | Explose deux fois. | // Ok

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Réacteur instable | | |
| D | Casque de chantier | - | Les explosions que tu poses ne te blessent pas. |

| x | Nom | Input->Output | Description |
|---|---|---|---|
| E | Noyau explosif | | |
| D | Détonateur | - | Fait exploser tes bombes à 5 m. 2 utilisations. | // Meme remarque


// Resembl beaucoup à un jit existant