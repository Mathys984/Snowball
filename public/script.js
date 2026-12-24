// =====================================================
// 1. Les prénoms passés dans l'adresse
// =====================================================
const params = new URLSearchParams(window.location.search);

const pour = (params.get("pour") ?? "").trim().slice(0, 30);
if (pour !== "") {
    document.querySelectorAll(".pour").forEach((element) => {
        element.textContent = pour;
    });
}

const de = (params.get("de") ?? "").trim().slice(0, 30);
if (de !== "") {
    document.querySelectorAll(".de").forEach((element) => {
        element.textContent = de;
    });
}

// =====================================================
// 2. Les écrans et les boutons
// =====================================================

// Affiche l'écran dont on donne l'id, et cache tous les autres
function afficherEcran(id) {
    document.querySelectorAll("section").forEach((section) => {
        section.hidden = section.id !== id;
    });
    // Le message apparaît : une rafale de flocons pour fêter ça
    if (id === "message") {
        lancerRafale();
    }
}

// Affiche l'écran de grattage, recouvert de neige
function passerAuGrattage() {
    afficherEcran("grattage");
    preparerNeige(canvas);
}

document.querySelector("#btn-micro").addEventListener("click", demarrerSouffle);
document.querySelector("#btn-gratter").addEventListener("click", passerAuGrattage);
document.querySelector("#btn-reessayer").addEventListener("click", demarrerSouffle);

// « Plutôt gratter » sur l'écran du souffle
// (le ?. évite une erreur si ce bouton n'existe pas dans le HTML)
document.querySelector("#btn-plutot-gratter")?.addEventListener("click", () => {
    arreterMicro();
    passerAuGrattage();
});

// =====================================================
// 3. La neige (pour les deux écrans)
// =====================================================

// Recouvre de neige le canvas qu'on lui donne
function preparerNeige(leCanvas) {
    const leCtx = leCanvas.getContext("2d");
    const rect = leCanvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    leCanvas.width = rect.width * ratio;
    leCanvas.height = rect.height * ratio;
    leCtx.scale(ratio, ratio);
    leCtx.fillStyle = "#E8EEF5";
    leCtx.fillRect(0, 0, rect.width, rect.height);
}

// =====================================================
// 4. Le grattage
// =====================================================
const canvas = document.querySelector("#neige-grattage");
const ctx = canvas.getContext("2d", { willReadFrequently: true });

let gratte = false;
let dernierX = 0;
let dernierY = 0;

// Le doigt se pose : on efface un rond de neige
canvas.addEventListener("pointerdown", (event) => {
    gratte = true;
    dernierX = event.offsetX;
    dernierY = event.offsetY;
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(dernierX, dernierY, 20, 0, Math.PI * 2);
    ctx.fill();
});

// Le doigt bouge : on efface un trait depuis le dernier point
canvas.addEventListener("pointermove", (event) => {
    if (!gratte) return;
    ctx.lineWidth = 40;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(dernierX, dernierY);
    ctx.lineTo(event.offsetX, event.offsetY);
    ctx.stroke();
    dernierX = event.offsetX;
    dernierY = event.offsetY;
});

// Le doigt se lève : assez de neige enlevée ? On montre le message
canvas.addEventListener("pointerup", () => {
    gratte = false;
    if (neigeEnlevee() > 50) {
        afficherEcran("message");
    }
});

canvas.addEventListener("pointerleave", () => {
    gratte = false;
});

// Pourcentage de neige déjà enlevée
function neigeEnlevee() {
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let transparents = 0;
    let total = 0;
    // pixels = [rouge, vert, bleu, opacité, rouge, vert, bleu, opacité, …]
    for (let i = 3; i < pixels.length; i += 40) {
        total++;
        if (pixels[i] === 0) {
            transparents++;
        }
    }
    return (transparents / total) * 100;
}

// =====================================================
// 5. Le souffle (micro)
// =====================================================
const canvasSouffle = document.querySelector("#neige-souffle");
const ctxSouffle = canvasSouffle.getContext("2d");
const jauge = document.querySelector("#jauge");

const SEUIL = 0.05;   // volume à partir duquel un son compte comme un souffle (entre 0 et 1)
const VITESSE = 40;   // points de jauge gagnés par seconde quand on souffle fort

let micro = null;       // le son qui arrive du micro
let audio = null;       // le moteur audio du navigateur
let enEcoute = false;   // la boucle d'écoute tourne-t-elle ?

