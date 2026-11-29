# Visuels d'arène (`raw_assets/mecard/arena/`)

Une arène qui n'est pas le carré 9x9 porte une forme (un gabarit) et peut porter un `Visual` dont la clé est
**relative à ce dossier** : `cour`, pas `arena/cour`. Le sim ne connaît ni le dossier ni les fichiers : l'UI
résout la clé en `mecard/arena/<clé>.png`. Sans visuel, ou sans image, l'UI dessine le sol et les murs depuis le
gabarit : rien n'est jamais invisible. Les 9x9 existants gardent leur rendu.

## Le gabarit

Un `FightType` pose `arena: { rows, look? }`. `rows` est une grille de caractères, 1 caractère = 1 mètre :

```
##########
##########
##MMMMMM##
##MMMMMM##
##MM##MM##
##MM##MM##
##MMMMMM##
##MMMMMM##
##########
##########
```

- `M` : intérieur, où une unité peut se tenir. `#` : mur, ou extérieur.
- L'arène est la boîte qui contient les `M` (ici 6 sur 6) ; la marge de `#` autour n'est que dessinée.
- Les `#` dans la boîte (ici le carré central) deviennent des murs : des rectangles fusionnés, des corps du
  décor qui arrêtent pas, tirs et vue, que rien ne vise, ne touche ni ne déplace (`sim/arena/walls.ts`).
- Les `M` doivent former une seule pièce, et une arête ne passe pas 32 m (la recherche de chemin ne couvre pas plus).
- La forme est sauvée dans la sauvegarde du combat (`arena.rows`) : le masque s'en déduit.

## L'image

Elle se lit comme le gabarit : l'intérieur au milieu, l'anneau extérieur autour, et le trou central porte les
coins rentrants, l'anneau extérieur les coins sortants.

Version actuelle, très simple : l'image est étirée sur la boîte de l'arène plus la marge du gabarit, sans
contrainte d'échelle entière. Le masque reste la référence des murs et des hitbox : l'image se cale dessus,
jamais l'inverse. La `coloration` du `Visual` recolore l'image comme pour un coup (voir `fx/FX.md`).

Chaque image est rendue depuis un `<nom>.pic.json` (skill `pixel-art`, `npm run art:changed`). À vérifier à l'oeil
dans le jeu : les tests ne voient pas l'image.
