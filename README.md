# HyperAds

Pilotez vos campagnes Meta, Google Ads, LinkedIn et TikTok depuis Claude Code, avec la méthode
d'un consultant en acquisition. C'est le même service que le connecteur HyperAds de Claude :
vous choisissez par où le brancher.

Il faut un compte HyperAds, avec 7 jours d'essai : [hyperads.comevaa.fr](https://hyperads.comevaa.fr).

## Dans Claude Code (terminal ou app)

Lancez ces deux commandes, l'une après l'autre :

```
/plugin marketplace add ComevaaSystem/hyperads
/plugin install hyperads@comevaa
```

Puis demandez simplement : « Fais l'audit de mes campagnes Meta ». Claude vous fera relier
votre espace HyperAds au premier usage.

## En ligne de commande (Codex, Cursor, scripts)

```
npx -y github:ComevaaSystem/hyperads connexion
npx -y github:ComevaaSystem/hyperads outils
npx -y github:ComevaaSystem/hyperads aide <outil>
npx -y github:ComevaaSystem/hyperads <outil> '{"champ":"valeur"}'
```

Le jeton est gardé dans `~/.config/hyperads/connexion.json`, lisible par vous seul, et dure
90 jours. `hyperads deconnexion` l'oublie sur ce poste.