async function demarrerSouffle() {
    if (audio) return;  // déjà en cours (double clic)

    // Navigateur sans accès au micro (trop ancien, ou page non sécurisée)
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        passerAuGrattage();
        return;
    }

    // Le moteur audio doit être créé pendant le clic : les navigateurs l'exigent
    audio = new AudioContext();
    audio.resume();

    try {
        // Demande le micro, sans les filtres qui supprimeraient le bruit du souffle
        micro = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        });
    } catch (erreur) {
        // Micro refusé, ou absent : on passe au grattage
        arreterMicro();
        passerAuGrattage();
        return;
    }

    afficherEcran("souffle");
    preparerNeige(canvasSouffle);
    jauge.value = 0;

    // Le micro passe dans un analyseur, puis dans un volume à zéro :
    // on écoute sans rien renvoyer dans le haut-parleur
    const source = audio.createMediaStreamSource(micro);
    const analyseur = audio.createAnalyser();
    analyseur.fftSize = 1024;
    const muet = audio.createGain();
    muet.gain.value = 0;
    source.connect(analyseur);
    analyseur.connect(muet);
    muet.connect(audio.destination);

    const echantillons = new Float32Array(analyseur.fftSize);
    let progression = 0;
    let avant = performance.now();
    enEcoute = true;

    // Tourne à chaque image, environ 60 fois par seconde
    function ecouter(maintenant) {
        if (!enEcoute) return;
        const dt = Math.min((maintenant - avant) / 1000, 0.1);  // secondes écoulées
        avant = maintenant;

        // Volume du son : moyenne quadratique des échantillons
        analyseur.getFloatTimeDomainData(echantillons);
        let somme = 0;
        for (const e of echantillons) {
            somme += e * e;
        }
        const volume = Math.sqrt(somme / echantillons.length);

        // Force du souffle : 0 sous le seuil, 1 pour un souffle franc
        const force = Math.min(Math.max((volume - SEUIL) / 0.25, 0), 1);
        if (force > 0) {
            souffler(force);
            progression = Math.min(progression + force * VITESSE * dt, 100);
            jauge.value = progression;
        }

        if (progression >= 100) {
            arreterMicro();
            afficherEcran("message");
            return;
        }
        requestAnimationFrame(ecouter);
    }
    requestAnimationFrame(ecouter);
}

// Fait s'envoler quelques paquets de neige, au hasard
function souffler(force) {
    const rect = canvasSouffle.getBoundingClientRect();
    ctxSouffle.globalCompositeOperation = "destination-out";
    const nombre = 1 + Math.round(force * 3);
    for (let i = 0; i < nombre; i++) {
        const x = Math.random() * rect.width;
        const y = Math.random() * rect.height;
        const rayon = 12 + force * 25;
        // Un rond aux bords flous : le centre s'efface, les bords à moitié
        const degrade = ctxSouffle.createRadialGradient(x, y, 0, x, y, rayon);
        degrade.addColorStop(0, "rgba(0, 0, 0, 1)");
        degrade.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctxSouffle.fillStyle = degrade;
        ctxSouffle.beginPath();
        ctxSouffle.arc(x, y, rayon, 0, Math.PI * 2);
        ctxSouffle.fill();
    }
}

// Rend le micro : le voyant du micro s'éteint
function arreterMicro() {
    enEcoute = false;
    if (micro) {
        micro.getTracks().forEach((piste) => piste.stop());
        micro = null;
    }
    if (audio) {
        audio.close();
        audio = null;
    }
}

// =====================================================
// 6. Le compteur
// =====================================================
// Nombre de personnes qui ont reçu la neige avant toi (0 si l'adresse n'en dit rien)
let n = parseInt(params.get("n"), 10);
if (isNaN(n) || n < 0) {
    n = 0;
}

const compteur = document.querySelector("#compteur");
if (n === 0) {
    compteur.textContent = "Tu es la première personne à recevoir cette neige";
} else if (n === 1) {
    compteur.textContent = "Déjà 1 personne a reçu cette neige avant toi";
} else {
    compteur.textContent = `Déjà ${n} personnes ont reçu cette neige avant toi`;
}

// =====================================================
// 7. Le partage
// =====================================================
const formulaire = document.querySelector("#form-partage");
const bouton = formulaire.querySelector("button");

formulaire.addEventListener("submit", (event) => {
    event.preventDefault();  // sans ça, envoyer le formulaire rechargerait la page

    // Prénom de la personne suivante
    const suivant = document.querySelector("#prenom").value.trim().slice(0, 30);
    if (suivant === "") return;

    // Nouvelle adresse : la même page, avec de nouveaux paramètres
    const lien = new URL(window.location.href);
    lien.search = "";
    lien.searchParams.set("pour", suivant);
    if (pour !== "") {
        lien.searchParams.set("de", pour);
    }
    lien.searchParams.set("n", n + 1);

    // Partager : menu de partage du téléphone, sinon copie du lien
    if (navigator.share) {
        navigator.share({
            title: "Snowball",
            text: `${suivant}, quelqu'un t'a caché un message sous la neige ❄️`,
            url: lien.href,
        })
            .then(() => {
                bouton.textContent = "Neige envoyée ! Envoie-la à quelqu'un d'autre";
                rebondir(bouton);
            })
            .catch(() => {});
    } else if (navigator.clipboard) {
        navigator.clipboard.writeText(lien.href)
            .then(() => {
                bouton.textContent = "Lien copié ! Colle-le dans WhatsApp";
                rebondir(bouton);
            })
            .catch(() => {
                window.prompt("Copie ce lien et envoie-le :", lien.href);
            });
    } else {
        window.prompt("Copie ce lien et envoie-le :", lien.href);
    }
});

// =====================================================
// 8. Les animations
// =====================================================

