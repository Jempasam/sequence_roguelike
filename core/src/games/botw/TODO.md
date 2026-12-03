# botw : reste à faire

## Rendu réaliste (plan v3)
- [ ] Ombres portées du soleil : shadow map 2048 (`DepthTexture` / `WEBGL_depth_texture`) sur ~150 m autour du joueur, PCF, fondu au-delà.
- [x] LOD des objets, étapes 1-3 du plan : meshes à 3 détails, billboards (3 modes), imposteurs cuits sur CPU avec mipmaps à couverture gardée.
- [x] LOD, étapes 4-5b : objets lointains placés sans chunk (`FarObjectRenderer`, 20 anneaux, ~1,3 km, 3,6 ms par chunk, un par frame), composites (couvre-sols de forêt 64/32/16 m dès l'anneau 7), comptes estimés sur les anneaux d'horizon (`forestCover`).
- [x] LOD, étape 6 : fondu tramé entre niveaux des objets (`Crossfade`, 0,3 s, part dans l'alpha de la teinte), chunks proches et lointains.
- [x] LOD : couleur du fondu (teinte prémultipliée par le moteur), relais lointain ↔ proche sans trou (le lointain dessine tant que le proche n'a pas fini son fondu, l'anneau `loadRadius` est préparé).
- [x] LOD : forêts regroupées par niveaux (`densityPyramid`, `levelAt`) : anneaux 7-8 toits pleins puis clairsemés de 32 m, 9-12 niveau 32 m, 13-20 niveau 64 m ; seuil `minDensity` 0,1 (un arbre seul reste billboard jusqu'au dernier anneau).
- [x] LOD : horizon par densité moyenne (4 coins + milieu de chaque cellule) ; cellule trop claire → au plus 4 billboards de touffes agrandis (×3 au plus) ; toit clairsemé lointain dessiné plein et assombri quand les cimes font moins de quelques pixels.
- [ ] LOD, à vérifier en jeu : fondu et couleur, coutures de couvre-sols entre chunks et au bord de la zone placée (~1,3 km), seuil 0,1 des forêts claires, taille des touffes d'horizon, coût des 20 anneaux en vol rapide.
- [ ] LOD : `npm test` complet pas relancé depuis les 20 anneaux et le seuil 0,1 (tests botw ciblés verts).
- [ ] Démarrage : la cuisson des imposteurs et leurs mipmaps ajoutent ~1,7 s (tri par tuile de `cutoutMipmaps` à accélérer).
- [ ] Eau transparente : passe triée après les opaques, vaguelettes animées (aujourd'hui opaque, reflet du ciel et reflets de soleil).
- [ ] Personnage : remplacer la capsule bleue par un vrai modèle (corps, tête, vêtements texturés, animation de marche).
- [ ] Maisons et châteaux : version simplifiée pour la distance (LOD), silhouette dans la passe lointaine.
- [ ] Caméra : ne plus traverser les feuillages ni les bâtiments (anti-collision limitée au terrain).
- [ ] Panneau F3 : afficher draw calls, textures générées, temps de génération, temps de cuisson des imposteurs, chunks lointains.
- [ ] Réglages visuels : exposition, saturation des verts, fleurs trop cubiques, brins d'herbe pâles en contre-jour.

## Gameplay et monde
- [ ] Escalade des bâtiments (aujourd'hui seulement sur le terrain).
- [ ] Coffres dans les villages et en haut des tours.
- [x] Nage : flotte en eau profonde (`Ground.waterLevel`), sprint qui coûte l'endurance, sortie par plage ou escalade de berge.
- [ ] Nage : pose et animation du personnage dans l'eau, noyade quand l'endurance est vide.

## Vérifications jamais faites
- [ ] Jeu dans un vrai navigateur (`npx vite --port 5199` dans `web`, puis `http://localhost:5199/?botw`) : console, fps.
- [ ] Verrou de la souris (web et desktop SDL), qui demande un vrai clic.
- [ ] Performance réelle en marchant : génération des chunks (~36 ms chacun), horizon, détails.

## Hors botw
- [ ] Erreurs `tsc` dans mecard en cours (`arena` au lieu de `arenas` dans `castleFights.ts` et les autres fichiers `*Fights.ts`).
- [ ] Ligne trop longue antérieure dans `engine/gpu/MeshBuilder.ts:187` et `engine/gpu/Painter.ts:132`.
