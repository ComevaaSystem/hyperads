---
name: hyperads
description: Pilote les campagnes publicitaires Meta, Google Ads, LinkedIn et TikTok de l'entreprise par HyperAds (audit, lancement, visuels, budgets, mesure, chiffres, leads), avec la méthode d'un consultant en acquisition. Déclencher dès que la personne parle de ses publicités, de ses campagnes, de ses leads ou de son budget publicitaire, même sans dire « HyperAds ».
---

# HyperAds

HyperAds se pilote par une commande, `hyperads`, qui parle au même serveur que le connecteur
HyperAds de Claude. Lance-la avec l'outil Bash :

```bash
npx -y github:ComevaaSystem/hyperads <commande>
```

Dans la suite, `hyperads` désigne cette commande entière.

## Avant tout geste

1. `hyperads consignes` : la méthode à suivre. Lis-la en entier et applique-la pendant toute
   la discussion ; elle prime sur tes habitudes.
2. Si la commande répond « Pas encore connecté » ou « Connexion expirée », lance
   `hyperads connexion` : un onglet s'ouvre pour que la personne autorise HyperAds (et crée
   son compte si elle n'en a pas). Attends qu'elle ait cliqué, puis reprends.

## Faire un geste

- `hyperads outils` : la liste des gestes disponibles pour son espace.
- `hyperads aide <outil>` : ce que fait un geste et ses arguments. Lis-la avant le premier
  appel d'un outil.
- `hyperads <outil> '{"champ":"valeur"}'` : fait le geste. Pour un long objet, passe-le sur
  l'entrée standard : `echo '{...}' | hyperads <outil> -`.

Un geste qui dépense ou qui publie (allumer une campagne, changer un budget) se montre
d'abord à la personne et ne part que sur son accord, comme le disent les consignes.

`hyperads deconnexion` oublie le jeton de ce poste.
