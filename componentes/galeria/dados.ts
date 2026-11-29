// Dados de exemplo da galeria (determinísticos: a mesma semente dá os mesmos pontos).
import type { Dado } from '../kit/kit';
import { somarDias, hojeIso } from '../kit/formato';

function mulberry32(a: number) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** n dias terminando hoje, com receita e custos. */
export function gerarDados(semente = 1, n = 30): Dado[] {
  const r = mulberry32(semente * 9973 + 17);
  const fim = hojeIso();
  let rec = 12000 + r() * 4000, cus = 7000 + r() * 2000;
  return Array.from({ length: n }, (_, i) => {
    rec = Math.max(4000, rec + (r() - 0.46) * 2200);
    cus = Math.max(3000, cus + (r() - 0.5) * 1400);
    const [a, m, d] = somarDias(fim, i - (n - 1)).split('-').map(Number);
    return { data: new Date(a, m - 1, d), receita: Math.round(rec), custos: Math.round(cus) };
  });
}

export const CATEGORIAS_USO = [
  { id: 'sys', nome: 'Sistema', valor: 4.2 },
  { id: 'apps', nome: 'Apps', valor: 12.8 },
  { id: 'fotos', nome: 'Fotos', valor: 46.1 },
  { id: 'msgs', nome: 'Mensagens', valor: 108.6 },
  { id: 'outros', nome: 'Outros', valor: 3.9 },
];
