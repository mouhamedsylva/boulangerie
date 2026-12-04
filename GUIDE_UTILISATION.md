# Mini guide d'utilisation – Gestion des inventaires

## 1. Premier lancement
1. Ouvrez l'application. Elle vous demande de **créer un code PIN** (4 à 6 chiffres), puis de le confirmer.
2. Ce code sera demandé à chaque ouverture. Le bouton **Verrouiller** (menu de gauche, ou cadenas en haut sur téléphone ; les pages Abonnements, Produits et Paramètres sont dans le bouton **Plus** de la barre du bas) verrouille l'application.
3. Dans **Paramètres**, indiquez le **nom de la boulangerie**, et si vous le souhaitez son **adresse** et son **téléphone** : ils apparaissent en en-tête de l’inventaire PDF.

### Boulangerie et Pâtisserie
La boulangerie et la pâtisserie sont **deux activités séparées**. En haut du Tableau de bord, de la Saisie journalière et de l’Inventaire, le sélecteur **Boulangerie | Pâtisserie | Tout** choisit les chiffres affichés. Le choix est mémorisé.
- **Boulangerie** ou **Pâtisserie** : seuls les produits, les ventes, la caisse et l’inventaire de cette activité sont affichés.
- **Tout** : le total général, avec la part de chaque activité, puis les **dépenses**, qui sont **communes**, et le **résultat** (ventes − dépenses).
- Chaque activité a **sa propre caisse**. En vue Tout, choisissez la caisse avant d’enregistrer un comptage.
- La farine et les repas du personnel relèvent de la boulangerie.
- Les livraisons, les dépenses et les abonnements restent communs.
- La **clôture de la journée** et les **rapports WhatsApp** portent sur les deux activités, avec les ventes et la caisse de chacune.

## 2. Tableau de bord
Page d'accueil : chiffre d'affaires du jour (comparé à la veille), pains vendus, stock restant, chiffre d'affaires du mois, graphique des 7 derniers jours et ventes par produit. Une carte **Bilan du mois** indique les ventes, les dépenses et le résultat (ventes − dépenses). Les alertes de stock y apparaissent, ainsi que les messages d’abonnement : **abonnement terminé** (rouge) et **abonnement bientôt terminé** (orange, 3 jours ou moins). Les **livraisons à faire aujourd’hui** (bleu) et les **livraisons en retard** (rouge) y sont aussi signalées.

**Changer de jour** : en haut à droite, les flèches ‹ › et le calendrier permettent d’afficher un autre jour (par exemple hier). Les chiffres du jour, le total de caisse, le graphique (7 jours jusqu’au jour choisi), les ventes par produit et le mois du jour choisi s’adaptent. Le bouton **Aujourd’hui** revient au jour en cours. On ne peut pas remonter avant le **02/12/2026**, premier jour d’activité (de même dans la Saisie journalière). Les alertes (abonnements, livraisons) restent toujours celles d’aujourd’hui.

**Vendre (caisse)** : le bouton **Vendre** ouvre la caisse.
- Touchez un produit pour l’ajouter au ticket (chaque toucher ajoute 1). Ajustez avec − / + ou tapez la quantité ; la corbeille retire la ligne. Le stock restant du jour s’affiche sur chaque produit (« Stock dépassé » en rouge).
- Choisissez le paiement : **Espèces**, **Wave** ou **Orange Money**. En espèces, indiquez le montant reçu (ou un montant rapide) : la **monnaie à rendre** s’affiche.
- **Encaisser** enregistre un ticket numéroté (T-AAAAMMJJ-001…) et ajoute les quantités à la colonne **Vendu** de la saisie du jour : inventaire, tableau de bord et PDF sont mis à jour.
- **Tickets du jour** liste les ventes encaissées ; **Annuler** un ticket retire ses quantités des ventes du jour.
- Sur téléphone, la caisse occupe tout l’écran : produits d’abord, puis **Payer →** pour voir le ticket.

**Total de caisse** : sous le bilan du mois, notez l’argent présent dans la caisse en ce moment (montant compté + note facultative, ex. « fin de matinée »), puis **Enregistrer**. Vous pouvez compter plusieurs fois par jour : le dernier comptage s’affiche en grand avec son heure, à côté des **ventes du jour** (table de vente, hors livraisons) et de la **différence** entre les deux. La liste des comptages du jour permet d’en supprimer un saisi par erreur.

