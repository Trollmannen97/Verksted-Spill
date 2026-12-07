// Vekst måles fra avsluttede dager, slik at satser er stabile gjennom dagen.
import { S } from './state';

export const GROWTH_START = 6000;
export const GROWTH_FULL = 60000;
/** Engangsbonuser skal ikke utløse høyere løpende kostnader. */
export function operatingRevenue(): number {
  return Object.entries(S.led.inc)
    .filter(([key]) => !['Oppdragsbonus', 'Premiepenger racing', 'Tips'].includes(key))
    .reduce((total, [, amount]) => total + amount, 0);
}
/** Eldre lagringer mangler operatingRevenue; bruk da historisk totalinntekt. */
export function averageRevenue(): number {
  const history = S.hist.slice(-3);
  return history.length ? history.reduce((total, d) => total + (d.operatingRevenue ?? d.inc), 0) / history.length : 0;
}
/** 0–1. Sparepenger og lån påvirker ikke veksttilleggene. */
export function growthStage(): number {
  if (!S.hard) return 0;
  return Math.max(0, Math.min(1, (averageRevenue() - GROWTH_START) / (GROWTH_FULL - GROWTH_START)));
}
