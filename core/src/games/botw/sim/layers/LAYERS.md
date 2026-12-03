# Simulation par objets à niveaux

Standard de simulation du monde ouvert : forêts (coupe, incendie, dispersion, récolte, saisons), soldats et armées,
villages, pays, et plus tard titans, inondations, météo locale, contaminations, marchands.

Buts :
- les données existent à chaque étage : on ne refait pas la version précise par génération procédurale en
  descendant (haut → bas), on recalcule la version générale à partir de la plus précise en montant (bas → haut) ;
- la résolution de la simulation suit celle du chargement, donc celle du rendu : un chunk lointain est léger, un
  incendie géant aussi ;
- le système ne connaît que des cellules, des objets et leurs liens. Tout le reste (position, forme, règles) est
  la donnée et le code de chaque objet.

## 1. Niveaux
Les niveaux forment un **16-tree** : chaque niveau groupe 4×4 cellules du précédent.

| Niveau | Cellule | Taille | Sorte | Exemples d'objets |
|---|---|---|---|---|
| L0 | objets individuels (cellules du chunk) | 64 m | standard | arbre, soldat |
| L1 | un chunk | 64 m (`CHUNK_SIZE`) | standard | forêt, groupe de soldats |
| L2 | 4×4 chunks | 256 m | standard | massif boisé, compagnie |
| L3 … LMAX−1 | 4×4 cellules du niveau d'en dessous | 64·4^(X−1) m | paramétré | région, armée locale |
| LMAX (`WORLD_LEVEL`) | le monde, une seule cellule | infinie | standard | pays, saisons, commandements |

- Le monde est **infini** et centré sur 0 : une cellule est `floor(x / taille)`, négatifs compris, sans bord.
  Seul le **nombre de niveaux** est fini (constante) ; un monde voulu plus grand ajoute des niveaux paramétrés.
- Le niveau monde se désigne par `WORLD_LEVEL` (le dernier de la liste), jamais par son numéro.
- L1 se cale sur le `ChunkStreamer` : un chunk chargé est une cellule L1 chargée.
- Aucun lien avec la grille de 512 m des bâtiments, détail interne du générateur. Un bâtiment est un objet
  comme un autre : plusieurs par cellule possible, avec ses représentants aux niveaux plus bas (1→1→1 au besoin).

## 2. Objets, cellules, liens
- Chaque cellule d'un niveau contient une **liste d'objets à ticker**, comme dans n'importe quel jeu.
- Un objet est lié à **un ou plusieurs objets du niveau inférieur** : ses enfants. Une forêt est liée à ses arbres,
  un groupe à ses soldats.
- Un objet a **un seul parent** : celui qui le possède et qui le somme (montée, §4). Les autres liens sont des
  **références**, sans possession : un pays référence ses forêts pour la récolte, une armée ses groupes.
- Un concept « plusieurs » peut être représenté à un niveau par un seul objet qui gère lui-même sa liste (une forêt
  n'a pas besoin d'un objet par arbre tant que ses arbres ne sont pas chargés).
- Un objet peut **changer de cellule** : c'est lui qui le demande, par un transfert explicite
  (`transfer(objet, cellule)`). Le système ne déduit jamais la cellule d'une position.

### Position
- La position est une **donnée propre à l'objet**, que le système ne lit jamais.
- Un objet peut être posé hors de sa cellule. Exemple : une forêt stocke un centre et un rayon, et ses arbres sont
  répartis dans ce disque à la génération ; le disque déborde sur les chunks voisins.
- Un objet est simulé **au niveau de sa cellule**, quelle que soit sa position. Les arbres d'une forêt de A posés
  sur le terrain de B suivent le niveau de A, pas celui de B.
- Conséquence au bord de la zone fine : si B est chargé finement et A seulement grossièrement, les arbres de A posés
  sur B ne sont pas incarnés en L0, et la forêt de A est dessinée au niveau grossier par-dessus le fin de B. C'est
  voulu : du grossier qui déborde sur du fin adoucit la transition. Près du joueur, A et B sont tous deux fins, le
  cas n'existe pas.
- Les **recherches spatiales** (collision, « E pour agir », qui est à portée) sont hors du socle : un index au-dessus
  des objets chargés des cellules voisines, comme `ChunkStreamer.collide` aujourd'hui.

### Non localisé
- Tout ce qui n'est pas vraiment localisé se place dans le **plus petit niveau qui contient toutes les positions qui
  le concernent**.
