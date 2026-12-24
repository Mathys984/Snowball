❄️ Snowball

Quelqu'un t'a caché un message sous la neige. Souffle dans le micro ou gratte l'écran pour le découvrir, puis fais grossir la boule de neige en l'envoyant à quelqu'un d'autre.

👉 Essayer : https://mathys984.github.io/Snowball/

Fonctionnalités
Souffler dans le micro pour faire s'envoler la neige (Web Audio API)
Gratter la neige du doigt ou à la souris (Canvas 2D, Pointer Events)
Un lien personnalisé : le prénom de la personne qui reçoit, celui de la personne qui envoie, et un compteur qui grandit à chaque partage
Partager par le menu du téléphone (WhatsApp, SMS…), ou copier le lien sur ordinateur
Animations : page de chargement, neige qui tombe, rafale de flocons à l'ouverture du message
Sécurité et vie privée
CSP stricte : aucun script ni style intégré au HTML, tout vient du site lui-même
Prénoms affichés avec textContent : un lien piégé ne peut pas exécuter de code
Micro : le son est analysé en direct dans le navigateur, rien n'est enregistré ni envoyé, et le micro est libéré dès la fin
Police hébergée sur le site : aucune requête vers un service extérieur
Accessibilité : les animations s'arrêtent si l'appareil demande de réduire les mouvements
Limite connue : le compteur voyage dans le lien, n'importe qui peut donc le modifier à la main
Technologies

HTML, CSS et JavaScript, sans framework · Canvas 2D · Web Audio API · Web Share API · déploiement avec GitHub Actions et GitHub Pages

Lancer le projet sur son ordinateur
Cloner le dépôt : git clone https://github.com/Mathys984/Snowball.git
Ouvrir le dossier public/ avec l'extension Live Server de VS Code
Ajouter ?pour=Michou&de=Mathys à la fin de l'adresse pour tester les prénoms

Le micro et le partage ne fonctionnent qu'en https ou sur localhost.

Structure
public/                 le site publié
├── index.html
├── style.css
├── animations.css
├── script.js
├── images/
└── fonts/              la police Poppins et sa licence
.github/workflows/      la publication automatique sur GitHub Pages
Réalisation

Conçu (maquette Figma) et développé par Noumsi Mathys, élève-ingénieur à l'UCAC-ICAM, avec l'aide de Claude pour la détection du souffle et les animations.

Mon profil LinkedIn

Crédits

Police Poppins, sous licence SIL Open Font License 1.1.