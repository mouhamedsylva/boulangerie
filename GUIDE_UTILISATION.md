# Mini guide d'utilisation – Gestion des inventaires

## 1. Premier lancement
1. Ouvrez l'application. Elle vous demande de **créer un code PIN** (4 à 6 chiffres), puis de le confirmer.
2. Ce code est **vérifié par le serveur** et demandé à chaque ouverture de l'application, dans chaque nouvel onglet. Après plusieurs codes faux, les essais sont bloqués quelques minutes. Si le serveur est injoignable (coupure d'internet), le bon code ouvre quand même l'application **sur un appareil où vous vous êtes déjà connecté** : vos saisies restent sur l'appareil, puis l'application redemande le code au retour du réseau et envoie tout. Changer le code (Paramètres › Sécurité, en ligne seulement) oblige les autres appareils à saisir le nouveau code ; rien n'est perdu.
3. Le bouton **Verrouiller** (menu de gauche, ou cadenas en haut sur téléphone ; les pages Abonnements, Produits et Paramètres sont dans le bouton **Plus** de la barre du bas) verrouille l'application.
4. Dans **Paramètres**, indiquez le **nom de la boulangerie**, et si vous le souhaitez son **adresse** et son **téléphone** : ils apparaissent en en-tête de l’inventaire PDF.

### Boulangerie et Pâtisserie
La boulangerie et la pâtisserie sont **deux activités séparées**. En haut du Tableau de bord, de la Saisie journalière, de l’Inventaire, des Statistiques, des Dépenses, des Livraisons, des Abonnements et des Décharges, le sélecteur **Boulangerie | Pâtisserie | Tout** choisit les chiffres affichés. Le choix est mémorisé.
- **Produits** : chaque produit a une **Activité** (Boulangerie ou Pâtisserie), à choisir dans sa fiche (page Produits).
- **Boulangerie** ou **Pâtisserie** : seuls les produits, les ventes, la caisse, les dépenses, l’inventaire et les statistiques de cette activité sont affichés. Le **résultat** est celui de l’activité, **hors dépenses communes**.
- **Tout** : le total général, avec la part de chaque activité, toutes les dépenses (y compris les communes) et le résultat global.
- **Dépenses** : chaque dépense est **Boulangerie**, **Pâtisserie** ou **Commune** (loyer, électricité… partagés). Les dépenses communes ne comptent que dans la vue Tout. Les dépenses enregistrées avant cette séparation sont en Boulangerie : modifiez celles qui sont communes ou de la pâtisserie.
- **Caisse** : chaque activité a **sa propre caisse**, avec son **Wave** et son **versement du propriétaire**. Saisissez-les dans la vue de l’activité. En vue Tout, choisissez la caisse avant de saisir ; les montants des deux caisses sont additionnés.
- **Livraisons** : séparées selon les produits livrés (une livraison avec des produits des deux activités apparaît dans les deux).
- **Abonnements** et **décharges** : chacun a une **Activité** à choisir dans sa fiche ; les pains pris sur un abonnement sont ceux de son activité.
- Les repas du personnel et les sacs de pains invendus relèvent de la boulangerie.
- La **farine** est un **stock commun** : les sacs achetés servent aux deux activités. Vous entrez une fois le poids total de farine en stock ; ensuite, les kilos utilisés chaque jour par chaque activité sont retirés automatiquement.
- La **clôture de la journée** et les **rapports WhatsApp** portent sur les deux activités : ventes, caisse et dépenses de chacune, dépenses communes, puis le résultat global.

### Mode sombre
L’application peut s’afficher en **mode sombre** (fond bleu nuit inspiré du thème « Night Owl » de VS Code, plus reposant le soir) :
- bouton **Mode sombre / Mode clair** en bas du menu à gauche, ou l’icône soleil/lune en haut de l’écran sur téléphone ;
- **Paramètres › Apparence** : **Clair**, **Sombre** ou **Automatique** (suit le réglage du téléphone ou de l’ordinateur ; c’est le choix par défaut).

Le choix est gardé **sur chaque appareil**. Les documents (aperçus, PDF, décharges) restent toujours sur fond blanc, pour l’impression.

## 2. Tableau de bord
Page d'accueil : chiffre d'affaires du jour (comparé à la veille), pains vendus, stock restant, chiffre d'affaires du mois, graphique des 7 derniers jours et ventes par produit. Une carte **Bilan du mois** indique les ventes, les dépenses et le résultat (ventes − dépenses). Les alertes de stock y apparaissent, ainsi que les messages d’abonnement : **abonnement terminé** (rouge) et **abonnement bientôt terminé** (orange, 3 pains restants ou moins). Les **livraisons à faire aujourd’hui** (bleu) et les **livraisons en retard** (rouge) y sont aussi signalées.

**Changer de jour** : en haut à droite, les flèches ‹ › et le calendrier permettent d’afficher un autre jour (par exemple hier). Les chiffres du jour, le total de caisse, le graphique (7 jours jusqu’au jour choisi), les ventes par produit et le mois du jour choisi s’adaptent. Le bouton **Aujourd’hui** revient au jour en cours. On ne peut pas remonter avant le **02/12/2026**, premier jour d’activité (de même dans la Saisie journalière). Les alertes (abonnements, livraisons) restent toujours celles d’aujourd’hui.

**Vendre (caisse)** : le bouton **Vendre**, sur le Tableau de bord et dans la **Saisie journalière**, ouvre la caisse. La vente est toujours enregistrée à la date d’aujourd’hui.
- Touchez un produit pour l’ajouter au ticket (chaque toucher ajoute 1). Ajustez avec − / + ou tapez la quantité ; la corbeille retire la ligne. Le stock restant du jour s’affiche sur chaque produit (« Stock dépassé » en rouge).
- Choisissez le paiement : **Espèces**, **Wave** ou **Orange Money**. En espèces, indiquez le montant reçu (ou un montant rapide) : la **monnaie à rendre** s’affiche.
- **Encaisser** enregistre un ticket numéroté (T-AAAAMMJJ-001…) et ajoute les quantités à la colonne **Vendu** de la saisie du jour : inventaire, tableau de bord et PDF sont mis à jour.
- **Tickets du jour** liste les ventes encaissées ; **Annuler** un ticket retire ses quantités des ventes du jour.
- Sur téléphone, la caisse occupe tout l’écran : produits d’abord, puis **Payer →** pour voir le ticket.