- Pays, commandements d'armées, saisons : niveau monde, pour être simulés légèrement en permanence.
- La saison est gérée par le tick d'un objet du niveau monde ; les objets plus bas la lisent.

## 3. Définitions par niveau
- **Niveaux standard** (L0, L1, L2, monde) : le système exige de chaque système une **définition propre** à
  chacun (arbre, forêt, massif, saisons).
- **Niveaux paramétrés** (L3 à LMAX−1) : les seuls où le système exige un **moteur paramétré par la surface**
  de la cellule. Leur nombre dépend de la taille voulue du monde.
- Une implémentation peut réutiliser son moteur paramétré dans ses définitions standard : le système ne le voit
  pas, et ne l'impose pas.

## 4. Montée et descente
### Qui simule quoi
- Le **niveau chargé le plus fin** simule le local de ses objets.
- Un objet dont les enfants sont chargés **ne simule pas ce que ses enfants simulent** : il se recalcule à partir
  d'eux (montée), et ne simule lui-même que ce qui dépasse ses enfants (passage entre cellules, diffusion, décisions
  de groupe).
- On ne ticke donc pas tous les niveaux pour la même chose : rien n'est compté deux fois.

### Montée (bas → haut)
- À chaque pas, un objet dont les enfants sont chargés fait `rollUp()` : son état est recalculé depuis ses enfants
  (sommes, moyennes pondérées pour le non additif comme le moral).

### Descente (haut → bas) : instantané puis conversion par différence
1. **Déchargement des enfants** : le parent garde un **instantané** de son état à cet instant (`snapshot()`), et les
   enfants sont stockés **figés**.
2. **Parent seul** : il évolue à son échelle (la forêt passe de 0 % à 40 % brûlée).
3. **Rechargement** : le parent reçoit « instantané → état actuel » et l'applique à ses enfants figés
   (`convertDown(before, after)`). Ensuite la montée redonne le même total.
- Chaque type d'objet écrit **sa** conversion. Des données relatives au parent (« un arbre est vivant si son hash est
  sous la densité ») ne sont qu'une manière possible de l'écrire, commode pour une quantité monotone ; la
  différence couvre tous les cas (coupé puis repoussé, brûlé puis replanté).
- Enfants jamais touchés : ils ne sont pas stockés (§6). Leur instantané est l'**état de base** du parent : au
  retour, on les régénère depuis la source puis on convertit « base → état actuel ».

### Frontière entre niveaux (cellule LN voisine d'une cellule LN+1)
- L'interaction se joue au **niveau le plus grossier des deux**.
- La cellule fine présente sa somme (montée) et **reçoit l'effet comme une conversion**, exactement comme au
  rechargement.
- Exemple : une forêt grossière en feu émet « chaleur sur ta bordure est » ; la forêt fine allume ses arbres de
  bordure est.
- Un groupe incarné (soldats L0) qui **quitte la zone fine** redevient un objet grossier : ses soldats remontent dans
  le groupe et sont déchargés.

### Cohérence entre niveaux
- Un objet peut se comporter différemment chargé (émergent, arbre par arbre) et non chargé (statistique). Aucun
  système ne l'empêche : c'est la **responsabilité de chaque type d'objet**.
- Aides :
  - les définitions d'un système à tous ses niveaux sont écrites au même endroit ;
  - un **test de calibrage** par paire de niveaux voisins (LN, LN+1) : même situation, plusieurs graines, on compare
    les moyennes. Jamais de test dépendant d'une graine précise ;
  - **hystérésis** au chargement, pour ne pas basculer d'un niveau à l'autre à chaque pas du joueur.
- L'écart n'est visible que si le joueur compare les deux ; au retour, la conversion raconte une histoire plausible.

## 5. Chargement, rendu, temps
- **Chargement** par cellule, selon la distance du joueur, avec hystérésis (comme le `ChunkStreamer` : charger à R,
  décharger au-delà de R + marge). Un rayon par niveau.
- **Rendu au niveau chargé** : on ne descend pas chercher les bas niveaux, on dessine les objets du niveau chargé.
  La résolution du rendu suit celle de la sim. On peut dessiner **plus grossier** que la sim (moins de précision),
  jamais plus fin.
- À terme, `FarObjectRenderer` et `forestCover` lisent les objets (forêts, massifs) au lieu de la procédurale. Gros
  chantier, après le socle.
