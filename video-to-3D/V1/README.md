# Mouvement — V1

Ouvrir index.html dans un navigateur WebGL 2. Le fichier contient le clip, les 121 poses et Three.js. Le son original est coupé au démarrage.

- Plan 3D reprend le cadrage d’origine.
- Vue libre permet d’orbiter, zoomer et déplacer la cible au clic droit.
- Volumes affiche les surfaces sans la texture vidéo.
- Comparer présente la source et le rendu synchronisés.
- Espace lance ou suspend la lecture. Les flèches changent d’image. R rétablit le cadrage.

Le maillage est reconstruit par sections et par repères du visage, des bras, des mains et du corps. La couleur visible de face est projetée depuis le clip sur la géométrie animée. Les profondeurs, les parties masquées et la pièce sont approximatives. Il ne s’agit pas d’un scan à 360 degrés.

## Sources

Pour reconstruire la page avec les données incluses, utiliser npm ci puis npm run build. Pour refaire le suivi, exécuter capture.py, refine.py et solve.py dans cet ordre depuis ce dossier sous Python 3.11 avec mediapipe 0.10.21, scipy et opencv-contrib-python 4.11.0.86. Les fichiers intermédiaires sont /tmp/track.json et /tmp/fine.json. Relancer ensuite npm run build.