**Total de caisse** : sous le bilan du mois. Le comptage de la caisse se fait dans le bloc violet **Fermeture de la caisse** (montant compté, somme laissée, qui emporte). Saisissez aussi le **Wave** et le **versement du propriétaire**. Le dernier comptage s’affiche en grand avec son heure, avec le détail de l’**argent attendu**, de l’**argent encaissé** et de la **différence**. La liste des comptages du jour permet d’en supprimer un saisi par erreur ; le bloc Fermeture redemande alors le montant compté.

**Reçu par Wave** : dans la même carte, notez le **total reçu par Wave** dans la journée (lu dans l’application Wave), en FCFA. Mettez 0 s’il n’y en a pas. Le Wave est un **moyen de paiement** : dans la Saisie journalière, mettez dans **Vendu tous les pains vendus**, payés en espèces **ou par Wave** (le stock restant reste ainsi juste). Le Wave **n’est pas ajouté** au chiffre d’affaires : il est seulement indiqué (« dont … par Wave ») dans le chiffre d’affaires, l’inventaire, le PDF, la clôture et les rapports. Dans la caisse, l’argent attendu sépare les **ventes à la table** (espèces) et la ligne **Payé par Wave**, et la carte affiche **Encaissé (espèces + Wave)** : la **différence** porte donc sur les espèces. Le Wave est **commun** à la Boulangerie et à la Pâtisserie : quand les deux activités existent, il entre dans la différence en vue **Tout**, une fois les deux caisses comptées. Il figure dans la clôture, le rapport WhatsApp et la carte bleue **Total encaissé par Wave** de l’inventaire et du PDF (montant Wave, avec en dessous les espèces comptées et le total). Il est verrouillé quand la journée est clôturée.

**Versé par le propriétaire** : juste en dessous, notez le **total des sommes mises dans la caisse par le propriétaire** dans la journée (monnaie, fond de caisse), en FCFA. Ce n’est **pas une vente** : le chiffre d’affaires ne change pas. Mais cet argent est dans la caisse : l’argent **attendu** devient ventes + versement, et la **différence** reste juste. Comme le Wave, il est commun aux deux activités (compté en vue Tout quand la Pâtisserie existe). Il figure dans la clôture, le rapport WhatsApp (jour et mois), la synthèse de l’inventaire et le PDF, et il est verrouillé quand la journée est clôturée.

**Fermeture de la caisse (laissé / emporté)** : en fin de journée, après avoir compté la caisse, notez dans le bloc violet **Fermeture de la caisse** la **somme laissée dans la caisse** (monnaie, pièces) et, si vous voulez, **qui emporte** le reste (le nom est proposé les fois suivantes). L’application calcule la **somme emportée** = montant compté − laissé. Si la caisse n’a pas encore été comptée ce jour-là, le bloc demande directement le **montant compté**, la somme laissée et qui emporte, puis **Enregistrer la fermeture** (ce comptage compte comme le comptage de la caisse). Tout est enregistré sur le dernier comptage de la caisse choisie (une fermeture par caisse quand la Pâtisserie existe), avec l’heure.
- Le **lendemain** (le jour suivant où la caisse est comptée), la somme laissée est **ajoutée automatiquement à l’argent attendu** (« Fond laissé la veille ») : la différence de caisse reste juste. Ne la saisissez donc **pas** en plus dans « Versé par le propriétaire », qui sert seulement à l’argent **nouveau** mis dans la caisse.

**Calcul de la différence de caisse** : le tableau de bord le montre en deux colonnes.
- **Argent attendu** = ventes à la table de vente (après repas) + payé par Wave + **livraisons payées ce jour** (livraisons avec un montant : l’argent est mis dans la caisse) + versé par le propriétaire + fond laissé la veille.
- **Argent encaissé** = espèces comptées + Wave.
- **Différence** = encaissé − attendu (positive : plus d’argent que prévu ; négative : il manque de l’argent).

Une livraison à 0 FCFA (réglée en fin de mois) n’est pas attendue dans la caisse.
- Traçabilité : la fermeture apparaît dans l’historique des comptages, dans la clôture de la journée, dans le rapport du jour (document, PDF, WhatsApp), dans le rapport du mois (« Emporté de la caisse ») et dans l’**Inventaire** : carte **Fermetures de caisse** (date et heure, compté, laissé, emporté, emporté par, totaux), reprise dans l’aperçu et le **PDF téléchargé**, plus la ligne « Emporté de la caisse » dans la synthèse.

## 3. Livraisons
- **Nouvelle livraison** : client (les clients déjà livrés sont proposés, avec leur téléphone et leur lieu), téléphone, lieu, date, heure prévue, livreur, puis les pains (produit, quantité, prix). Le prix proposé est celui du catalogue ; il peut être modifié pour un tarif client. Une note est possible.
- Chaque livraison reçoit un **numéro de bon** unique : `LIV-AAAAMMJJ-001`, `-002`…
- Statuts : *À livrer* → **Livrée** (bouton « Livrée »). Une livraison non livrée après sa date passe *En retard*.
- **Changer le statut** : cliquez sur le statut d’un bon (*Livrée*, *À livrer*, *Annulée*) pour choisir **Livrée**, **À livrer** ou **Annulée** (motif demandé). Une livraison annulée par erreur se **rétablit** ainsi (ou avec **Rétablir** dans le bon). Chaque changement est noté dans l’historique du bon.
- Le crayon **Modifier** reste disponible pour toutes les livraisons, même annulées.
- **Livraison avec un montant** : dès que le bon indique une somme (prix × quantité supérieur à 0), la livraison est considérée **payée** à la livraison. Elle n’apparaît jamais « À encaisser » et son montant compte directement dans les ventes et l’inventaire.
- **Paiement en fin de mois** : les livraisons livrées **sans montant** (0 FCFA) restent *Fin de mois* jusqu’au règlement. L’onglet **Relevés du mois** regroupe, pour chaque client, les livraisons du mois choisi : nombre, pains, total, reste à régler et statut (*À encaisser*, *Partiellement réglé*, *Réglé*).
  - L’œil ouvre le **relevé du client** ; **Envoyer le relevé** l’envoie sur WhatsApp au numéro du client (détail daté de chaque bon et montant à régler).
  - **Encaisser** marque toutes les livraisons du client pour ce mois comme payées, et l’historique de chaque bon le note.
  - Un paiement exceptionnel d’un seul bon reste possible depuis le bon (« Payée à part »).