- **Pas de temps** fixe par niveau (accumulateur comme `FixedStepper`), pour rester déterministe.
- **Accélérer** : on ticke plus vite.
- **Dormir / très grande vitesse** : on décharge tous les bas niveaux et on ne ticke que le niveau max ; la vue du
  joueur est cachée pendant ce temps.

## 6. Source de carte et sauvegarde partielle
### Forme standard
- Tout objet a une **forme standard** : un **id stable** + un enregistrement de champs simples (`toRecord()`,
  `fromRecord()`).
- Le générateur procédural, un fichier de carte et la sauvegarde parlent tous cette forme.
- **Ids stables** : dérivés de la cellule et de l'index de génération, jamais de l'ordre d'une liste filtrée (ce
  n'est pas le cas des ids actuels `cx:cy:i` de `spawnObjects`). Un objet créé en jeu prend son id d'un compteur
  de la sauvegarde.

### Source
- `MapSource.objectsOf(cellule)` donne les objets de base d'une cellule. Deux implémentations :
  - le **générateur procédural en direct** (cas actuel) ;
  - un **fichier de carte chargé** (carte stockée au lieu de régénérée).
- Le reste du système ne sait pas laquelle tourne.

### Génération descendante
- Chaque niveau se génère **directement** depuis la graine et la surface, à sa résolution : jamais en
  construisant ses enfants (une cellule de 4 km planterait tous ses arbres).
- Un niveau peut lire la génération de **ses ancêtres** (peu nombreux, gros, mis en cache), jamais celle de ses
  enfants : le grossier décide, le fin détaille (zone boisée → massif → forêt → arbres), et les niveaux voisins
  concordent par construction.
- Il lit leur **base générée**, jamais leur état courant : sinon une cellule se générerait selon la partie, et
  l'empreinte de la sauvegarde ne tiendrait plus. Un changement d'état ne descend que par la conversion (§4).
