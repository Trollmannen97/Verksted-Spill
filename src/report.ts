// Dagsrapporten bruker faktiske registreringer; estimater vises i regnskapet.
import { S } from './state';
import { averageRevenue, growthStage } from './growth';
import { kr, sum } from './util';

export function dayReport(): string[] {
  const t = S.today, led = S.led, previous = S.hist.at(-1);
  const net = sum(led.inc) - sum(led.exp) - led.tax;
  const report: string[] = [];
  if (S.hard) report.push(`Vekstnivå: ${Math.round(growthStage()*100)} %. Dagens veksttillegg var basert på ${kr(averageRevenue())} i gjennomsnittlig dagsomsetning fra de siste avsluttede dagene.`);
  if (previous) {
    const difference = net - previous.net;
    report.push(`Resultatet er ${kr(Math.abs(difference))} ${difference >= 0 ? 'bedre' : 'svakere'} enn i går. Inntektene endret seg med ${kr(sum(led.inc) - previous.inc)}, kostnadene med ${kr(sum(led.exp) - previous.exp)} og skatten med ${kr(led.tax - previous.tax)}.`);
  }
  const wages = Object.entries(led.exp).filter(([k]) => k.startsWith('Lønn')).reduce((a, [, v]) => a + v, 0);
  report.push(`Bemanning: ${kr(wages)} i lønn før arbeidsgiveravgift, feriepenger og pensjon.`);
  const totalTime = t.workSeconds + t.idleSeconds + t.blockedSeconds;
  report.push(`Kapasitet: ${totalTime ? Math.round(t.workSeconds / totalTime * 100) : 0} % av registrert mekanikertid gikk til reparasjoner. ${Math.round(t.idleSeconds)} sekunder var ledig tid og ${Math.round(t.blockedSeconds)} sekunder var blokkert av pause, sykdom, feil, deler, vedlikehold eller driftsstans. Tallene summeres over alle mekanikere.`);
  report.push(`Utstyrsdrift: ${kr(Object.entries(led.exp).filter(([k]) => k.startsWith('Utstyrsdrift – ')).reduce((a, [, v]) => a + v, 0))}. Forbruksmateriell: ${kr(led.exp['Forbruksmateriell'] || 0)}.`);
  report.push(`Utstyr: ${kr(led.exp['Planlagt vedlikehold'] || 0)} i planlagt vedlikehold og ${Math.round(t.maintenanceSeconds)} sekunder med vedlikehold på løftebukkene.`);
  report.push(`Garanti: ${t.warrantyJobs} gratis reparasjoner fullført, ${kr(led.exp['Garantiarbeid (deler)'] || 0)} i direkte delekostnader. Løpende reklamasjonsavsetning: ${kr(Object.entries(led.exp).filter(([k]) => k.startsWith('Garanti og')).reduce((a, [, v]) => a + v, 0))}.`);
  report.push(`Kunder: ${t.lost} ga opp i køen og ${t.rejected} ble avvist ved full parkering. Avviste biler telles separat fra kunder som ga opp.`);
  const investment = sum(led.inv), financing = sum(led.fin);
  report.push(`Kasse og resultat: ${kr(investment)} i investeringer trekkes fra kassa, men ikke fra resultatet. Netto finansiering (lån minus avdrag): ${kr(financing)}.`);
  const largest = Object.entries(led.exp).sort((a, b) => b[1] - a[1]).slice(0, 3);
  if (largest.length) report.push('Største kostnader: ' + largest.map(([k, v]) => `${k}: ${kr(v)}`).join(' · ') + '.');
  return report;
}
export const reportHtml = (lines: string[]): string => `<h4>Hva påvirket dagen?</h4><ul class="day-report">${lines.map(s => `<li>${s}</li>`).join('')}</ul>`;
