// Índice de la carta: qué línea de texto está en qué caja de la imagen.
// Vive en S3 (files-bot/cartas-idx/), NUNCA en sede_costo_delivery.parametros:
// el PUT update-config-delivery del panel reemplaza ese JSON completo y lo pisaría.
import { S3Client, GetObjectCommand, PutObjectCommand, HeadObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { detectarTexto, extraerLineas, type LineaCarta } from './carta.ocr.service';
import { matchLineas } from './carta.match.service';
import { itemsDelMenu } from './menu.stock';
import { logger } from '../utils/logger';

const bucket = () => process.env.AWS_BUCKET_NAME || 'papaya-comercio-files';
const region = () => process.env.AWS_REGION || 'us-east-2';

// El tachado es para cartas cortas (menú del día): con cartas grandes el OCR y el
// match se vuelven poco confiables y la imagen queda ilegible. Tope en líneas de
// texto detectadas (proxy de nº de platos), configurable por env.
export const maxLineasCarta = (): number => {
    const n = Number(process.env.CARTA_TACHADO_MAX_LINEAS);
    return Number.isInteger(n) && n > 0 ? n : 40;
};

export type LineaIndexada = LineaCarta & { iditem: number | null; agotado: boolean };
export type IndiceCarta = {
    archivo: string; etag: string; width: number; height: number;
    lineas: LineaIndexada[]; actualizado: string;
};

const idxKey = (idsede: number) => `files-bot/cartas-idx/idx-${idsede}.json`;
export const urlCartaBase = (archivo: string) =>
    `https://${bucket()}.s3.${region()}.amazonaws.com/files-bot/${archivo}`;

export const leerIndice = async (idsede: number): Promise<IndiceCarta | null> => {
    try {
        const s3 = new S3Client({ region: region() });
        const r = await s3.send(new GetObjectCommand({ Bucket: bucket(), Key: idxKey(idsede) }));
        return JSON.parse(await r.Body!.transformToString());
    } catch { return null; } // NoSuchKey o parse: sin índice
};

export const guardarIndice = async (idsede: number, idx: IndiceCarta): Promise<boolean> => {
    try {
        const s3 = new S3Client({ region: region() });
        await s3.send(new PutObjectCommand({
            Bucket: bucket(), Key: idxKey(idsede),
            Body: JSON.stringify(idx), ContentType: 'application/json'
        }));
        return true;
    } catch (e) { logger.error('[carta-idx] guardar fallo', e); return false; }
};

// ETag del objeto S3 = versión de la imagen. Mismo ETag => índice vigente, no se re-OCRea.
const etagCarta = async (archivo: string): Promise<string | null> => {
    try {
        const s3 = new S3Client({ region: region() });
        const h = await s3.send(new HeadObjectCommand({ Bucket: bucket(), Key: `files-bot/${archivo}` }));
        return h.ETag || null;
    } catch { return null; }
};

const borrarIndice = async (idsede: number): Promise<void> => {
    try {
        const s3 = new S3Client({ region: region() });
        await s3.send(new DeleteObjectCommand({ Bucket: bucket(), Key: idxKey(idsede) }));
    } catch { /* falla-abierto: sin índice el tachado simplemente no actúa */ }
};

export type ResultadoIndexado = {
    indice: IndiceCarta | null;
    // 'carta_demasiado_larga': la carta supera el tope de líneas y el tachado queda
    // desactivado para esa imagen (el panel se lo explica al operador).
    // 'carta_pdf': el tachado dibuja sobre una imagen; con la carta en PDF se
    // desactiva y el bot manda el PDF tal cual (el cliente Baileys lo adjunta).
    motivo?: 'carta_demasiado_larga' | 'carta_pdf';
    lineas?: number;
    max?: number;
};

// Re-OCRea y re-empareja en cada llamada (acción explícita del panel).
// Al reindexar se conservan los "agotado" manuales de líneas cuyo texto se mantiene.
export const construirIndice = async (idsede: number, prisma: any): Promise<ResultadoIndexado> => {
    try {
        const categoria = await prisma.categoria.findFirst({
            where: { idsede: Number(idsede), estado: 0, visible_cliente: '1', url_carta: { not: null } },
            select: { url_carta: true }
        });
        const archivo = categoria?.url_carta;
        if (!archivo) return { indice: null };
        if (/\.pdf$/i.test(archivo)) {
            // Se borra el índice de la imagen anterior: si quedara, el bot seguiría
            // mandando la carta VIEJA tachada en vez del PDF nuevo.
            await borrarIndice(idsede);
            return { indice: null, motivo: 'carta_pdf' };
        }
        const etag = await etagCarta(archivo);
        if (!etag) logger.warn('[carta-idx] sin etag de S3 (¿falta permiso HeadObject?), versionado de imagen degradado', idsede);
        // Siempre se re-OCRea y re-empareja: indexar es una acción explícita del panel
        // (botón "Leer carta" o subida de carta) y un OCR por clic es barato. El atajo
        // "misma imagen ⇒ devolver índice previo" dejaba enlaces línea↔item viejos
        // congelados aunque el algoritmo de match mejorara (bug sopa/saltado). El etag
        // se conserva porque versiona la imagen dentro del hash del cache de tachado.
        const previo = await leerIndice(idsede);

        const respuesta = await detectarTexto(urlCartaBase(archivo));
        const extraido = respuesta ? extraerLineas(respuesta) : null;
        if (!extraido) return { indice: null };

        const max = maxLineasCarta();
        if (extraido.lineas.length > max) {
            // Carta demasiado larga: se borra el índice previo para que un índice de una
            // carta anterior (corta) no tache posiciones equivocadas sobre la imagen nueva.
            await borrarIndice(idsede);
            logger.warn(`[carta-idx] carta demasiado larga (${extraido.lineas.length} lineas > ${max}), tachado desactivado`, idsede);
            return { indice: null, motivo: 'carta_demasiado_larga', lineas: extraido.lineas.length, max };
        }

        // Candidatos = la carta del día del procedure del POS (la misma que ve el bot), no
        // todo carta_lista de la sede: así la línea solo puede enlazarse a un plato que hoy
        // está en la carta, y el iditem coincide con el del stock que decide qué se tacha.
        const items = await itemsDelMenu(prisma, idsede);

        const agotadosPrevios = new Set(
            (previo?.lineas || []).filter((l) => l.agotado).map((l) => l.texto)
        );
        const lineas: LineaIndexada[] = matchLineas(extraido.lineas, items || []).map((l) => ({
            ...l, agotado: agotadosPrevios.has(l.texto)
        }));
        const idx: IndiceCarta = {
            archivo, etag: etag || '', width: extraido.width, height: extraido.height,
            lineas, actualizado: new Date().toISOString()
        };
        await guardarIndice(idsede, idx);
        return { indice: idx };
    } catch (e) { logger.error('[carta-idx] construir fallo', e); return { indice: null }; }
};
