// Dashboard: estadisticas de produccion del KDS (pantalla de cocina) por rango de fechas.
// Spec: docs/superpowers/specs/2026-11-28-kds-estadisticas-design.md del POS legacy.
//
// Como dash-encuestas, la sede pedida se valida contra las sedes del token.
// $queryRaw de Prisma solo lee el PRIMER resultset de un CALL (y con claves posicionales f0..fN), por eso se llama
// sp_kds_estadisticas_uno una vez por resultset. Sin $transaction: el SP usa tablas temporales y cada llamada
// las rearma (no hace falta la misma conexion).
import * as express from 'express';
import { Request, Response } from 'express';
import prisma from '../../utils/prisma';
import { sesionDe, sedePermitida, rangoDe } from './encuestas';
import { ErrorDash } from '../../services/encuesta.dash.service';
import { logger } from '../../utils/logger';

const router = express.Router();
const ZONA_RE = /^[0-9,]*\|[0-9,]*$/;

type Fila = Record<string, unknown>;

// columnas de cada resultset de sp_kds_estadisticas_uno, en orden (ver migracion 091 del legacy)
const COLUMNAS: Record<number, string[]> = {
    1: ['platos', 'cortes', 'cortes_completos', 'prom_plato_seg', 'prom_corte_seg', 'mejor_corte_seg', 'prom_cola_seg', 'pct_a_tiempo'],
    2: ['iditem', 'descripcion', 'unidades', 'prom_seg', 'peor_seg'],
    3: ['hora', 'platos', 'prom_seg'],
    4: ['zona_key', 'zonas_nombre', 'platos', 'prom_seg', 'pct_a_tiempo'],
    5: ['dia', 'platos', 'prom_seg'],
};

const valor = (v: unknown): unknown => {
    if (typeof v === 'bigint') return Number(v);
    if (v instanceof Date) return v.toISOString().slice(0, 10); // DATE de MySQL llega como medianoche UTC
    return v;
};

/** Fila con claves f0..fN (o ya con nombre) -> objeto con los nombres de columna del set. */
export const mapearFila = (fila: Fila, columnas: string[]): Fila => {
    const posicional = 'f0' in fila;
    return columnas.reduce<Fila>((o, col, i) => ({ ...o, [col]: valor(posicional ? fila[`f${i}`] : fila[col]) }), {});
};

export const zonaDe = (z: unknown): string => (typeof z === 'string' && z.length <= 120 && ZONA_RE.test(z) ? z : '');

const sesionKds = (req: Request) => {
    try {
        return sesionDe(req);
    } catch {
        throw new ErrorDash(403, 'Tu sesión no tiene acceso a estas estadísticas. Vuelve a iniciar sesión.');
    }
};

const responder = (res: Response, fn: () => Promise<unknown>, contexto: string) =>
    fn().then(
        (datos) => res.status(200).json(datos),
        (e) => {
            if (e instanceof ErrorDash) return res.status(e.status).json({ error: e.message });
            logger.error(`[dash-kds] ${contexto}:`, e);
            return res.status(500).json({ error: 'No se pudieron cargar las estadísticas de cocina.' });
        },
    );

router.get('/', (_req, res) => { res.status(200).json({ message: 'Estás conectado al api dash KDS' }); });

router.post('/get-estadisticas', (req, res) => responder(res, async () => {
    const idsede = sedePermitida(sesionKds(req), req.body?.idsede);
    const { inicio, fin } = rangoDe(req.body?.params);
    const zona = zonaDe(req.body?.params?.zona_key);
    const sets: Fila[][] = [];
    for (const set of [1, 2, 3, 4, 5]) {
        // secuencial: cada CALL arma sus tablas temporales
        const filas = (await prisma.$queryRawUnsafe('CALL sp_kds_estadisticas_uno(?,?,?,?,?)', idsede, zona, inicio, fin, set)) as Fila[];
        sets.push(filas.map((f) => mapearFila(f, COLUMNAS[set])));
    }
    return { resumen: sets[0][0] ?? null, lentos: sets[1], por_hora: sets[2], por_zona: sets[3], por_dia: sets[4] };
}, 'get-estadisticas'));

// para mostrar u ocultar la seccion KDS: la sede uso la pantalla de cocina en los ultimos 30 dias
router.post('/tiene-kds', (req, res) => responder(res, async () => {
    const idsede = sedePermitida(sesionKds(req), req.body?.idsede);
    const filas: unknown[] = await prisma.$queryRaw`SELECT 1 FROM kds_corte WHERE idsede = ${idsede} AND fecha_hora >= NOW() - INTERVAL 30 DAY LIMIT 1`;
    return { tiene: filas.length > 0 };
}, 'tiene-kds'));

export default router;