- Au début du mois suivant, le **tableau de bord** rappelle les relevés non réglés (bouton **Relevés**).
- L’œil ouvre le **bon de livraison** : détail des pains, montant et **historique horodaté** de chaque action (création, modification, livraison, paiement, annulation).
- Pour la traçabilité, une livraison ne se supprime pas : on l’**annule** (avec un motif). Seule une livraison annulée peut ensuite être supprimée.
- Onglets : **Jour**, **À livrer** (toutes les livraisons en attente), **Relevés du mois** et **Historique** ; recherche par client, lieu ou n° de bon.
- **Origine des pains** (obligatoire, sans choix par défaut) : pour chaque bon, indiquez si les pains sont **pris dans le stock de la boutique** (ils sont alors retirés du restant) ou **produits à part** (fabriqués en plus pour ce client : le restant ne bouge pas). Une livraison ancienne sans choix compte comme « produits à part ». L’origine se modifie aussi depuis la Saisie journalière.
- **Pris dans le stock de** (quand les pains viennent de la boutique) : sous chaque ligne, choisissez le produit dont les pains ont réellement été pris, et combien. Exemple : 5 Pains Longs vendus à 130, faits avec 15 Petits Pains → ligne « Pains Longs × 5 à 130 », pris dans le stock de **Petits Pains**, nombre **15**. Le prix et le chiffre d’affaires restent sur les Pains Longs ; les 15 pains sont retirés du restant des Petits Pains. Le calcul s’affiche dans la Saisie journalière (« − 15 pour 5 Pains Longs (Mame Berthé) »).
- Seules les livraisons **livrées** comptent dans le chiffre d’affaires.

### Livraisons habituelles à vérifier (oublis de saisie)
- L’application repère les **clients réguliers** (livrés au moins 4 jours sur les 4 dernières semaines) et les jours où ils sont livrés d’habitude (même jour de la semaine, ou plusieurs jours de suite pour un client récent).
- Si un de ces jours n’a **aucun bon** pour ce client (sur les 14 derniers jours), la carte orange **Livraisons habituelles à vérifier** apparaît en haut de la page Livraisons, avec la quantité habituelle. Le **tableau de bord** la rappelle (sauf pour aujourd’hui), et le récapitulatif de **clôture** la signale.
- **Saisir la livraison** : le formulaire s’ouvre pré-rempli (client, date, pains et prix du dernier bon). Pour un jour passé, la case **Déjà livrée** est cochée : le bon est enregistré directement « Livrée », et son historique indique « saisie après coup ». Si la journée est clôturée, rouvrez-la d’abord.
- **Pas de livraison ce jour** (jour férié, école fermée…) : l’alerte disparaît, et l’absence est inscrite au **journal des modifications** avec son motif.

## 4. Dépenses
- Choisissez le mois avec les flèches (mois en cours par défaut).
- **Nouvelle dépense** : article (farine, améliorant, sel, sucre, levure, gaz…), somme en FCFA, date et quantité facultative (ex. « 2 sacs de 50 kg »). Cliquez sur une pastille pour choisir un article courant ; les articles déjà saisis sont proposés automatiquement.
- **Enregistrer et ajouter** permet de saisir plusieurs achats à la suite.
- Indicateurs du mois : total des dépenses (comparé au mois précédent), ventes, **résultat** (bénéfice ou déficit) et nombre d’achats.
- **Détail des dépenses par jour** : par défaut, le tableau regroupe les achats par jour (du plus récent au plus ancien). Chaque jour a une ligne d’en-tête avec la date, le nombre d’achats et la somme payée ce jour-là (avec la somme prévue si tout n’est pas encore acheté). Le bouton **Liste** revient au tableau simple avec une colonne Date ; le choix est mémorisé.
- **Répartition par article** : la part de chaque article dans les dépenses du mois.
- **Répartition par jour** : la somme payée chaque jour du mois et sa part dans le total.
- Crayon pour modifier, corbeille pour supprimer.
- Une dépense datée d’une **journée clôturée** est verrouillée : le jour porte le badge **Clôturée** et un bandeau en haut du tableau propose **Rouvrir** (code PIN demandé). Rouvrez la journée, modifiez ou supprimez la dépense, puis clôturez de nouveau la journée depuis la Saisie journalière.
- **Télécharger le PDF** : rapport A4 du mois affiché (fichier `depenses_AAAA-MM.pdf`) avec le total des dépenses mis en avant, le détail des achats regroupé par jour avec sous-totaux et les zones de signature.

### Statut des dépenses
Chaque dépense a un **statut** : **À acheter** (prévue, rien de payé), **Acheté(e) partiellement** (une partie payée) ou **Acheté(e)** (tout est payé). Les dépenses déjà enregistrées sont « Acheté(e) ».
- Dans le formulaire, choisissez le statut ; pour « partiellement », indiquez la **somme déjà payée**. La **Somme** reste la somme prévue.
- Dans le tableau, une dépense pas encore entièrement achetée a deux boutons : **Acheté(e)** (tout est payé) et **Partiellement** (noter ou corriger la somme déjà payée ; si elle atteint la somme prévue, la dépense passe à « Acheté(e) »). Le reste à acheter s’affiche sous le statut.
- **Achat de plusieurs articles** : dans **Nouvelle dépense**, choisissez **Plusieurs articles**. Donnez un nom à l’achat (« Courses » par défaut), puis entrez chaque article avec sa somme et **cochez ceux déjà achetés**. Le total, la somme payée et le statut se calculent tout seuls.
  - Ensuite, dans le tableau, cochez les autres articles au fur et à mesure sous la ligne de l’achat. **Tout acheté** les coche tous.
  - Seuls les articles cochés comptent dans les dépenses. Ils comptent à la date de l’achat, même si vous les cochez plus tard.
  - Dans la répartition, chaque article compte dans son propre poste (Sucre, Huile…). Le PDF des dépenses affiche le détail.
  - Si la journée est clôturée, les cases sont bloquées : rouvrez la journée pour les changer.