- Un parent **déclare** ses chiffres (ex. un nombre d'arbres) sans générer ses enfants, et les **répartit** entre
  ses sous-cellules : seule la cellule la plus haute sous le monde estime les siens depuis la surface, chaque
  autre prend la part que lui donne son parent. Les niveaux concordent ainsi par construction, sauf au dernier
  pas : les enfants générés peuvent ne pas tout réaliser (arbres sans place). Ils ne font jamais plus.
- Cet écart remonte par la montée normale, comme une action du joueur. Si la cellule des enfants est
  **intacte** (`PartialSave.untouched` : rien de sauvé pour elle, pas d'instantané du parent en attente), le
  résultat de la montée devient la base du parent (`PartialSave.settle`, empreinte recalculée) : c'est de la
  génération, rien n'est sauvé. Cette base n'est pas retenue : sans ses enfants, le parent repart du chiffre
  déclaré, et la correction se refait au chargement suivant.
- Une cellule jamais chargée n'est jamais vérifiée : plausible de loin, exacte en approchant. Un test garde les
  chiffres déclarés proches de ce que les enfants réalisent, pour que le rendu ne saute pas.

### Sauvegarde partielle (algorithme générique, hors du code des objets)
- On ne sauve **que ce qui a changé** ; sauver tout reviendrait à sauver une copie de la carte.
- Au chargement d'un objet, on retient l'**empreinte** (hash) de sa forme de base.
- Au déchargement ou à la sauvegarde, on sérialise l'objet et on compare :
  - identique à la base : rien n'est stocké ;
  - différent : on stocke ses champs changés ;
  - détruit : une **pierre tombale** (son id) ;
  - créé en jeu : sa forme complète.
- Un objet qui ne change jamais (une tour) n'est jamais sauvé, puisqu'il ne diffère jamais de sa base. Un drapeau
  « statique » lui évite même la comparaison.
- Au chargement d'une cellule : base de la source, puis pierres tombales, champs changés et objets créés de la
  sauvegarde.
- Format : `WorldSave` v2, avec migration du `WorldDelta` v1 (états des coffres et feux de camp).

## 7. Fiche Forêt
- **L0 arbre** : position, échelle, espèce, état (debout, coupé, brûlé, souche...).
- **L1 forêt** :
  - centre, rayon, densité, part brûlée, part coupée, et tout ce que ses simulations demandent ;
  - à la génération, ses arbres sont répartis dans le disque. Ce placement remplace celui des arbres par
    `spawnObjects` ; rochers et autres objets ne changent pas ;
  - appartient à la cellule de son centre, peut déborder.
- **Montée** : densité, parts brûlée et coupée depuis les arbres chargés.
- **Simulation grossière** :
  - incendie par fraction, propagation vers les forêts voisines (frontière : §4) ;
  - coupe ;
  - repousse et **dispersion** : la densité monte, une nouvelle forêt peut naître en bordure ;
  - effet de la **saison**, lue depuis le niveau monde (repousse, risque d'incendie, feuillage pour le rendu).
- **Conversion** : appliquer la différence aux arbres figés, choisis par hash (le feu prend d'abord les arbres de la
  bordure du foyer) ; faire pousser de nouveaux arbres si la densité monte.
- **L2 massif** : résume ses forêts, simule le feu et la dispersion entre elles quand elles ne sont pas chargées.
- **Récolte par pays** : le pays (niveau monde) référence ses forêts, lit leur somme, fixe un quota ; chaque forêt le réalise
  (part coupée qui monte).

## 8. Fiche Soldats
- **L0 soldat** : position, PV, IA ; combat réel à l'échelle humaine.
- **Groupe** (L1 ou L2) : faction, effectif, moral, intention. Ses enfants sont ses soldats.
- **Simulation grossière** :
  - déplacement par transfert entre cellules ;
  - combat entre groupes par le modèle de Lanchester.
- **Conversion** : appliquer les pertes du groupe à ses soldats figés.
- **Sortie de la zone fine** : le groupe redevient grossier (§4).
- **Armée, commandement, pays** : objets plus hauts (niveau monde si non localisés) qui référencent leurs groupes, lisent leur
  somme et publient une intention.

## 8 bis. Fiche Villes (`sim/town/`)
Génération descendante par `TownSource` (`generator.towns`), objets simulés dans `TownObjects.ts`.

| Niveau | Contient | Génère depuis | Simule |
|---|---|---|---|
| Monde | rien | | (saisons plus tard) |
| Paramétrés | `settlement { towns, houses }` | poids habitable de 4×4 sous-cellules (terrain bas, doux, prairie ou collines), réparti au prorata ; L3 distribue des villes **entières** (arrondi haché, tirage pondéré sans remise) | rien de propre : somme de ses enfants |
| L2 (256 m) | au plus une `town` | sa part (0 ou 1) : centre choisi parmi 4 candidats au relief plat, loin des tours et châteaux ; **plan** léger : rempart (8 à 12 coins, 2 à 4 portes), rues des portes à la place, parcelles le long des rues | gens, nourriture, bois ; croît nourrie, décline affamée ; répare ses bâtiments avec son bois |
| L1 (chunk) | `house`, `wall`, rangés par leur **milieu** | les parcelles et segments du plan de sa ville | maison : gens, usure, réparée si habitée ; segment : usure |
| L0 | `door`, `villager` | l'enregistrement L1 de leur maison | habitant : maison → rue → place le jour, chez lui la nuit |

- Une ville tient dans sa cellule L2 (rayon + `BLEND` < 128 m) : `WorldGenerator.height` n'aplanit que le disque de la
  ville de la cellule du point, sans recursion (le plan lit la hauteur naturelle, `natural`).
- Maisons et remparts sont **au moins L1** parce qu'on les voit de loin : le rendu lointain les lit sans jamais générer
  L0. Leurs représentations : L0 maillage avec intérieur, puis sans intérieur, puis imposteur ; rempart en carte posée
  le long du segment (`BILLBOARD_ALL_BUT_AXIS`, inclinaison légère) ; au-delà des anneaux d'arbres, imposteur de ville
  cuit à la volée (`TownRenderer`) : un par chunk jusqu'à 1,5 km, un par ville au-delà.
- Habitants : L0 au chargement d'un chunk (`ChunkStreamer.advance`) ; dans les anneaux lointains, autant de billboards
  que de gens déclarés par les maisons, placés par hachage dans les rues, le jour seulement.
- Conversion : les gens gagnés ou perdus par la ville seule vont aux maisons les moins pleines, ou quittent les plus
  pleines ; une maison qui perd des gens rend absents ses derniers habitants.

## 9. API (pseudo-code)
```
interface LayerObject {
    id: string
    tick(dt)                       // simulation de son niveau
    rollUp()                       // état ← enfants chargés
    snapshot(): State              // au déchargement des enfants
    convertDown(before, after)     // au rechargement des enfants
    toRecord(): Record             // forme standard
    render(level)                  // dessin à son niveau ou plus grossier
}
Level  { size, step }
Cell   { level, x, y, objects: LayerObject[] }
transfer(object, cell)
MapSource { objectsOf(cell): Record[] }
```
Ordre d'un pas : les niveaux fins d'abord, puis la montée, puis le tick des parents.

Implémenté (socle) :
- `Level.ts` : `levels(paramétrés)` (L0, L1, L2, niveaux paramétrés ×4, monde), `LEVELS`, `WORLD_LEVEL`, `cellAt`.
- `LayerObject.ts` : `LayerObject` (`tick`, `rollUp(enfants)`, `snapshot`, `convertDown(avant, après, enfants)`,
  `toRecord`), `ObjectRecord`, `TickContext` (`transfer`, `find`).
- `LayerWorld.ts` : cellules chargées (`load`, `unload`, `spawn`, `destroy`), un `FixedStepper` par niveau,
  montée avant le tick, transferts appliqués après le pas (sortie du monde chargé → `LayerListener.departed`).
  Instantanés gardés **par parent et par sous-cellule de ses enfants** : les enfants sont rangés dans les
  sous-cellules du parent (une forêt et ses arbres : une seule ; un massif L2 et ses forêts : jusqu'à 16
  chunks, chargés séparément). Chaque sous-cellule revenue est convertie depuis sa propre date de gel, dès que
  le parent est chargé.
  Un enfant hors de la cellule de son parent est refusé (au chargement, à l'ajout, au transfert). Un parent qui
  change de cellule emmène ses enfants chargés dans les mêmes sous-cellules de sa nouvelle cellule (ou hors du
  monde chargé avec lui). `restorePending` rend à un parent les instantanés gardés par une sauvegarde.
- `MapSource.ts` : `MapSource.objectsOf(niveau, x, y)` ; `StoredMap` lit une carte stockée par clé de cellule.
- `PartialSave.ts` : `read(source, cellule)` (base + changements), `store(cellule, enregistrements)` (compare
  aux empreintes de la base lue : champs changés, pierres tombales, objets créés ; `static` jamais comparé),
  `newId()`, `keepPending` / `pendingOf`, `toJSON` / `fromJSON`. Le passage à `WorldSave` v2 (avec migration du
  `WorldDelta`) se fait quand le jeu lit ses objets par les couches (étape forêt). `load(..., base)` donne l'état de base pour des enfants jamais chargés ;
  `pendingOf(parent)` donne les instantanés en attente, pour la sauvegarde.

## 10. Scénarios à rejouer
1. **Coupe** : le joueur coupe un arbre, part, revient. Seul l'arbre (et l'état de la forêt) est sauvé ; l'arbre est
   toujours coupé, aucun autre ne disparaît.
2. **Incendie au loin** : la forêt brûle en grossier pendant que le joueur est ailleurs ; au retour, la conversion
   brûle la bonne part des arbres régénérés, en commençant par le côté du foyer.
3. **Feu à la frontière** : le feu passe d'une forêt L2 grossière à une forêt fine voisine par conversion de
   bordure.
4. **Bataille** : deux groupes se battent en grossier (Lanchester), le joueur arrive au milieu ; les soldats sont
   incarnés avec les pertes déjà appliquées, le combat continue en L0.

## Décisions de détail
- **Forêts qui se chevauchent** : rien à faire. Leurs arbres se mêlent dans la zone commune, c'est attendu.
  Chaque forêt garde ses propres arbres et son propre état.
- **Arbre isolé** : c'est une forêt d'un seul arbre, dont le centre est la position de l'arbre. Le rendu
  grossier dessine alors un arbre, pas un couvert.
- **Rayons de chargement et budget L0** : réglés à l'usage. L0 peut tenir beaucoup d'objets, comme un jeu
  sans LOD.
- **Eau hors du niveau de la mer** (inondations, lacs perchés, cascades) : un plan d'eau global reste à
  `SEA_LEVEL`, et chaque eau à un autre niveau est un objet local avec son propre maillage (surface à
  hauteur propre, ou ruban pour un cours d'eau et une cascade). Une inondation est un tel objet, dont la
  hauteur varie. Pas de chantier avant qu'un système en ait besoin.
