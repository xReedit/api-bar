// Carta en PDF: si pesa mucho se comprime con Ghostscript (binario del sistema,
// `apt install ghostscript`; sin dep npm). /printer = imágenes a 300 dpi y el
// texto sigue vectorial: a la vista es la misma carta, solo más liviana para
// WhatsApp. Falla-abierto: si gs no está o algo falla, queda el PDF original.
import axios from 'axios';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { mkdtemp, writeFile, readFile, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { urlCartaBase } from './carta.indice.service';
import { logger } from '../utils/logger';

const MB = 1024 * 1024;
const bucket = () => process.env.AWS_BUCKET_NAME || 'papaya-comercio-files';
const region = () => process.env.AWS_REGION || 'us-east-2';
// descarga + gs < 150s del panel, para que el toast refleje el resultado real
const DESCARGA_TIMEOUT_MS = 45_000;
const GS_TIMEOUT_MS = 90_000;
const MAX_DESCARGA_BYTES = 100 * MB; // tope de documento de WhatsApp
// Solo se reemplaza si ahorra al menos 10%: recomprimir por migajas no vale el riesgo.
const GANANCIA_MINIMA = 0.9;

// Umbral desde el que se intenta comprimir (env CARTA_PDF_UMBRAL_MB, default 5).
export const umbralPdfBytes = (): number => {
    const n = Number(process.env.CARTA_PDF_UMBRAL_MB);
    return (Number.isFinite(n) && n > 0 ? n : 5) * MB;
};

export const esPdf = (archivo?: string | null): boolean => /\.pdf$/i.test(String(archivo || ''));

export const convieneReemplazar = (original: number, comprimido: number): boolean =>
    comprimido > 0 && comprimido < original * GANANCIA_MINIMA;

export const argsGhostscript = (entrada: string, salida: string): string[] => [
    '-sDEVICE=pdfwrite', '-dCompatibilityLevel=1.5', '-dPDFSETTINGS=/printer',
    '-dSAFER', '-dNOPAUSE', '-dQUIET', '-dBATCH',
    `-sOutputFile=${salida}`, entrada
];

const run = promisify(execFile);

const comprimirConGhostscript = async (pdf: Buffer): Promise<Buffer> => {
    const dir = await mkdtemp(join(tmpdir(), 'carta-pdf-'));
    try {
        const entrada = join(dir, 'in.pdf'), salida = join(dir, 'out.pdf');
        await writeFile(entrada, pdf);
        await run(process.env.GS_BIN || 'gs', argsGhostscript(entrada, salida), { timeout: GS_TIMEOUT_MS, maxBuffer: 10 * MB });
        return await readFile(salida);
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
};

type DepsPdf = {
    descargar: (url: string) => Promise<Buffer>;
    comprimir: (pdf: Buffer) => Promise<Buffer>;
    subir: (archivo: string, pdf: Buffer) => Promise<void>;
};

const depsReales: DepsPdf = {
    descargar: async (url) => {
        const r = await axios.get(url, { responseType: 'arraybuffer', timeout: DESCARGA_TIMEOUT_MS, maxContentLength: MAX_DESCARGA_BYTES });
        return Buffer.from(r.data);
    },
    comprimir: comprimirConGhostscript,
    subir: async (archivo, pdf) => {
        const s3 = new S3Client({ region: region() });
        await s3.send(new PutObjectCommand({
            Bucket: bucket(), Key: `files-bot/${archivo}`, Body: pdf, ContentType: 'application/pdf'
        }));
    }
};

export type ResultadoPdf = {
    optimizado: boolean;
    motivo?: 'liviano' | 'sin_ganancia' | 'error';
    antes?: number;
    despues?: number;
};

// ponytail: cola global, un PDF a la vez (el EC2 es compartido: 2-3 gs en paralelo
// con PDFs de 100 MB en memoria arriesgan OOM). Si la espera molesta, pasar a N.
let cola: Promise<unknown> = Promise.resolve();
const enCola = <T>(fn: () => Promise<T>): Promise<T> => {
    const p = cola.then(fn, fn);
    cola = p.catch(() => undefined);
    return p;
};

export const optimizarPdfCarta = (archivo: string, deps: DepsPdf = depsReales): Promise<ResultadoPdf> =>
    enCola(() => optimizar(archivo, deps));

const optimizar = async (archivo: string, deps: DepsPdf): Promise<ResultadoPdf> => {
    try {
        const original = await deps.descargar(urlCartaBase(archivo));
        const antes = original.length;
        if (antes <= umbralPdfBytes()) return { optimizado: false, motivo: 'liviano', antes };

        const comprimido = await deps.comprimir(original);
        const despues = comprimido.length;
        if (!convieneReemplazar(antes, despues)) return { optimizado: false, motivo: 'sin_ganancia', antes, despues };

        await deps.subir(archivo, comprimido);
        logger.info(`[carta-pdf] ${archivo}: ${antes} -> ${despues} bytes`);
        return { optimizado: true, antes, despues };
    } catch (e) {
        logger.warn('[carta-pdf] no se pudo optimizar, queda el original (¿falta ghostscript?)', e);
        return { optimizado: false, motivo: 'error' };
    }
};
