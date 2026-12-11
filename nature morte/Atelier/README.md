# Les Magnolias

Ouvrir « Les Magnolias.blend » avec Blender 5.3. Les textures sont intégrées. La scène est fixe et la caméra est réglée pour un rendu Cycles UHD en 16 bits. La vue solide donne accès aux volumes. Utiliser le mode Rendu pour voir les matériaux et les motifs.

## Modifier la composition

- Dans « 01 • Porcelaine », le profil du vase se modifie en mode Édition. Le modificateur Tournage génère la surface de révolution. Les filets d’or sont des objets distincts.
- Dans « 02 • Magnolias », sélectionner une corolle et ouvrir le modificateur Floraison pour régler son ouverture et sa hauteur. Les étamines, feuilles et branches sont indépendantes.
- Dans « 04 • Coupe en laiton », sélectionner les perles et ouvrir le modificateur Frise perlée pour en changer le rayon ou le nombre.
- Les matériaux du bois, du mur et de la peau des fruits se règlent dans l’éditeur de shaders. Les teintes des pétales et des feuilles sont stockées sur les sommets.

## Régénérer

Les dessins du vase et de la pulpe ont été calculés par le code de la scène Web, puis intégrés au fichier comme images. Pour les recalculer à partir de main.js, exécuter `node Atelier/motifs.cjs` depuis la racine avec les dépendances npm et Chrome. Cela recrée également ramures.json.

Sur ce Mac, `sh Atelier/run.sh essai` génère un aperçu. La commande `sh Atelier/run.sh final` reconstruit le fichier Blender et le rendu 4K. Elle remplace les fichiers du même nom. Conserver les retouches manuelles dans une copie. Le script s’exécute dans un processus Blender distinct et démarre sur une scène vide.
