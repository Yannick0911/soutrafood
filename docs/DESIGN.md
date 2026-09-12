# SoutraFood - Design System ("Clean UI / Modern App")

**Objectif Visuel :**
L'interface doit reproduire l'esthétique d'une application mobile native de livraison haut de gamme (Clean UI), tout en s'adaptant parfaitement aux écrans d'ordinateur. Le design est épuré, aéré, avec des fonds très clairs pour faire ressortir des cartes blanches aux bords très arrondis. L'identité visuelle conserve l'Orange comme couleur d'accentuation et d'appel à l'action.

**Règles Tailwind CSS Obligatoires :**

1.  **Fonds et Contenants (L'effet "Airy") :**
    * **Fond principal (Body) :** Utiliser exclusivement un gris très clair `bg-slate-50` ou `bg-gray-50`. Le blanc pur est formellement interdit pour le fond global de la page.
    * **Cartes (Paniers, Modales) :** Doivent être d'un blanc pur `bg-white` pour se détacher du fond.
    * **Desktop Layout :** Le contenu principal doit toujours être contenu dans un `max-w-6xl` ou `max-w-7xl` centré `mx-auto` avec des marges internes généreuses `p-6` ou `p-8`. Sur ordinateur, utiliser `grid-cols-3` ou `grid-cols-4` avec un espace important `gap-6` ou `gap-8`.

2.  **Formes et Arrondis (Extrêmes) :**
    * **Cartes de produits :** Coins très arrondis, minimum `rounded-[2rem]` ou `rounded-3xl`.
    * **Boutons principaux et Badges :** Toujours en forme de pilule parfaite `rounded-full`.
    * **Champs de recherche/Formulaires :** En forme de pilule `rounded-full` avec un fond légèrement grisé `bg-slate-50` ou `bg-slate-100` et sans bordure dure.

3.  **Ombres et Bordures (Minimalisme absolu) :**
    * **Interdiction des bordures sombres.** Utiliser uniquement des bordures ultra-subtiles comme `border border-slate-100` ou `border-slate-200/50`.
    * **Ombres douces :** Les cartes ont une ombre presque imperceptible au repos `shadow-sm` ou `shadow-[0_8px_30px_rgb(0,0,0,0.04)]`.
    * **Effet Desktop (Hover) :** Au survol avec la souris, la carte lévite doucement `transition-all duration-500 hover:-translate-y-1.5 hover:shadow-xl hover:shadow-slate-200/50`.

4.  **Couleurs et Hiérarchie (Orange & White) :**
    * **Boutons d'action (CTA) :** Remplacer le noir générique par `bg-orange-500 text-white`. Au survol (desktop) : `hover:bg-orange-600 hover:shadow-lg hover:shadow-orange-500/30`.
    * **Boutons secondaires (ex: quantité + / -) :** Fond très clair `bg-slate-100 text-slate-900 hover:bg-slate-200`.
    * **Bannières Promotionnelles :** Utiliser des dégradés très doux et "mesh", par exemple `bg-gradient-to-br from-orange-50 via-orange-100/50 to-white`.
    * **Badges (ex: -20%, Épuisé) :** Petits et percutants. Soit `bg-orange-500 text-white text-xs font-bold`, soit `bg-slate-900 text-white` pour créer un contraste fort.

5.  **Typographie (Lisibilité maximale) :**
    * **Titres de sections :** Très gras `font-extrabold text-slate-900` avec un espacement resserré `tracking-tighter`.
    * **Noms des produits/paniers :** `font-bold text-slate-800 text-lg`.
    * **Prix :** Très mis en avant, `font-black text-xl text-slate-900`. S'il y a un prix barré, il doit être plus petit et gris `text-sm text-slate-400 line-through`.
    * **Textes descriptifs :** Couleur douce `text-slate-500 text-sm leading-relaxed`.