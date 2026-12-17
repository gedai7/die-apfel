# Die Apfel – Massage in Flims

Site static (HTML + CSS + puțin JavaScript) pentru studioul de masaj al Danielei Pipos din Flims Waldhaus.

## Structură

```
index.html            pagina principală (germană)
assets/css/style.css  stiluri: paleta „Pădure seara”, butoane aurii cu hover roșu, responsive
assets/js/main.js     meniul hamburger pe mobil
assets/img/           imagini (provizorii, preluate de pe dieapfel.com și LinkedIn)
```

Fără build, fără dependențe: se deschide direct `index.html` în browser.

## Publicare rapidă

- **GitHub Pages:** Settings → Pages → Source: `main` / root.
- Orice hosting static (Netlify, Cloudflare Pages, hostingul actual WordPress etc.).

## De completat înainte de lansare

Toate textele între paranteze drepte, de ex.:

- `[Diplom / Anerkennung]`, `[EMR / ASCA]`, `[Sprachen]`
- textul de prezentare al Danielei
- prețurile pachetelor noi `CHF [PREIS]`
- e-mail, politica de anulare și metodele de plată
- recenzii reale de pe Google (nu recenzii inventate)
- linkurile de rezervare online, voucher, Instagram, Google, Impressum, Datenschutz
- harta / fotografia intrării (zona „Karte / Foto vom Eingang”)

## Imagini de înlocuit

- `daniela-pipos.jpg` – fotografie de pe LinkedIn, 450 px; ideal o fotografie nouă la studio
- `faszienmassage.jpg`, `klassische-massage.jpg`, `lymphdrainage.jpg`, `reflexzonen.jpg`,
  `kraeuterstempel.jpg`, `salzstein.jpg`, `kerzen-aromaoel.jpg` – imagini de stoc de pe site-ul vechi
  (pentru reflexoterapie s-a folosit provizoriu o imagine cu masaj al mâinii)
- `hero-wiese.jpg`, `tanne.jpg` – de pe pagina principală a site-ului vechi, capturate la 1600 px

Verificați drepturile de utilizare pentru toate imaginile de stoc înainte de publicare.

## Accesibilitate

Fonturi: Atkinson Hyperlegible (text) și Figtree (titluri), text de bază 19 px,
contrast WCAG AA, butoane de minimum 52 px, bară fixă „Anrufen / Termin buchen” pe mobil.

## Aplicația de programări (`/app/`)

Aplicație web instalabilă pe Android (PWA), doar pentru Daniela. Interfață în română, mesaje către clienți în germană.

- **Calendar:** săptămâna cu zilele deschise, ziua cu ore libere pe care le atingi ca să adaugi o programare; avertizare la suprapuneri (cu pauza dintre clienți) și în afara programului.
- **Programări:** client (existent sau nou), tratament cu durată și preț, stare (confirmat, efectuat, anulat, nu a venit), note.
- **Clienți:** căutare, date de contact, note, contraindicații (apar ca avertizare la programare), istoric și total încasat.
- **Remindere:** textul în germană gata completat; trimitere prin WhatsApp, SMS sau e-mail din telefon, apoi „Trimis”. Insigna din meniu arată câte sunt de trimis pentru azi și mâine.
- **Google Calendar:** buton la fiecare programare + export `.ics` pentru toate.
- **Setări:** program (luni, marți, joi, vineri; 12–19, preț unic (suplimentul de seară e 0 în tabel)), tratamente, text reminder, backup/restaurare JSON.
- **Ore deschise/închise:** pe fiecare zi Daniela poate închide o oră (lacăt), toată ziua sau deschide o oră suplimentară. O programare ocupă toată durata + pauza; orele acoperite apar „Ocupat”.

**Date:** toate datele stau doar pe telefon (localStorage); la prima pornire apar exemple de test, care se șterg cu un buton. Faceți backup regulat — notele despre sănătatea clienților sunt date sensibile (nLPD/nDSG).

**Instalare:** deschideți `https://<domeniu>/app/` în Chrome pe Android → meniul ⋮ → „Instalează aplicația”. Funcționează și offline.

**Etapa 2 (necesită server):** rezervare online de pe site direct în aplicație, remindere trimise complet automat, sincronizare în ambele sensuri cu Google Calendar, date sincronizate pe mai multe dispozitive.