## 3. Livraisons
- **Nouvelle livraison** : client (les clients déjà livrés sont proposés, avec leur téléphone et leur lieu), téléphone, lieu, date, heure prévue, livreur, puis les pains (produit, quantité, prix). Le prix proposé est celui du catalogue ; il peut être modifié pour un tarif client. Une note est possible.
- Chaque livraison reçoit un **numéro de bon** unique : `LIV-AAAAMMJJ-001`, `-002`…
- Statuts : *À livrer* → **Livrée** (bouton « Livrée »). Une livraison non livrée après sa date passe *En retard*.
- **Livraison avec un montant** : dès que le bon indique une somme (prix × quantité supérieur à 0), la livraison est considérée **payée** à la livraison. Elle n’apparaît jamais « À encaisser » et son montant compte directement dans les ventes et l’inventaire.
- **Paiement en fin de mois** : les livraisons livrées **sans montant** (0 FCFA) restent *Fin de mois* jusqu’au règlement. L’onglet **Relevés du mois** regroupe, pour chaque client, les livraisons du mois choisi : nombre, pains, total, reste à régler et statut (*À encaisser*, *Partiellement réglé*, *Réglé*).
  - L’œil ouvre le **relevé du client** ; **Envoyer le relevé** l’envoie sur WhatsApp au numéro du client (détail daté de chaque bon et montant à régler).
  - **Encaisser** marque toutes les livraisons du client pour ce mois comme payées, et l’historique de chaque bon le note.
  - Un paiement exceptionnel d’un seul bon reste possible depuis le bon (« Payée à part »).
- Au début du mois suivant, le **tableau de bord** rappelle les relevés non réglés (bouton **Relevés**).
- L’œil ouvre le **bon de livraison** : détail des pains, montant et **historique horodaté** de chaque action (création, modification, livraison, paiement, annulation).
- Pour la traçabilité, une livraison ne se supprime pas : on l’**annule** (avec un motif). Seule une livraison annulée peut ensuite être supprimée.
- Onglets : **Jour**, **À livrer** (toutes les livraisons en attente), **Relevés du mois** et **Historique** ; recherche par client, lieu ou n° de bon.
- Les livraisons sont **comptées à part** du stock de la table de vente (commandes fixées la veille). Seules les livraisons **livrées** comptent dans le chiffre d’affaires.

## 4. Dépenses
- Choisissez le mois avec les flèches (mois en cours par défaut).
- **Nouvelle dépense** : article (farine, améliorant, sel, sucre, levure, gaz…), somme en FCFA, date et quantité facultative (ex. « 2 sacs de 50 kg »). Cliquez sur une pastille pour choisir un article courant ; les articles déjà saisis sont proposés automatiquement.
- **Enregistrer et ajouter** permet de saisir plusieurs achats à la suite.
- Indicateurs du mois : total des dépenses (comparé au mois précédent), ventes, **résultat** (bénéfice ou déficit) et nombre d’achats.
- **Répartition par article** : la part de chaque article dans les dépenses du mois.
- Crayon pour modifier, corbeille pour supprimer.
- **Télécharger le PDF** : rapport A4 du mois affiché (fichier `depenses_AAAA-MM.pdf`) avec le total des dépenses mis en avant, le détail des achats regroupé par jour avec sous-totaux et les zones de signature.

## 5. Abonnements
- **Nouvel abonnement** : nom complet de l’abonné, somme (FCFA), durée (en jours, semaines ou mois) et date de début. Le dernier jour couvert s’affiche avant validation.
- La colonne **Jours restants** diminue automatiquement chaque jour. Statuts : *En cours*, *Bientôt terminé* (3 jours ou moins), *À venir*, *Terminé*, *Archivé*.
- **Renouveler** (flèches circulaires) : ajoute une nouvelle période de même durée, à la suite de la période en cours, ou à partir d’aujourd’hui si l’abonnement est terminé.
- **Archiver** (boîte) : range un abonnement terminé que vous ne renouvelez pas ; il n’apparaît plus dans le tableau de bord.
- **Modifier** (crayon) ou **Supprimer** (corbeille) un abonnement.

