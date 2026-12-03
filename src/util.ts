// Små hjelpefunksjoner som brukes overalt.

export const $ = <T extends HTMLElement = HTMLElement>(sel: string): T => document.querySelector(sel) as T;
export const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
export const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
export const kr = (n: number): string => Math.round(n).toLocaleString('nb-NO') + ' kr';
export const sum = (o: Record<string, number>): number => Object.values(o).reduce((a, b) => a + b, 0);
/** 0.123 → "12,3" */
export const pct = (x: number, d = 1): string => (x * 100).toFixed(d).replace('.', ',');
