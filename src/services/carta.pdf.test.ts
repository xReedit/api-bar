import { describe, it, expect, vi } from 'vitest';
import { esPdf, convieneReemplazar, argsGhostscript, optimizarPdfCarta, umbralPdfBytes } from './carta.pdf.service';

const MB = 1024 * 1024;
const buf = (n: number) => Buffer.alloc(n);

const deps = (original: number, comprimido: number | Error) => ({
    descargar: vi.fn(async () => buf(original)),
    comprimir: vi.fn(async () => {
        if (comprimido instanceof Error) throw comprimido;
        return buf(comprimido);
    }),
    subir: vi.fn(async () => undefined)
});

describe('esPdf', () => {
    it('solo .pdf, sin importar mayúsculas', () => {
        expect(esPdf('131_carta.pdf')).toBe(true);
        expect(esPdf('131_carta.PDF')).toBe(true);
        expect(esPdf('131_carta.jpg')).toBe(false);
        expect(esPdf(null)).toBe(false);
    });
});

describe('convieneReemplazar', () => {
    it('exige al menos 10% de ahorro', () => {
        expect(convieneReemplazar(100, 50)).toBe(true);
        expect(convieneReemplazar(100, 95)).toBe(false);
        expect(convieneReemplazar(100, 120)).toBe(false);
        expect(convieneReemplazar(100, 0)).toBe(false); // gs que escribió vacío
    });
});

describe('argsGhostscript', () => {
    it('modo /printer (300 dpi) y -dSAFER', () => {
        const a = argsGhostscript('in.pdf', 'out.pdf');
        expect(a).toContain('-dPDFSETTINGS=/printer');
        expect(a).toContain('-dSAFER');
        expect(a).toContain('-sOutputFile=out.pdf');
        expect(a[a.length - 1]).toBe('in.pdf');
    });
});

describe('optimizarPdfCarta', () => {
    it('PDF liviano: ni comprime ni sube', async () => {
        const d = deps(umbralPdfBytes(), 1);
        const r = await optimizarPdfCarta('1_carta.pdf', d);
        expect(r).toMatchObject({ optimizado: false, motivo: 'liviano' });
        expect(d.comprimir).not.toHaveBeenCalled();
        expect(d.subir).not.toHaveBeenCalled();
    });

    it('PDF grande que se achica: reemplaza en S3 con el mismo nombre', async () => {
        const d = deps(20 * MB, 6 * MB);
        const r = await optimizarPdfCarta('1_carta.pdf', d);
        expect(r).toEqual({ optimizado: true, antes: 20 * MB, despues: 6 * MB });
        expect(d.subir).toHaveBeenCalledWith('1_carta.pdf', expect.any(Buffer));
    });

    it('PDF grande sin ganancia: conserva el original', async () => {
        const d = deps(20 * MB, 19 * MB);
        const r = await optimizarPdfCarta('1_carta.pdf', d);
        expect(r).toMatchObject({ optimizado: false, motivo: 'sin_ganancia' });
        expect(d.subir).not.toHaveBeenCalled();
    });

    it('gs ausente o falla: falla-abierto sin tocar S3', async () => {
        const d = deps(20 * MB, new Error('spawn gs ENOENT'));
        const r = await optimizarPdfCarta('1_carta.pdf', d);
        expect(r).toEqual({ optimizado: false, motivo: 'error' });
        expect(d.subir).not.toHaveBeenCalled();
    });
});

describe('cola de ghostscript', () => {
    it('procesa un PDF a la vez', async () => {
        let enCurso = 0, maximo = 0;
        const d = {
            descargar: vi.fn(async () => buf(20 * MB)),
            comprimir: vi.fn(async () => {
                enCurso++; maximo = Math.max(maximo, enCurso);
                await new Promise((r) => setTimeout(r, 10));
                enCurso--;
                return buf(MB);
            }),
            subir: vi.fn(async () => undefined)
        };
        const rs = await Promise.all([optimizarPdfCarta('a.pdf', d), optimizarPdfCarta('b.pdf', d), optimizarPdfCarta('c.pdf', d)]);
        expect(maximo).toBe(1);
        expect(rs.every((r) => r.optimizado)).toBe(true);
    });
});
