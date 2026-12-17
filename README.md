# HyperAds

Pilotez vos campagnes Meta, Google Ads, LinkedIn et TikTok depuis Claude Code, avec la méthode
d'un consultant en acquisition. C'est le même service que le connecteur HyperAds de Claude :
vous choisissez par où le brancher.

Il faut un compte HyperAds, avec 7 jours d'essai : [hyperads.run](https://hyperads.run).
La documentation pour les développeurs (API, n8n, agents) : [hyperads.run/developpeurs](https://hyperads.run/developpeurs).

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

## Sans navigateur (serveur, n8n, script)

Créez une clé d'API dans votre espace HyperAds, rubrique Équipe, puis :

```
export HYPERADS_API_KEY=hyk_…
npx -y github:ComevaaSystem/hyperads outils
npx -y github:ComevaaSystem/hyperads lire_bilan --regie meta --jours 7
```

La clé ne vieillit pas et agit avec vos droits ; vous la débranchez dans la même rubrique.
