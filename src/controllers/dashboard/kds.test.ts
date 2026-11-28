// dash-kds: valida entrada y sede del token, llama sp_kds_estadisticas_uno 5 veces con parametros enlazados y
// devuelve los 5 resultsets con nombres de columna. @prisma/client mockeado: nada toca MySQL.
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Prisma devuelve el resultset de un CALL con claves posicionales f0..fN (verificado en dev)
const SETS: Record<number, any[]> = {
    1: [{ f0: 46n, f1: 4n, f2: 3n, f3: 120n, f4: 300n, f5: 90n, f6: 297n, f7: 80n }],
    2: [{ f0: 'P1', f1: 'LOMO SALTADO', f2: 5n, f3: 400n, f4: 900 }],
    3: [{ f0: 13, f1: 42n, f2: null }, { f0: 14, f1: 4n, f2: 60n }],
    4: [{ f0: '38,69|31', f1: 'CAJA + COCINA', f2: 46n, f3: null, f4: 75n }],
    5: [{ f0: new Date('2026-11-28T00:00:00.000Z'), f1: 46n, f2: null }],
};

const h = vi.hoisted(() => ({ unsafe: [] as { sql: string; args: any[] }[], raw: [] as { sql: string; valores: any[] }[], hayCorte: true }));

vi.mock('@prisma/client', async (original) => {
    const real: any = await original();
    class PrismaClient {
        async $queryRawUnsafe(sql: string, ...args: any[]) {
            h.unsafe.push({ sql, args });
            return SETS[args[4]] ?? [];
        }
        async $queryRaw(strings: any, ...valores: any[]) {
            const q = real.Prisma.sql(strings, ...valores);
            h.raw.push({ sql: q.sql, valores: q.values });
            return h.hayCorte ? [{ x: 1n }] : [];
        }
        async $transaction() { throw new Error('no debe usar $transaction (tablas temporales)'); }
    }
    return { ...real, PrismaClient };
});

const router: any = (await import('./kds')).default;

const handler = (ruta: string) => {
    const capa = router.stack.find((l: any) => l?.route?.path === ruta && l.route.methods.post);
    return capa.route.stack[capa.route.stack.length - 1].handle as (req: any, res: any) => Promise<any>;
};
const TOKEN = { id: 103, idorg: 16, sedes: [{ idsede: 13, nombre: 'EL ASADOR' }] };
const PARAMS = { rango_start_date: '2026-11-01', rango_end_date: '2026-11-28' };

const llamar = async (ruta: string, body: any, token: any = TOKEN) => {
    const res: any = { code: 0, body: null };
    res.status = (c: number) => ((res.code = c), res);
    res.json = (b: any) => ((res.body = b), res);
    await handler(ruta)({ body, token }, res);
    return res;
};

beforeEach(() => { h.unsafe = []; h.raw = []; h.hayCorte = true; });

describe('POST /get-estadisticas', () => {
    it('fecha mal formada -> 400 sin tocar la BD', async () => {
        const r = await llamar('/get-estadisticas', { idsede: 13, params: { ...PARAMS, rango_start_date: "2026-11-01' OR 1=1 --" } });
        expect(r.code).toBe(400);
        const r2 = await llamar('/get-estadisticas', { idsede: 13, params: { rango_start_date: '2026-11-28', rango_end_date: '2026-11-01' } });
        expect(r2.code).toBe(400);
        expect(h.unsafe).toHaveLength(0);
    });

    it('sede ajena al token -> 403; token sin sedes -> 403', async () => {
        expect((await llamar('/get-estadisticas', { idsede: 99, params: PARAMS })).code).toBe(403);
        expect((await llamar('/get-estadisticas', { idsede: 13, params: PARAMS }, { id: 1 })).code).toBe(403);
        expect(h.unsafe).toHaveLength(0);
    });

    it('llama _uno 5 veces con parametros enlazados y mapea los 5 resultsets a sus claves', async () => {
        const r = await llamar('/get-estadisticas', { idsede: 13, params: { ...PARAMS, zona_key: '38,69|31' } });
        expect(r.code).toBe(200);
        expect(h.unsafe.map((c) => c.sql)).toEqual(Array(5).fill('CALL sp_kds_estadisticas_uno(?,?,?,?,?)'));
        expect(h.unsafe.map((c) => c.args)).toEqual([1, 2, 3, 4, 5].map((n) => [13, '38,69|31', '2026-11-01', '2026-11-28', n]));
        expect(r.body).toEqual({
            resumen: { platos: 46, cortes: 4, cortes_completos: 3, prom_plato_seg: 120, prom_corte_seg: 300, mejor_corte_seg: 90, prom_cola_seg: 297, pct_a_tiempo: 80 },
            lentos: [{ iditem: 'P1', descripcion: 'LOMO SALTADO', unidades: 5, prom_seg: 400, peor_seg: 900 }],
            por_hora: [{ hora: 13, platos: 42, prom_seg: null }, { hora: 14, platos: 4, prom_seg: 60 }],
            por_zona: [{ zona_key: '38,69|31', zonas_nombre: 'CAJA + COCINA', platos: 46, prom_seg: null, pct_a_tiempo: 75 }],
            por_dia: [{ dia: '2026-11-28', platos: 46, prom_seg: null }],
        });
    });

    it("zona_key ausente o invalida -> '' (todas las zonas)", async () => {
        await llamar('/get-estadisticas', { idsede: 13, params: PARAMS });
        await llamar('/get-estadisticas', { idsede: 13, params: { ...PARAMS, zona_key: "1|2'; DROP" } });
        await llamar('/get-estadisticas', { idsede: 13, params: { ...PARAMS, zona_key: '1,'.repeat(70) + '|1' } });
        expect(h.unsafe).toHaveLength(15);
        h.unsafe.forEach((c) => expect(c.args[1]).toBe(''));
    });

    it('resumen vacio -> null y arrays vacios', async () => {
        const guard = { ...SETS };
        SETS[1] = []; SETS[2] = [];
        try {
            const r = await llamar('/get-estadisticas', { idsede: 13, params: PARAMS });
            expect(r.body.resumen).toBeNull();
            expect(r.body.lentos).toEqual([]);
        } finally { SETS[1] = guard[1]; SETS[2] = guard[2]; }
    });
});

describe('POST /tiene-kds', () => {
    it('consulta parametrizada de kds_corte de la sede (30 dias, LIMIT 1)', async () => {
        const r = await llamar('/tiene-kds', { idsede: 13 });
        expect(r.code).toBe(200);
        expect(r.body).toEqual({ tiene: true });
        expect(h.raw[0].sql).toContain('FROM kds_corte WHERE idsede = ?');
        expect(h.raw[0].sql).toContain('LIMIT 1');
        expect(h.raw[0].valores).toEqual([13]);
    });

    it('sin cortes -> tiene false; sede ajena -> 403', async () => {
        h.hayCorte = false;
        expect((await llamar('/tiene-kds', { idsede: 13 })).body).toEqual({ tiene: false });
        expect((await llamar('/tiene-kds', { idsede: 99 })).code).toBe(403);
    });
});
