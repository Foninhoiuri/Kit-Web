// Spinner (8 loaders só de CSS) e Esqueleto (bloco com brilho para ocupar o lugar do conteúdo).
import { cx } from './base';

export type VarianteSpinner = 'anel' | 'arco' | 'pontos' | 'barras' | 'pulso' | 'radial' | 'orbita' | 'grade';
export const SPINNERS: VarianteSpinner[] = ['anel', 'arco', 'pontos', 'barras', 'pulso', 'radial', 'orbita', 'grade'];
const PARTES: Record<VarianteSpinner, number> = { anel: 0, arco: 0, pontos: 3, barras: 4, pulso: 2, radial: 12, orbita: 2, grade: 9 };

/** Loader. `tamanho` em px ou 'p' (16) | 'm' (24) | 'g' (40). A cor padrão é a de destaque. */
export function Spinner({ variante = 'anel', tamanho = 'm', cor, rotulo = 'Carregando', className }: {
  variante?: VarianteSpinner; tamanho?: 'p' | 'm' | 'g' | number; cor?: string; rotulo?: string; className?: string;
}) {
  const px = typeof tamanho === 'number' ? tamanho : { p: 16, m: 24, g: 40 }[tamanho];
  return (
    <span role="status" aria-label={rotulo} data-v={variante} className={cx('kw-spin', className)}
      style={{ '--s': `${px}px`, ...(cor ? { '--kw-spin-cor': cor } : {}) } as React.CSSProperties}>
      {Array.from({ length: PARTES[variante] }, (_, i) => <i key={i} style={{ '--i': i } as React.CSSProperties} />)}
    </span>
  );
}

/** Bloco cinza com brilho passando: ocupa o lugar do conteúdo enquanto ele carrega. */
export function Esqueleto({ largura = '100%', altura = 16, raio = 8, className }: { largura?: number | string; altura?: number | string; raio?: number | string; className?: string }) {
  return <span aria-hidden className={cx('kw-esqueleto', className)} style={{ width: largura, height: altura, borderRadius: raio }} />;
}
