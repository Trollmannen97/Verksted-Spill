# Balansesjekk

Kjør `npm run balance`. Skriptet simulerer 30 dager med faste tilfeldighetsfrø per scenario og skriver gjennomsnittstall. Scenarioene er en kontrollert sammenligning, ikke en gjenskaping av en spillers lagring.

- Ny start: én lærling, ingen kjøp, spilleren kjører inn biler og svarer ja til tilleggsarbeid. Dagsoppdrag og langsiktig oppdrag er aktive.
- Dag 14: tre lokasjoner, ti mestere og servicerådgiver per lokasjon, høyt omdømme, timepris 130 %, verktøy 5, AI 3, lean 15, premium 10 og flere utstyrsoppgraderinger. Vedlikehold utføres ved 80 % slitasje. Ingen nye investeringer gjøres i løpet av dagen.
- Begge scenarioene kjøres med samme frøserie før og etter endringen. Tilfeldige valgdialoger simulerer ikke en bestemt menneskelig strategi. Tallene sier noe om retning og størrelsesorden, ikke alle mulige spillforløp.

Sammenligning mot commit `970e5b4`:

| Scenario | Overskudd etter skatt før | Etter | Kostnader før | Etter |
|---|---:|---:|---:|---:|
| Ny start | 1 067 kr | 724 kr | 974 kr | 1 030 kr |
| Dag 14, tre verksteder | 328 958 kr | 273 696 kr | 349 315 kr | 398 235 kr |

Alle 30 oppstartsdager gikk i pluss i begge versjoner. For det store verkstedet ble gjennomsnittlig overskudd redusert med omtrent 17 %. Nettomarginen er fortsatt omtrent 38 % i dette fullt utbygde scenarioet. Tiltakene sikrer derfor ikke målet om 10–20 % nettofortjeneste i alle oppsett; mer balansering kan bli nødvendig for blant annet svært høy kapasitet og premiumpriser.

`npm test` kontrollerer i tillegg satser, begge former for tilleggsarbeid, avtakende fartsbonus, utstyrsdrift, forbruksmateriell og at dagsprognosen stemmer med bokført oppgjør.