- En bas du tableau : **Total payé** (en vert) et **Total prévu** (en noir gras, avec le reste à acheter).
- Les calculs (dépenses du mois, résultat, bilan, clôture, rapports WhatsApp, inventaire et PDF) comptent **ce qui est payé** : une dépense « à acheter » compte 0, une dépense partielle compte la somme déjà payée.

### Factures des dépenses
Chaque achat peut être relié à la facture papier correspondante, avec sa photo.
- **Ajouter une facture** : dans le tableau des achats, colonne **Facture**, cliquez sur **Ajouter**. Prenez la facture en photo (6 photos au plus), puis indiquez le fournisseur, le montant écrit sur la facture, la date et, s’il existe, le numéro du fournisseur. On peut aussi partir de l’onglet **Factures** › **Nouvelle facture**.
- **Numéro de classement** : l’application donne un numéro à chaque facture (**F-2026-001**, …). Écrivez-le sur le papier avant de le ranger. Le numéro d’une facture supprimée n’est jamais réutilisé.
- **Une facture pour plusieurs achats** : cochez tous les achats qu’elle couvre. L’application compare leur total au montant de la facture : **Montant vérifié**, ou **Écart de …** s’il manque un achat ou si une somme est fausse.
- **Doublon** : un avertissement s’affiche si le même fournisseur a déjà une facture avec ce numéro.
- **Voir une facture** : cliquez sur son numéro dans le tableau (trombone). Touchez la photo pour l’agrandir ou la télécharger. L’**historique** garde chaque ajout, modification et suppression (aussi dans le journal des Paramètres).
- **Achats sans facture** : la pastille **Sans facture** au-dessus du tableau n’affiche que ceux-là. Un achat « À acheter » n’est pas compté.
- **Retrouver une facture** : onglet **Factures**, recherche par fournisseur, numéro ou article, sur tous les mois. **À vérifier** montre les factures sans achat relié ou avec un écart.
- **Journée clôturée** : on peut toujours ajouter la facture d’un ancien achat, sans rouvrir la journée. Une facture datée d’un jour clôturé ne peut plus être corrigée ni supprimée ; on peut seulement la **compléter** (photo, achat relié).
- Le PDF des dépenses affiche le numéro de la facture de chaque achat.
- **Internet est nécessaire** pour envoyer ou voir une photo. Les photos restent sur le serveur : elles ne sont pas dans le fichier **Exporter**. Gardez les factures papier.

### Décharges (argent remis au propriétaire)
Onglet **Décharges** (menu de gauche ; sur téléphone, dans « Plus »). Une décharge trace chaque remise d’argent au propriétaire.
- **Nouvelle décharge** :
  - **Période** (du… au…), proposée à la suite de la dernière décharge.
  - **Somme totale de la période** : tapez-la, ou reprenez d’un clic une somme connue de la période (**Emporté de la caisse**, **Encaissé (espèces + Wave)**, **Ventes de la période**).
  - **Somme remise au propriétaire** (affichée aussi en lettres).
  - **Reste en caisse** : proposé automatiquement (somme totale − somme remise) et modifiable. C’est une **simple note**, utilisée nulle part ailleurs.
  - **Date de remise**, **propriétaire**, **remis par** et **note** (facultatifs).
  - **Signature du propriétaire** : il signe dans le cadre avec le doigt ou la souris, ou bien on **importe une photo** de sa signature. « Effacer » permet de recommencer.
- Chaque décharge reçoit un numéro (**DEC-202612-001**, …).
- La liste affiche la période, les sommes et la signature. Une décharge sans signature porte le badge **À signer** (on peut la faire signer plus tard via **Modifier**).
- **PDF** : bouton de téléchargement (ou de partage sur téléphone). Le document reprend le texte « Je soussigné(e)… reconnais avoir reçu… » avec la somme en chiffres et en lettres, les trois montants, la note et la signature.
- **Supprimer** : corbeille, avec confirmation.

## 5. Abonnements
- **Nouvel abonnement** : nom complet de l’abonné, somme (FCFA), type de pain et date de début. Le nombre de pains se calcule tout seul (1 500 FCFA ÷ 150 = 10 Pains Longs) et garde le prix du jour de la création.
- L’abonnement se compte **en pains, pas en jours** : il n’y a pas de date de fin, l’abonné peut sauter des jours sans rien perdre. Il est *Terminé* quand tous les pains payés sont pris. La colonne **Pains restants** diminue à chaque prise ; **Dernière prise** montre depuis quand l’abonné n’est pas venu. Statuts : *En cours*, *Bientôt terminé* (3 pains restants ou moins), *À venir*, *Terminé*, *Archivé*. Pour un ancien abonnement sans type de pain, choisissez-le avec **Modifier** (il est repris tout seul si l’abonné a toujours pris le même pain).
- **Pains pris** (panier) : notez les pains que l’abonné emporte. Choisissez la date, puis le nombre de pains par produit avec − / + ; si l’abonné prend un autre pain que le sien, il est compté pour sa valeur (Petit Pain 50…). L’application affiche les pains payés, pris et **restants**, et refuse d’enregistrer si la somme restante est dépassée. L’historique permet de supprimer une saisie erronée. C’est un simple suivi : le stock de la saisie journalière et la caisse ne changent pas. Après un renouvellement, les nouveaux pains s’ajoutent à ceux qui restent si l’abonnement était encore en cours, sinon le compte repart de zéro.
- **Renouveler** (flèches circulaires) : l’abonné paie à nouveau la même somme ; une confirmation indique le nombre de pains ajoutés.
- **Archiver** (boîte) : range un abonnement terminé que vous ne renouvelez pas ; il n’apparaît plus dans le tableau de bord.
- **Modifier** (crayon) ou **Supprimer** (corbeille) un abonnement.

