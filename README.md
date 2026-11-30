# StyloGraphique
un site de traitement de texte 

Un traitement de texte **façon OpenOffice**, directement dans le navigateur : aucune installation, aucun serveur, aucun compte. Tout se passe en local.

## Lancer le site

- Ouvrez simplement `index.html` dans votre navigateur, **ou**
- servez le dossier en local : `python3 -m http.server 8000` puis ouvrez http://localhost:8000, **ou**
- activez **GitHub Pages** sur ce dépôt (Settings → Pages → branche `main`, dossier `/`) pour y accéder en ligne.

## Fonctionnalités

- Interface style OpenOffice : barre de titre, menus (Fichier, Édition, Affichage, Insertion, Format, Outils, Aide), deux barres d'outils, règle graduée, page A4, barre d'état.
- Mise en forme : styles de paragraphe (titres, citation, code), polices, tailles, **gras / italique / souligné / barré**, exposant, indice, couleur de texte, surlignage.
- Alignements, listes à puces / numérotées, retraits, interligne.
- Édition : couper / copier / coller, annuler / rétablir, rechercher, remplacer, tout sélectionner.
- Insertion : date et heure, ligne horizontale, tableau, caractères spéciaux.
- Fichier : nouveau, ouvrir (`.txt`, `.md`, `.html`), enregistrer (stockage local du navigateur + enregistrement automatique), enregistrer sous / télécharger en HTML ou `.txt`, imprimer / exporter en PDF (Ctrl+P).
- Barre d'état : nombre de mots et de caractères, état d'enregistrement, zoom de 50 % à 200 %.
- Raccourcis : Ctrl+N, Ctrl+O, Ctrl+S, Ctrl+Maj+S, Ctrl+F, Ctrl+H, Ctrl+B/I/U, Ctrl+Z/Y, Ctrl+P.

## Structure

```
index.html      page principale
css/style.css   thème façon OpenOffice
js/app.js       logique de l'éditeur
```

## Confidentialité

Le document est enregistré uniquement dans le `localStorage` de votre navigateur (enregistrement automatique toutes les 2 s). Rien n'est envoyé sur Internet.
