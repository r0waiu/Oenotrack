# Participer à Œnotrack

Merci de votre intérêt ! Œnotrack est **gratuit** : tout le monde peut le télécharger, l’utiliser et lire son code. Son code n’est **pas libre** : son auteur en garde tous les droits ([LICENCE.txt](LICENCE.txt)). Vous pouvez quand même participer.

## Signaler une erreur ou proposer une idée

Ouvrez un ticket (« issue ») sur le dépôt : ce que vous faisiez, ce que vous attendiez, ce qui s’est passé, la version d’Œnotrack (Paramètres › Affichage & application) et, si possible, une capture d’écran **sans données réelles** de votre exploitation.

Une faille de sécurité ne se signale pas dans un ticket public : écrivez à l’adresse donnée dans les mentions légales du site officiel.

## Proposer une modification

1. Faites une copie (« fork ») du dépôt et une branche pour votre modification : c’est permis dans ce seul but (article 2 e de la licence).
2. Lisez [CLAUDE.md](CLAUDE.md) : architecture, règles métier, rétrocompatibilité des bases, vocabulaire viticole et œnologique, traductions dans les six langues, tests.
3. Vérifiez votre modification :

   ```bash
   npm ci --ignore-scripts && node tools/lier-outils.cjs   # outils à versions figées (une fois)
   node tools/verifier-moteur.cjs
   node build.mjs
   node test/engine.test.js
   ```

   et les tests d’interface concernés (`node tools/suite-interface.cjs tNN`). Ces contrôles sont aussi lancés automatiquement sur chaque demande de fusion.
4. Ouvrez une demande de fusion (« pull request ») et **acceptez l’accord de cession de droits** ([CLA.md](CLA.md)) en écrivant, dans la demande ou en commentaire :

   > J’ai lu l’accord de cession de droits du contributeur d’Œnotrack (CLA.md, version 1.0) et je l’accepte pour cette contribution et pour les suivantes.

   suivi de votre nom et de la date (et de votre société, si vous contribuez en son nom).

Sans cet accord, une modification ne peut pas être intégrée : c’est ce qui permet à l’auteur d’Œnotrack de rester seul titulaire des droits sur le logiciel.

## Ce qu’il ne faut jamais envoyer

- des données réelles d’une exploitation (bases, bulletins, PDF, registres) : seulement des données fictives ;
- un secret (mot de passe, clé d’API, identifiants) ;
- du code copié d’un autre projet dont la licence ne le permet pas.