## 6. Produits
- Les produits s’affichent en **cartes** : photo, nom, catégorie, prix et ventes du mois. Recherche par nom ou catégorie, filtres Tous / Actifs / Désactivés.
- **Ajouter** : bouton « Nouveau produit », puis nom, prix unitaire en FCFA, catégorie (Pain, Viennoiserie, Pâtisserie, Autre) et **activité** (Boulangerie ou Pâtisserie). Les catégories Pâtisserie et Viennoiserie proposent l’activité Pâtisserie.
- La page suit le sélecteur **Boulangerie | Pâtisserie | Tout** en haut de l’écran : en Boulangerie, seuls les produits du boulanger sont listés ; en Pâtisserie, seuls ceux de la pâtisserie ; en Tout, tous, avec leur activité sur chaque carte. Un produit ajouté depuis la vue Pâtisserie est créé directement en Pâtisserie.
- **Photo** : en mode **Auto**, la photo est trouvée d’après le nom (« long » → pain-long.png, « court » → pain-court.png, « gassama » → pain-gassama.png, images du dossier public/). On peut aussi choisir une image, **importer une photo** (téléphone ou ordinateur, réduite automatiquement) ou choisir **Aucune**.
- Chaque carte a, en bas, trois boutons toujours visibles : **Modifier**, marche/arrêt (**Désactiver** / **Réactiver**) et la corbeille (**Supprimer**).
- **Modifier** : nom, prix, catégorie, activité, photo. Changer un prix **ne modifie pas les ventes déjà enregistrées**.
- **Désactiver** : le produit n'apparaît plus dans la saisie, mais son historique est conservé. « Réactiver » le remet en service.
- **Supprimer** : corbeille sur la carte, ou bouton « Supprimer » dans la fenêtre de modification. Un produit **jamais utilisé** (créé par erreur, par exemple) est supprimé définitivement après confirmation. Un produit **déjà utilisé** (production, ventes, livraisons ou invendus enregistrés) ne peut pas être supprimé, car ses chiffres disparaîtraient des inventaires, rapports et clôtures passés. L'application indique où il apparaît et propose de le **désactiver** à la place.

