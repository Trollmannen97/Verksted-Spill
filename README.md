# 🔧 Verkstedsjef

Et lite tycoon-spill i nettleseren der du driver ditt eget bilverksted. Du tar imot biler, ansetter folk og prøver å holde både kundene og regnskapet fornøyd.

**▶️ Spill her:** https://trollmannen97.github.io/Verksted-Spill/

## Slik spiller du
- Klikk på biler i køen for å kjøre dem inn på en ledig løftebukk.
- Kundene blir sure og drar hvis de venter for lenge. Da faller omdømmet.
- Bruk pengene på løftebukker, mekanikere, utstyr, kontorfolk og nye inntektskilder.
- Sett timeprisen selv (70–150 %). Høy pris gir mer per bil, men færre kunder, mindre omdømme per jobb og færre som sier ja til ekstraarbeid.
- Mekanikerne finner av og til skjulte feil. Ring kunden for å selge reparasjonen, eller ti stille og risiker at bilen kommer tilbake som gratis garantijobb.
- Mekanikere blir slitne og tregere når de jobber. Gi dem ☕ pause eller 💰 bonus. Utslitte mekanikere kan bli syke, gjøre slurv eller si opp hvis humøret blir for dårlig.
- Ved slutten av hver dag betaler du lønn, arbeidsgiveravgift, husleie og skatt.
- Går kassa under −1 000 kr, går du konkurs.

## Nye driftsvalg
- **Vedlikehold:** Løftebukker slites mens de brukes. Ved 80 % anbefales vedlikehold; ved 100 % stopper bukken. Vedlikehold koster 150 kr, stanser arbeidet i 10 sekunder og nullstiller slitasjen. Slitasje følger lagringen mellom dager.
- **Arbeidsmåte per løftebukk:** Velg før neste bil kjøres inn. Normal har vanlig fart. Grundig er 20 % tregere og gir lavere garantirisiko. Hurtigjobb er 25 % raskere, sliter mer på utstyret og øker garantirisikoen. Slitne mekanikere øker risikoen ytterligere.
- **Kundetyper:** Privatkunder venter litt lenger. Drosjer har kortere ventetid og betaler 15 % mer. Bedrifter betaler 5 % mindre, er mer skeptiske til ekstraarbeid og stiller høyere kvalitetskrav. Firmaavtaler beholder kontraktsboten sin.
- **Økonomioversikt:** Over verkstedet og i regnskapet vises anslått kasse og resultat hvis dagen avsluttes nå, inkludert faste inntekter, kostnader, renter, avdrag og skatt. Antall reparasjoner til overskudd er et grovt estimat, ikke en garanti.
- **Dagsrapport:** Oppgjøret forklarer lønn, kapasitetsbruk, vedlikehold, garanti, køtap, investeringer og endring fra gårsdagens resultat. Siste rapport kan også leses i regnskapet. Eldre lagringer støttes.

## Strammere økonomi
- Lønn i storverksted er 50 % høyere enn før denne oppdateringen (2,25 × grunnlønn). Lønna i et lite verksted er uendret.
- Tilleggsarbeid fra både kundeønsker og skjulte feil betaler 25 % mindre og krever 25 % mer arbeid enn før.
- Delekostnader er økt med 5 prosentpoeng på alle nivåer: 38 % normalt, 33 % med delelager og 27 % med delelager og maksimal automatisk bestilling.
- Forbruksmateriell koster 20 kr per fullført, betalt reparasjon og bokføres ved dagsoppgjøret. Garantijobber utløser ikke denne avgiften.
- Utstyrsdrift belastes per åpen lokasjon per dag: diagnoseverktøy 80 kr, lakkboks 240 kr, vaskehall 100 kr, dekkskiftrobot 160 kr og vaskerobot 140 kr. Dagens prisstigning kommer i tillegg. Globale utstyrsoppgraderinger gjelder alle lokasjoner og belastes også på dager med lite aktivitet.
- Fartsbonuser summeres med avtakende effekt i stedet for å multipliseres. Samlet bonus nærmer seg maksimalt +200 %, inkludert roboter, diagnoseverktøy, verksmester og midlertidig turbo. Mekanikernivå, arbeidsmåte og tretthet påvirker fortsatt farten separat.
- Økonomiestimat og dagsrapport inkluderer de nye utgiftene. Nye satser gjelder også ved videre spill på eldre lagringer; tidligere dagsrapporter beholdes.

## Underveis
- 🎲 Tilfeldige hendelser: strømbrudd, influencere, VIP-kunder, bokettersyn og mer.
- 🔥 Ved 10 000 kr i egenkapital (kasse minus gjeld) blir du storverksted, og alt blir tøffere.
- 📍 Flere verksteder kjøpes i butikken under Ekspansjon. Lillestrøm koster 30 000 kr. Alle åpne steder må driftes samtidig.

## Taster
| Tast | Funksjon |
|---|---|
| Mellomrom | Pause |
| R | Regnskap |
| B | Bank |
| 1–5 | Bytt lokasjon |

Spillet lagres automatisk i nettleseren etter hver dag.

## Utvikling
Spillet er skrevet i TypeScript og bygges med [Vite](https://vite.dev).

```bash
npm install      # første gang
npm run dev      # utviklingsserver med automatisk oppdatering
npm run balance  # kontrollerte balansesimuleringer for ny start og tre verksteder
npm test         # spillregler, økonomi og kompatibilitet med lagringer
npm run check    # typesjekk
npm run build    # typesjekk + bygg til dist/
```

| Fil | Innhold |
|---|---|
| `src/main.ts` | Oppstart og spill-løkke |
| `src/data.ts` | Konstanter: jobber, lokasjoner, ansatte, oppgraderinger |
| `src/types.ts` | Typer for spilltilstanden |
| `src/state.ts` | Spilltilstanden, lagring og lasting |
| `src/economy.ts` | Regnskap, lønn, kostnader, skatt og bank |
| `src/game.ts` | Kunder, løftebukker, kundeønsker, tid |
| `src/events.ts` | Tilfeldige hendelser |
| `src/missions.ts` | Oppdrag og milepæler |
| `src/shop.ts` | Butikken |
| `src/screens.ts` | Vinduer: bank, regnskap, dagsoppgjør m.m. |
| `src/render.ts` | Tegner skjermen |
| `src/input.ts` | Mus, berøring og tastatur |
| `src/ui.ts` | Toasts, logg og modalvindu |

Ved hver push til `main` bygger GitHub Actions spillet og publiserer det til GitHub Pages (`.github/workflows/deploy.yml`).
