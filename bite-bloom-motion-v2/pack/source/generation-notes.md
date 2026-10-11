# Reconstruction des parties masquées

Trois planches générées avec l’outil de génération d’images intégré, à partir du PNG `plant-awake` du kit Bite Bloom : structure, visage, puis correction des deux rangées de dents et du fond de bouche. Les planches conservent la palette et les textures de la référence ; les surfaces masquées sont reconstruites. Le personnage assemblé est une reconstruction de la DA, pas une copie pixel pour pixel de la source.

Les exports individuels isolent les composantes alpha connectées et les recadrent avec une marge transparente. Les pixels des pièces conservées ne sont pas repeints ; les composantes voisines provenant des autres pièces sont rendues transparentes. Les parties cachées ont été dessinées par génération d’images, afin que les articulations ne révèlent pas de trous. Les trois planches et les instructions de génération sont conservées ici.