// Si la personne a demandé à son appareil de réduire les animations, on la respecte
const mouvementReduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// --- La page de chargement ---
// Elle reste au moins 0,9 seconde pour ne pas clignoter, puis s'efface
window.addEventListener("load", () => {
    const attente = Math.max(0, 900 - performance.now());
    setTimeout(() => {
        document.querySelector("#chargement")?.classList.add("fini");
        document.body.classList.add("pret");  // déclenche l'entrée de l'écran d'accueil
    }, attente);
});

// --- Faire rebondir un bouton (relance l'animation à chaque fois) ---
function rebondir(element) {
    element.classList.remove("succes");
    void element.offsetWidth;  // oblige le navigateur à oublier l'ancienne animation
    element.classList.add("succes");
}

// --- La neige qui tombe et la rafale de fête, dessinées dans #flocons ---
const ciel = document.querySelector("#flocons");
const ctxCiel = ciel.getContext("2d");
let largeurCiel = 0;
let hauteurCiel = 0;
const flocons = [];   // la neige qui tombe en continu
let rafale = [];      // les flocons lancés quand le message apparaît

// Ajuste le canvas à la taille de l'écran
function dimensionnerCiel() {
    const rect = ciel.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);  // 2 suffit pour de petits flocons
    largeurCiel = rect.width;
    hauteurCiel = rect.height;
    ciel.width = largeurCiel * ratio;
    ciel.height = hauteurCiel * ratio;
    ctxCiel.setTransform(ratio, 0, 0, ratio, 0, 0);
}

// Crée un flocon : n'importe où au départ, puis en haut de l'écran
function nouveauFlocon(nImporteOu) {
    return {
        x: Math.random() * largeurCiel,
        y: nImporteOu ? Math.random() * hauteurCiel : -10,
        rayon: 1 + Math.random() * 2.5,
        vitesse: 25 + Math.random() * 45,          // pixels par seconde
        phase: Math.random() * Math.PI * 2,        // où il en est de son balancement
        balancement: 0.6 + Math.random() * 0.8,    // vitesse du balancement
        opacite: 0.5 + Math.random() * 0.45,
    };
}

// Lance une rafale de flocons dorés et blancs depuis le flocon du message
function lancerRafale() {
    if (mouvementReduit) return;
    const zone = document.querySelector("#message > img").getBoundingClientRect();
    const centreX = zone.left + zone.width / 2;
    const centreY = zone.top + zone.height / 2;
    for (let i = 0; i < 40; i++) {
        const angle = Math.random() * Math.PI * 2;
        const elan = 120 + Math.random() * 220;
        const vie = 1.4 + Math.random();
        rafale.push({
            x: centreX,
            y: centreY,
            vx: Math.cos(angle) * elan,
            vy: Math.sin(angle) * elan - 120,      // un peu vers le haut
            rayon: 2 + Math.random() * 2.5,
            couleur: i % 2 === 0 ? "#F6C744" : "#FFFFFF",
            vie: vie,
            vieMax: vie,
        });
    }
}

// Dessine une image de neige, environ 60 fois par seconde
let avantCiel = performance.now();
function animerCiel(maintenant) {
    const dt = Math.min((maintenant - avantCiel) / 1000, 0.05);  // secondes écoulées
    avantCiel = maintenant;
    ctxCiel.clearRect(0, 0, largeurCiel, hauteurCiel);

    // La neige qui tombe en se balançant
    for (let i = 0; i < flocons.length; i++) {
        const f = flocons[i];
        f.y += f.vitesse * dt;
        f.phase += f.balancement * dt;
        if (f.y > hauteurCiel + 10) {
            flocons[i] = nouveauFlocon(false);  // sorti en bas : un nouveau part d'en haut
            continue;
        }
        ctxCiel.globalAlpha = f.opacite;
        ctxCiel.fillStyle = "#FFFFFF";
        ctxCiel.beginPath();
        ctxCiel.arc(f.x + Math.sin(f.phase) * 12, f.y, f.rayon, 0, Math.PI * 2);
        ctxCiel.fill();
    }

    // La rafale : les flocons s'envolent, retombent et s'effacent
    for (const p of rafale) {
        p.vy += 260 * dt;  // la gravité les fait retomber
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vie -= dt;
        ctxCiel.globalAlpha = Math.max(p.vie / p.vieMax, 0);
        ctxCiel.fillStyle = p.couleur;
        ctxCiel.beginPath();
        ctxCiel.arc(p.x, p.y, p.rayon, 0, Math.PI * 2);
        ctxCiel.fill();
    }
    rafale = rafale.filter((p) => p.vie > 0);
    ctxCiel.globalAlpha = 1;

    requestAnimationFrame(animerCiel);
}

if (!mouvementReduit) {
    dimensionnerCiel();
    // Environ un flocon pour 9 000 px² d'écran, 120 au maximum
    const nombre = Math.min(120, Math.round((largeurCiel * hauteurCiel) / 9000));
    for (let i = 0; i < nombre; i++) {
        flocons.push(nouveauFlocon(true));
    }
    window.addEventListener("resize", dimensionnerCiel);
    requestAnimationFrame(animerCiel);
}
