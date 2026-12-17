# Balansesjekk

Kjør `npm run balance`. Skriptet simulerer 30 dager med faste tilfeldighetsfrø per scenario og skriver gjennomsnittstall. Scenarioene er en kontrollert sammenligning, ikke en gjenskaping av en spillers lagring.

Med seks bukker per verksted ga ny start i snitt 758 kr i resultat. På dag 14 med tre verksteder og seks mestere per sted var snittresultatet 237 516 kr. Alle 30 dagene i sistnevnte scenario gikk med overskudd.

## Historisk sammenligning før grensen på seks bukker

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

## Gradvis overgang til storverksted

`npm run balance` inkluderer nå samme lille verksted før og etter at storverksted er låst opp. Begge har 2 000 kr i historisk dagsomsetning, én lærling og verktøy nivå 1. Resultatet er det samme på begge sider av egenkapitalgrensen: omtrent 346 kr i gjennomsnittlig dagsoverskudd, med 29 av 30 testdager i pluss. Tidligere ga storverkstedvarianten omtrent 2 767 kr i gjennomsnittlig underskudd.

Det store dag-14-scenarioet har historikk med høy omsetning og fullt vekstnivå. Det beholder resultatet på omtrent 52 267 kr i overskudd. Testene sier ikke at enhver spiller alltid vil gå i pluss.

`npm run progression` simulerer dessuten 30 sammenhengende dager i 30 spill uten lån: 120 % timepris, aktiv kundehåndtering, pauser ved høy tretthet, vedlikehold og forsiktige kjøp av verktøy, kaffe og opptil tre bukker med lærlinger. Med den reduserte startprisen på første ekstra bukk overlevde alle 30 spill; 27 fikk minst to bukker. Gjennomsnittlig sluttkasse var omtrent 8 825 kr etter kjøpene. Uten startprisen fikk 22 av 30 minst to bukker, og gjennomsnittlig sluttkasse var omtrent 4 816 kr. Simuleringen modellerer ikke menneskelige reaksjonstider eller valgdialoger fullt ut.

## Bemanningsjustering

`npm run staff-balance` sammenligner én lærling, fagarbeider og mester med samme utstyr, kundestrøm og styring på tvers av 30 tilfeldighetsfrø. Verkstedet får mange krevende jobber (bremser, feilsøking, lakk og elbil), slik at kapasitet og kompetanse kan utnyttes. Nytt oppsett gir følgende gjennomsnittlige dagsoverskudd etter skatt, før kostnaden ved ansettelse og investering i utstyret:

| Vekstnivå | Lærling | Fagarbeider | Mester |
|---|---:|---:|---:|
| 0 % | 582 kr | 2 905 kr | 4 809 kr |
| 100 % | −2 567 kr | 105 kr | 678 kr |

Før endringen var tallene ved 0 % henholdsvis 582, 1 141 og 920 kr, og ved 100 % −2 567, −3 178 og −6 594 kr. Fullt vekstnivå med én bukk har en høy fast kostnadsbelastning; det er en kontrollert sammenligning, ikke et vanlig vekstforløp. Få kunder eller lite krevende jobber kan fortsatt gjøre en lærling til et bedre valg enn en dyr mester.

Dag-14-scenarioet med tre verksteder og 30 mestere gir nå omtrent 126 161 kr i overskudd av 745 134 kr i omsetning, cirka 17 % nettomargin. Startscenarioene og lærlingstrategien i `npm run progression` beholder sine tidligere resultater. Konkursgrensen er fortsatt −10 000 kr.

## Lavere kostnader for rådgiver og spesialutstyr

Etter at rådgiverlønn er redusert til 400–900 kr/dag og drift av diagnoseverktøy og lakkboks til 100 og 600 kr/dag per lokasjon, gir dag-14-scenarioet omtrent 130 670 kr i overskudd av 745 134 kr i omsetning (rundt 18 % nettomargin). Startscenarioene beholder resultatene sine. Bemanningstesten beholder rekkefølgen der kvalifisert bemanning gir bedre resultat når kapasiteten trengs. Kjøpsprisene for rådgiver, delebestilling og opplæringssenter er også redusert; disse investeringene utføres ikke i dag-14-scenarioet.