## 6. Produits
- Les produits s’affichent en **cartes** : photo, nom, catégorie, prix et ventes du mois. Recherche par nom ou catégorie, filtres Tous / Actifs / Désactivés.
- **Ajouter** : bouton « Nouveau produit », puis nom, prix unitaire en FCFA, catégorie (Pain, Viennoiserie, Pâtisserie, Autre) et **activité** (Boulangerie ou Pâtisserie). Les catégories Pâtisserie et Viennoiserie proposent l’activité Pâtisserie. Un filtre Boulangerie / Pâtisserie / Toutes est disponible au-dessus des cartes.
- **Photo** : en mode **Auto**, la photo est trouvée d’après le nom (« long » → pain-long.png, « court » → pain-court.png, « gassama » → pain-gassama.png, images du dossier public/). On peut aussi choisir une image, **importer une photo** (téléphone ou ordinateur, réduite automatiquement) ou choisir **Aucune**.
- **Modifier** : icône crayon sur la ligne du produit. Changer un prix **ne modifie pas les ventes déjà enregistrées**.
- **Désactiver** : icône marche/arrêt. Le produit n'apparaît plus dans la saisie, mais son historique est conservé. « Réactiver » le remet en service.

## 7. Saisie journalière
1. Choisissez la date (aujourd'hui par défaut ; flèches pour passer d'un jour à l'autre).
2. Pour chaque pain, saisissez **Fabriqué** et **Vendu** (ventes au comptoir).
3. Les pains livrés ce jour-là s’affichent dans la colonne **Livré** (lecture seule, alimentée par la page Livraisons) ; ils ne sont pas déduits du stock de la table.
4. Le stock restant et le montant se calculent automatiquement.
5. Si les ventes dépassent la quantité fabriquée, un **avertissement orange** s'affiche : vérifiez vos chiffres.
6. Le bouton **Reprendre la production de la veille** pré-remplit les quantités fabriquées.
7. **Farine** : deux champs, en kilos (virgule acceptée, ex. 37,5), avec l’équivalent en sacs de 50 kg à côté :
   - **Farine utilisée** : les kilos utilisés dans la journée ;
   - **Farine restante** : les kilos qui restent en stock. Tant qu’elle n’est pas saisie, le stock restant de la veille est rappelé.

   Chaque champ peut être rempli seul. Videz un champ pour retirer sa saisie.
8. **Repas du personnel** (facultatif) : notez la somme prise pour le **petit-déjeuner** et pour le **déjeuner** du personnel, en FCFA. Laissez vide s’il n’y a rien. Le total est **retiré de la vente totale de pain** du jour : chiffre d’affaires, « Total vendu » de l’inventaire et du PDF, bilan du mois, rapports WhatsApp et argent attendu en caisse. Le détail par produit reste le montant vendu avant déduction ; la ligne « Repas du personnel » apparaît dans la synthèse.
9. **Invendus et pertes** (sous le tableau, dès qu’il reste des pains) : pour chaque produit, indiquez ce que deviennent les pains restants : **Jetés**, **Donnés**, **Revendus demain** (avec le **prix de revente** réduit ; vide = prix normal) et **Transformés** (chapelure, pain perdu…). La colonne **Sans destination** montre ce qui n’est pas encore renseigné. Les **pertes** = (jetés + donnés) × prix du pain. Les pains revendus comptent dans le chiffre d’affaires **du lendemain** (et dans la caisse attendue ce jour-là).

Tout est **enregistré automatiquement** : il n'y a pas de bouton « Enregistrer ».

### Clôture de la journée
En fin de journée, après avoir noté les invendus, la farine et compté la caisse :
1. Cliquez sur **Clôturer la journée** (en haut de la Saisie journalière, ou dans le bandeau « Journée non clôturée » du tableau de bord).
2. Le **récapitulatif** s’affiche : production et ventes, livraisons, invendus et pertes, farine, caisse comptée et **écart** avec les ventes boutique, dépenses et résultat du jour. Les oublis sont signalés en orange (invendus sans destination, farine non saisie, caisse non comptée, livraison encore « à livrer » ou à 0 FCFA…).
3. Ajoutez une note si besoin, puis **Valider et verrouiller la journée**.
4. Envoyez le **rapport WhatsApp** en un clic (voir ci-dessous).

Une journée clôturée est **verrouillée** : la production, les ventes (et la caisse « Vendre »), les invendus, la farine, les comptages de caisse, les dépenses et les livraisons de ce jour ne peuvent plus être modifiés. Seul le **règlement** d’une livraison (relevé encaissé) reste possible. Pour corriger une erreur, cliquez sur **Rouvrir** dans le bandeau bleu de la Saisie journalière (le **code PIN** est demandé s’il est défini), corrigez, puis clôturez à nouveau.

### Rapports WhatsApp
- **Destinataires** : dans **Paramètres → Rapports WhatsApp**, ajoutez le gérant, le propriétaire… (nom, rôle, numéro ; un numéro sénégalais à 9 chiffres reçoit l’indicatif 221).
- **Rapport du jour** : proposé après la clôture (et depuis le bandeau « Journée clôturée » du tableau de bord). Un bouton par destinataire ouvre WhatsApp avec le message déjà écrit : il suffit d’appuyer sur **Envoyer**. « Autre contact » permet de choisir un contact dans WhatsApp, « Copier » copie le texte.
- **Rapport du mois** : lien **Rapport du mois** dans la carte Bilan du tableau de bord ; à la clôture du dernier jour du mois ; et, au début du mois suivant, une alerte bleue « Rapport de … prêt » le rappelle jusqu’à ce qu’il soit envoyé. Il reprend ventes (boutique, livraisons, revente), meilleur jour, caisse, farine, invendus et pertes, principales dépenses et résultat.

## 8. Inventaire et export PDF
La carte **Farine utilisée** donne les kilos de farine de la période (somme des jours saisis), avec l’équivalent en sacs de 50 kg pour une journée. La carte **Farine restante**, à côté, donne les kilos qui restent en stock au dernier jour saisi de la période (la date est précisée si ce n’est pas le dernier jour). Les deux cartes figurent aussi dans l’aperçu et le PDF (deuxième rangée d’indicateurs, avec le Total en caisse) et dans le message WhatsApp.

En haut, à côté des indicateurs, la carte bleue **Total en caisse** reprend le dernier comptage de caisse du jour (saisi sur le tableau de bord). Sur une semaine ou un mois, elle additionne le dernier comptage de chaque jour. Elle figure aussi dans l’aperçu, le PDF et le message WhatsApp.
1. Choisissez la période : **Jour**, **Semaine** (lundi à dimanche), **Mois** ou **Dates personnalisées**.
2. Le bouton **Aperçu** montre le document tel qu'il sera exporté : en-tête de la boulangerie, référence, indicateurs, détail par produit, observations (anomalies de stock), total vendu et zones de signature.
   - Si des pains ont été **livrés**, une colonne **Livré** s’ajoute au détail par produit et les **livraisons de la période** sont listées (n° de bon, client, pains, paiement, montant), avec le montant restant **à encaisser**.
   - Si des **abonnements** sont en cours sur la période, ils sont listés (abonné, durée, période couverte, somme) avec leur total.
   - Si des **dépenses** ont été saisies sur la période, elles sont listées (article, quantité, somme) avec leur total, et le **résultat** (ventes − dépenses) s’ajoute à la synthèse.
   - Sans livraison, abonnement ni dépense sur la période, ces sections n’apparaissent pas.
3. Cliquez sur **Télécharger le PDF** (en haut de la page ou depuis l’aperçu) : le fichier `inventaire_AAAA-MM-JJ.pdf` (format A4) est enregistré.
4. Pour l’envoyer directement, cliquez sur **Envoyer sur WhatsApp** : sur téléphone, le menu de partage s’ouvre avec le PDF joint. Sinon, le PDF est téléchargé et WhatsApp s’ouvre avec un résumé ; joignez le fichier avec le trombone (📎 → Document).

## 9. Règles de calcul
- Stock restant = fabriqué − vendu (pains de la table de vente)
- Les livraisons sont commandées la veille et préparées à part : elles **ne sortent pas** de ce stock
- Montant vendu = nombre vendu × prix au moment de la vente
- Montant livré = quantité livrée × prix indiqué sur le bon
- Total vendu = ventes au comptoir + livraisons effectuées, pour tous les produits
- Reste à encaisser = montant des livraisons livrées mais pas encore réglées (paiement en fin de mois)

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