## 7. Saisie journalière
1. Choisissez la date (aujourd'hui par défaut ; flèches pour passer d'un jour à l'autre).
2. Pour chaque pain, saisissez **Fabriqué** et **Vendu** (ventes au comptoir).
3. Les pains livrés ce jour-là s’affichent dans la colonne **Livré** (alimentée par la page Livraisons). La carte **Livraisons du jour**, sous le tableau, permet de choisir pour chaque livraison : **Stock de la boutique** (les pains sont retirés du restant, la cellule Restant indique « dont X livrés ») ou **Produits à part**. Un encadré **Calcul des lignes avec livraison** détaille alors le restant et le montant, par exemple : *Pains Longs : 20 en boutique − 9 vendus − 10 livrés (Mame Berthé) = 1*. Le **Montant** d’un produit ne compte que les **ventes de la boutique** (vendu × prix). L’argent des livraisons est ajouté sous le total, sur sa propre ligne : **Total boutique**, **+ Livraisons**, puis **Total boutique + livraisons**.
4. Le stock restant et le montant se calculent automatiquement.
5. Si les ventes dépassent la quantité fabriquée, un **avertissement orange** s'affiche : vérifiez vos chiffres.
6. Le bouton **Reprendre la production de la veille** pré-remplit les quantités fabriquées.
7. **Farine** : en kilos (virgule acceptée, ex. 37,5), avec l’équivalent en sacs de 50 kg à côté :
   - **Farine utilisée — boulangerie** et **Farine utilisée — pâtisserie** : les kilos pris par chaque activité dans le même stock de farine (en vue Boulangerie ou Pâtisserie, seul le champ de l’activité apparaît ; sans produit de pâtisserie, un seul champ « Farine utilisée ») ;
   - **Farine en stock** : calculée automatiquement = poids entré + sacs achetés (page Stock matières) − farine utilisée chaque jour. Le détail est affiché (ex. « 1 000 kg + 100 kg achetés − 45 kg utilisés »). La première fois, cliquez sur **Entrer le stock** et indiquez le **poids total de farine** que vous avez (sacs entamés compris), pesé **avant la production du jour** ou **en fin de journée**. Si le calcul s’éloigne de la réalité (farine renversée, oubli…), pesez à nouveau et cliquez sur **Corriger le stock** : le nouveau poids remplace le calcul.

   Chaque champ peut être rempli seul. Videz un champ pour retirer sa saisie.
8. **Repas du personnel** (facultatif) : notez la somme prise pour le **petit-déjeuner** et pour le **déjeuner** du personnel, en FCFA. Laissez vide s’il n’y a rien. Le total est **retiré de la vente totale de pain** du jour : chiffre d’affaires, « Total vendu » de l’inventaire et du PDF, bilan du mois, rapports WhatsApp et argent attendu en caisse. Le détail par produit reste le montant vendu avant déduction ; la ligne « Repas du personnel » apparaît dans la synthèse.
9. **Invendus et pertes** (sous le tableau) : pour chaque produit, indiquez en pains ce que deviennent les pains restants : **Jetés**, **Donnés**, **Mis en sac** (sacs de 50 kg) et **Transformés** (chapelure, pain perdu…). La colonne **Sans destination** montre ce qui n’est pas encore renseigné. Les **pertes** = (jetés + donnés) × prix du pain. En dessous, **Sacs de pains invendus vendus** : le jour où vous vendez des sacs, notez le **nombre de sacs** (le **prix d’un sac** est de 1 000 FCFA par défaut, modifiable). Deux cartes affichent les **sacs vendus** et le **prix total**. Cet argent est **compté dans le chiffre d’affaires du jour** (ligne « Sacs de pains invendus » dans la clôture, les rapports et les statistiques) et dans l’**argent attendu en caisse** (ligne « Sacs de pains invendus » du Total de caisse). L’**Inventaire** (page, aperçu et PDF) reprend les pains invendus par produit (avec leur total) et les sacs vendus sur la période (nombre, prix total, détail par jour).

Tout est **enregistré automatiquement** : il n'y a pas de bouton « Enregistrer ».

### Car du matin et car du soir
Certains pains sont produits en **deux cars** : le car du matin et le car du soir (par exemple Pains Longs et Pains Courts Campes). Les autres (Pains Riches, Petits Pains, Pains Gassama…) ont **une seule production** par jour. Les cars ne concernent que la **boulangerie** : la pâtisserie a toujours une seule production (en vue Pâtisserie, le sélecteur de car n’apparaît pas).
- **Saisie journalière** : en haut de la page (au-dessus de la farine), choisissez **Car du matin**, **Car du soir** ou **Journée**.
  - **Farine utilisée** : dans *Car du matin* / *Car du soir*, notez les kilos de farine de ce car ; la farine de la journée (et donc le stock) est la somme des deux. Dans *Journée*, elle s’affiche en lecture seule (« car du matin … + car du soir … ») ; la farine de la pâtisserie se saisit dans *Journée*.
  - *Car du matin* / *Car du soir* : production (Boutique), ventes, restant, livraisons et montant de ce car, pour les produits à deux cars. Touchez sous le sélecteur les produits qui ont deux cars (ex. Pains Longs, Pains Courts Campes) ; touchez-les de nouveau pour revenir à une seule production.
  - *Journée* : tous les produits. Les produits à une seule production se saisissent ici ; pour ceux à deux cars, la ligne montre le total (matin + soir), utilisé partout ailleurs (inventaire, statistiques, clôture), avec les livraisons et le total du jour.
- Les jours saisis avant ce changement sont comptés sur le car du matin.
- **Caisse (Vendre)** : choisissez en haut *Car du matin* ou *Car du soir* (le matin est proposé jusqu’à 15 h) ; les ventes des produits à deux cars vont sur ce car.
- **Livraisons** : un bon qui contient un produit à deux cars indique son **car**. Si les pains sont pris dans le stock de la boutique, ils sont retirés du restant de ce car. Le car se change aussi dans la carte « Livraisons du jour » de la saisie.

### Pains retournés par un client
Dans le bon de livraison (crayon **Modifier**), chaque ligne a un champ **Retournés par le client**. Les pains retournés sont **déduits du bon** : le client ne paie que les pains gardés (montant, relevé du mois, chiffre d’affaires). Ils reviennent dans le **restant** du produit (« dont N retournés ») et comptent comme **invendus** : indiquez ensuite s’ils sont jetés, donnés ou mis en sac.

### Clôture de la journée
En fin de journée, après avoir noté les invendus, la farine et compté la caisse :
1. Cliquez sur **Clôturer la journée** (en haut de la Saisie journalière, ou dans le bandeau « Journée non clôturée » du tableau de bord).
2. Le **récapitulatif** s’affiche : production et ventes, livraisons, invendus et pertes, farine, caisse comptée et **écart** avec les ventes boutique, dépenses et résultat du jour. Les oublis sont signalés en orange (invendus sans destination, farine non saisie, caisse non comptée, Wave non saisi, livraison encore « à livrer » ou à 0 FCFA…).
3. Ajoutez une note si besoin, puis **Valider et verrouiller la journée**.
4. Envoyez le **rapport WhatsApp** en un clic (voir ci-dessous).

Une journée clôturée est **verrouillée** : la production, les ventes (et la caisse « Vendre »), les invendus, la farine, les comptages de caisse, les dépenses et les livraisons de ce jour ne peuvent plus être modifiés. Seul le **règlement** d’une livraison (relevé encaissé) reste possible. Pour corriger une erreur, cliquez sur **Rouvrir** dans le bandeau bleu de la Saisie journalière : le **motif** (ex. « livraison oubliée ») et le **code PIN** sont demandés. Corrigez, puis clôturez à nouveau.

### Journal des modifications
- Chaque **clôture**, chaque **réouverture** (avec son motif et l’heure) et chaque **absence de livraison** déclarée sont inscrites au journal. Lors d’une nouvelle clôture après réouverture, le journal garde **les chiffres modifiés**, avant → après (ex. « Pains livrés : 0 → 130 », « Espèces comptées : 2 100 → 1 475 FCFA »).
- Le journal d’un jour s’affiche dans la Saisie journalière (**Journal de la journée**). Le bandeau d’une journée clôturée indique combien de fois elle a été rouverte. Le journal complet est dans **Paramètres › Journal des modifications**, avec un filtre par type.
- Le journal ne peut être **ni modifié ni effacé**, même par le serveur.

### Rapports WhatsApp
- **Destinataires** : dans **Paramètres → Rapports WhatsApp**, ajoutez le gérant, le propriétaire… (nom, rôle, numéro ; un numéro sénégalais à 9 chiffres reçoit l’indicatif 221).
- **Rapport du jour** : proposé après la clôture (et depuis le bandeau « Journée clôturée » du tableau de bord). La fenêtre s’ouvre sur le **document mis en page** (onglet **Document**) :
  - en-tête (logo, RAPPORT JOURNALIER, référence RJ-AAAAMMJJ), puis la journée, son statut (clôturée à quelle heure), la production ;
  - 4 indicateurs : **ventes du jour** (comparées à la veille), **encaissé** (espèces + Wave, avec l’écart de caisse, en rouge s’il manque de l’argent), **dépenses payées**, **résultat du jour** ;
  - **composition des ventes** (boutique, livraisons, revente, Wave, repas) et **caisse et production** (espèces, Wave, attendu, écart, farine, invendus) ;
  - **ventes par produit**, **livraisons du jour** (client, origine des pains, montant, payée ou à encaisser) et **dépenses du jour** avec leur part ;
  - encadré **À retenir** (écart de caisse, points à vérifier, note de clôture), **résultat du jour** et zones de signature.
  - **Télécharger le PDF** enregistre `rapport_jour_AAAA-MM-JJ.pdf` ; **Partager le PDF** l’envoie directement depuis un téléphone (sur ordinateur : téléchargement + ouverture de WhatsApp).
  - Onglet **Message WhatsApp** : texte organisé en sections (chiffres clés, ventes, produits, caisse, production, dépenses, à retenir). Un bouton par destinataire ouvre WhatsApp avec ce message déjà écrit : il suffit d’appuyer sur **Envoyer**. « Autre contact » permet de choisir un contact dans WhatsApp, « Copier » copie le texte.
- **Rapport du mois** : lien **Rapport du mois** dans la carte Bilan du tableau de bord ; à la clôture du dernier jour du mois ; et, au début du mois suivant, une alerte bleue « Rapport de … prêt » le rappelle jusqu’à ce qu’il soit envoyé. La fenêtre s’ouvre sur le **document mis en page** (onglet **Document**) :
  - en-tête de la boulangerie, référence `RAP-AAAAMM`, mois, jours d’activité et clôtures ;
  - quatre indicateurs : ventes du mois (comparées au mois précédent quand il existe), dépenses payées, **résultat** (en vert ou en rouge), pains vendus et écoulement ;
  - graphique des **ventes jour par jour** (le meilleur jour est mis en avant ; survolez une barre pour voir le montant) ;
  - composition des ventes (boutique, livraisons, revente, Wave, repas), caisse et production (espèces, Wave, total encaissé, versements, farine, invendus) ;
  - ventes par produit, **dépenses par poste** avec leur part, total payé et reste à acheter ;
  - encadré **À retenir** (points d’attention calculés automatiquement), résultat du mois et zones de signature.
  - **Télécharger le PDF** enregistre ce document (`rapport_AAAA-MM.pdf`) ; **Partager le PDF** l’envoie directement (sur téléphone) ou le télécharge et ouvre WhatsApp.
  - L’onglet **Message WhatsApp** montre le texte envoyé par les boutons des destinataires, organisé en sections (chiffres clés, ventes, produits, caisse, production, dépenses, à retenir).

## 8. Inventaire et export PDF
La section **Dépenses du mois** (page, aperçu et PDF) liste **toujours** toutes les dépenses payées du mois de la période choisie, **regroupées par jour**, du plus récent au plus ancien : une bande avec la date et la somme du jour, puis les achats. Le **total des dépenses du mois** est en bas. Elle s’affiche même en vue Jour ou Semaine. Son en-tête précise la part dépensée sur la période choisie et le **résultat de la période** (ventes de la période − dépenses de la période). Pour une période personnalisée sur plusieurs mois, tous les mois concernés sont listés.

La carte **Farine utilisée** donne les kilos de farine de la période (somme des jours saisis) de l’activité affichée ; en vue « Tout », le total avec le détail boulangerie / pâtisserie, avec l’équivalent en sacs de 50 kg pour une journée. La carte **Farine restante**, à côté, donne le stock de farine calculé en fin de période (poids entré + achats − farine utilisée). Les deux cartes figurent aussi dans l’aperçu et le PDF (deuxième rangée d’indicateurs, avec le Total en caisse) et dans le message WhatsApp.

En haut, à côté des indicateurs, la carte bleue **Total en caisse** reprend le dernier comptage de caisse du jour (saisi sur le tableau de bord). Sur une semaine ou un mois, elle additionne le dernier comptage de chaque jour. Elle figure aussi dans l’aperçu, le PDF et le message WhatsApp.
1. Choisissez la période : **Jour**, **Semaine** (lundi à dimanche), **Mois** ou **Dates personnalisées**.
2. Le bouton **Aperçu** montre le document tel qu'il sera exporté : en-tête de la boulangerie, référence, indicateurs, détail par produit, observations (anomalies de stock), total vendu et zones de signature.
   - Si des pains ont été **livrés**, une colonne **Livré** s’ajoute au détail par produit, un tableau **Calcul des lignes avec livraison** explique pour chaque produit livré comment sont obtenus le restant et le montant de la boutique, avec ses livraisons à part ([boutique] = pains pris dans le stock). Les livraisons sont ajoutées sous le total du tableau, et les **livraisons de la période** sont listées (n° de bon, client, pains, paiement, montant), avec le montant restant **à encaisser**.
   - Si des **abonnements** sont en cours sur la période, ils sont listés (abonné, pains pris sur pains payés, date de début, somme) avec leur total.
   - Si des **dépenses** ont été saisies sur la période, elles sont listées (article, quantité, somme) avec leur total, et le **résultat** (ventes − dépenses) s’ajoute à la synthèse.
   - Sans livraison, abonnement ni dépense sur la période, ces sections n’apparaissent pas.
3. Cliquez sur **Télécharger le PDF** (en haut de la page ou depuis l’aperçu) : le fichier `inventaire_AAAA-MM-JJ.pdf` (format A4) est enregistré.
4. Pour l’envoyer directement, cliquez sur **Envoyer sur WhatsApp** : sur téléphone, le menu de partage s’ouvre avec le PDF joint. Sinon, le PDF est téléchargé et WhatsApp s’ouvre avec un résumé ; joignez le fichier avec le trombone (📎 → Document).

## Statistiques

Menu **Statistiques** (sur téléphone : **Plus → Statistiques**). Tout est calculé à partir de vos saisies : rien de nouveau à noter.

- **Période** : 7 jours, 30 jours, ce mois, mois précédent, 3 mois ou dates libres. Chaque chiffre clé est comparé à la période précédente de même durée (flèche verte ou rouge).
- **Boulangerie / Pâtisserie / Tout** en haut de la page. Les dépenses et le résultat ne s'affichent que dans **Tout** (dépenses communes).
- **8 sections**, accessibles par le sommaire :
  1. Ventes (chiffre d'affaires par jour, origine de l'argent, jours de la semaine) ;
  2. Produits (part, classement, écoulement, conseils de production) ;
  3. Production et farine (rendement, jours de farine restants) ;
  4. Invendus et pertes ;
  5. Livraisons et clients ;
  6. Caisse (**Chronologie de la caisse** : total versé par le propriétaire, total emporté, dernière somme laissée, et le détail jour par jour depuis le 02/12/2026, du plus récent au plus ancien, quelle que soit la période choisie) ;
  7. Dépenses et résultat ;
  8. Boulangerie et Pâtisserie (quand la pâtisserie a des produits).
- **Graphiques** :
  - barres avec une **courbe** qui relie le sommet des barres ; le **pic** est mis en avant, la moyenne est en pointillé ;
  - camemberts et anneaux, avec les montants et pourcentages dans la légende.

  Passez la souris (ou le doigt) sur une barre ou une part pour voir le détail. Un jour sans activité n'a pas de barre et la courbe s'interrompt.
- **PDF** et **WhatsApp** : boutons en haut de la page.

## Prévision de production
- La page **Prévision de production** conseille, produit par produit, combien fabriquer **demain** (ou un autre jour à choisir).
- Calcul : moyenne des ventes en boutique des **mêmes jours de la semaine** (4 dernières semaines, les plus récentes comptent plus ; s’il y a peu d’historique, les 7 derniers jours de vente). Un jour où tout a été vendu (rupture) compte pour **+15 %** : la demande réelle était sans doute plus forte. On ajoute ensuite la **marge de sécurité** (aucune, +5 %, +10 % ou +15 %, mémorisée) et les **livraisons** du jour : bons déjà saisis, et livraisons habituelles pas encore saisies (ex. l’école, avec sa quantité habituelle).
- Colonnes : ventes attendues, **invendus habituels** (en orange au-dessus de 15 % : produisez un peu moins), livraisons prises dans le stock, quantité **pour la boutique**, livraisons **à part**, **total à produire**. Sous chaque produit, l’explication du calcul.
- **Farine nécessaire** : estimée d’après la farine notée ces 4 dernières semaines (kilos par pain observés × pains prévus, + la farine moyenne d’un jour de pâtisserie), comparée au stock de farine (« à acheter » en rouge, en kilos et en sacs).
- **Envoyer au boulanger** ouvre WhatsApp avec le plan de production ; **Copier** copie le texte.

## Stock des matières premières
- Page **Stock matières**. Commencez par un **inventaire** de chaque matière (ce que vous avez réellement) : c’est le point de départ.
- **Achat** : quantité et prix d’une unité. Pour la farine (et toute matière en kg), choisissez **En sacs** : nombre de sacs, poids d’un sac (50 kg par défaut) et prix d’un sac ; l’application entre les kilos en stock et calcule le prix du kg. La dépense créée est « commune » par défaut. La case **Ajouter aussi aux dépenses** crée la dépense correspondante (décochez-la si la dépense est déjà notée). Si le prix a changé, l’application propose de **mettre à jour le prix** de la matière (valeur du stock recalculée).
- **Perte** : casse, sac mouillé, produit périmé…
- **Farine** (matière cochée **« C’est la farine saisie chaque jour »**) : un **seul stock pour la boulangerie et la pâtisserie**. Chaque jour, on retire les kilos notés par la boulangerie et par la pâtisserie dans la Saisie journalière. Le **poids de farine** entré depuis la Saisie journalière (« Entrer / Corriger le stock ») compte comme un inventaire, avec l’écart par rapport au calcul.
- **Autres matières** (levure, sel, sucre…) : stock = dernier inventaire + achats − pertes. Faites un inventaire de temps en temps pour le recaler.
- **Matières premières** : bouton **Nouvelle matière** (nom, unité, prix d’une unité, seuil d’alerte) ; crayon pour modifier, corbeille pour supprimer (impossible si la matière a des mouvements).
- **Stock estimé** = dernier inventaire + achats − pertes − consommation. Le tableau montre aussi le **seuil d’alerte**, la consommation moyenne par jour (14 derniers jours), les **jours restants** et la valeur du stock. En dessous du seuil : « Stock bas » ; à zéro : « Rupture ». Le **tableau de bord** l’annonce (« Matières premières à racheter »).
- **Inventaire régulier** (par exemple chaque semaine) : l’application affiche l’**écart** entre la quantité comptée et le stock estimé, en kilos et en FCFA. Un écart négatif = matière manquante (gaspillage, perte non notée…). Le total des écarts du mois est en haut de la page.
- Une matière qui a des mouvements ne peut pas être supprimée (historique conservé). Supprimer un achat supprime aussi la dépense créée avec lui.

## 9. Règles de calcul
- Stock restant = boutique − vendu − pains livrés **pris dans le stock de la boutique**
- Les livraisons **produits à part** (commandées la veille et préparées en plus) ne sortent pas de ce stock
- Montant vendu = nombre vendu × prix au moment de la vente
- Montant livré = quantité livrée × prix indiqué sur le bon
- Total vendu = ventes au comptoir + livraisons effectuées, pour tous les produits
- Reste à encaisser = montant des livraisons livrées mais pas encore réglées (paiement en fin de mois)

## Sauvegardes automatiques
- Chaque jour, à la première ouverture après la synchronisation avec le serveur, une **copie complète** des données est gardée **sur l’appareil** (en dehors du serveur en ligne). Les 30 dernières copies quotidiennes sont conservées.
- **Paramètres › Sauvegardes automatiques** : liste des copies (date, contenu, taille), **Télécharger** (fichier JSON) et **Restaurer** en un clic. Avant chaque restauration, une copie « avant restauration » des données actuelles est faite : on peut revenir en arrière.
- **Faire une copie maintenant** : copie immédiate (avant une grosse correction, par exemple).
- **Sur ordinateur (Chrome ou Edge)** : **Choisir un dossier**. Un fichier `sauvegarde_boulangerie_AAAA-MM-JJ.json` y est écrit automatiquement chaque jour. Choisissez un dossier **OneDrive** ou **Google Drive** : la sauvegarde part aussi dans le cloud. Le navigateur peut redemander l’autorisation à l’ouverture : cliquez alors sur **Autoriser**.
- Les copies sont propres à chaque appareil : ouvrez l’application au moins une fois par jour sur l’ordinateur qui garde les sauvegardes.

## 10. Serveur, base de données et sauvegarde
Les données sont enregistrées dans la **base MySQL** (Laragon) par l'API du dossier `api/`. Une copie complète reste aussi dans le navigateur.

**Démarrer chaque jour**
1. Ouvrez Laragon et cliquez sur **Démarrer tout** (MySQL).
2. Dans le dossier `api/`, lancez `npm run start:dev`.
3. Dans le dossier `boulangerie/`, lancez `npm run dev`, puis ouvrez http://localhost:5173.

**Où en est l'enregistrement ?** En bas de la barre latérale :
- **Synchronisé avec le serveur à 16:48** : tout est dans MySQL.
- **Hors ligne · enregistré sur cet appareil** : l'API ou MySQL est arrêté. Vous pouvez continuer à travailler : les modifications « en attente » partent automatiquement dès que le serveur revient.

**Paramètres → Serveur et base de données**
- **Vérifier le serveur** affiche ce que contient la base : nombre de jours de saisie, de produits, de dépenses, de livraisons, et derniers jours enregistrés.
- **Envoyer mes données au serveur** envoie tout le contenu de cet appareil vers la base. C'est une fusion : rien n'est supprimé sur le serveur, et vous pouvez le refaire sans créer de doublon.

**Sécurités**
- Au premier lancement avec le serveur, les données du navigateur y sont envoyées automatiquement.
- Si le navigateur contient un jour ou un élément absent du serveur, il est ajouté au serveur avant toute mise à jour : rien n'est perdu.

**Sauvegarde**
- Dans **Paramètres**, **Exporter** télécharge une copie (fichier JSON) ; faites-le régulièrement.
- **Restaurer** recharge une copie. Elle est aussi envoyée au serveur.
- Le dossier `sauvegardes/` contient la copie de récupération du 04/12/2026, avec les journées du 02/12 et du 03/12.
