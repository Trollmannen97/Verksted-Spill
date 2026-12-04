# Balansesjekk

Kjør `npm run balance`. Skriptet simulerer 30 dager med faste tilfeldighetsfrø per scenario og skriver gjennomsnittstall. Scenarioene er en kontrollert sammenligning, ikke en gjenskaping av en spillers lagring.

- Ny start: én lærling, ingen kjøp, spilleren kjører inn biler og svarer ja til tilleggsarbeid. Dagsoppdrag og langsiktig oppdrag er aktive.
- Dag 14: tre lokasjoner, ti mestere og servicerådgiver per lokasjon, høyt omdømme, timepris 130 %, verktøy 5, AI 3, lean 15, premium 10 og flere utstyrsoppgraderinger. Vedlikehold utføres ved 80 % slitasje. Ingen nye investeringer gjøres i løpet av dagen.
- Begge scenarioene kjøres med samme frøserie før og etter endringen. Tilfeldige valgdialoger simulerer ikke en bestemt menneskelig strategi. Tallene sier noe om retning og størrelsesorden, ikke alle mulige spillforløp.

Sammenligning mot commit `2572c71` (før de økte ekspansjons-, bemannings- og driftskostnadene):

| Scenario | Overskudd etter skatt før | Etter | Kostnader før | Etter |
|---|---:|---:|---:|---:|
| Ny start | 724 kr | 550 kr | 1 030 kr | 1 253 kr |
| Dag 14, tre verksteder | 273 696 kr | 52 267 kr | 398 235 kr | 658 740 kr |

Alle 30 oppstartsdager gikk i pluss i begge versjoner. For det store verkstedet ble gjennomsnittlig overskudd redusert med omtrent 81 %. Nettomarginen er omtrent 7 % i dette scenarioet med 30 mestere; antall ansatte og premiumpriser påvirker resultatet mye. Investeringer og ekspansjon gjøres ikke i løpet av disse testdagene, så de høyere kjøpsprisene inngår ikke i resultatene.

`npm test` kontrollerer i tillegg satser, begge former for tilleggsarbeid, avtakende fartsbonus, utstyrsdrift, forbruksmateriell og at dagsprognosen stemmer med bokført oppgjør.
