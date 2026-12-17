"use strict";
var __makeTemplateObject = (this && this.__makeTemplateObject) || function (cooked, raw) {
    if (Object.defineProperty) { Object.defineProperty(cooked, "raw", { value: raw }); } else { cooked.raw = raw; }
    return cooked;
};
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g;
    return g = { next: verb(0), "throw": verb(1), "return": verb(2) }, typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
exports.__esModule = true;
exports.zonaDe = exports.mapearFila = void 0;
// Dashboard: estadisticas de produccion del KDS (pantalla de cocina) por rango de fechas.
// Spec: docs/superpowers/specs/2026-11-28-kds-estadisticas-design.md del POS legacy.
//
// Como dash-encuestas, la sede pedida se valida contra las sedes del token.
// $queryRaw de Prisma solo lee el PRIMER resultset de un CALL (y con claves posicionales f0..fN), por eso se llama
// sp_kds_estadisticas_uno una vez por resultset. Sin $transaction: el SP usa tablas temporales y cada llamada
// las rearma (no hace falta la misma conexion).
var express = __importStar(require("express"));
var prisma_1 = __importDefault(require("../../utils/prisma"));
var encuestas_1 = require("./encuestas");
var encuesta_dash_service_1 = require("../../services/encuesta.dash.service");
var logger_1 = require("../../utils/logger");
var router = express.Router();
var ZONA_RE = /^[0-9,]*\|[0-9,]*$/;
// columnas de cada resultset de sp_kds_estadisticas_uno, en orden (ver migracion 091 del legacy)
var COLUMNAS = {
    1: ['platos', 'cortes', 'cortes_completos', 'prom_plato_seg', 'prom_corte_seg', 'mejor_corte_seg', 'prom_cola_seg', 'pct_a_tiempo'],
    2: ['iditem', 'descripcion', 'unidades', 'prom_seg', 'peor_seg'],
    3: ['hora', 'platos', 'prom_seg'],
    4: ['zona_key', 'zonas_nombre', 'platos', 'prom_seg', 'pct_a_tiempo'],
    5: ['dia', 'platos', 'prom_seg']
};
var valor = function (v) {
    if (typeof v === 'bigint')
        return Number(v);
    if (v instanceof Date)
        return v.toISOString().slice(0, 10); // DATE de MySQL llega como medianoche UTC
    return v;
};
/** Fila con claves f0..fN (o ya con nombre) -> objeto con los nombres de columna del set. */
var mapearFila = function (fila, columnas) {
    var posicional = 'f0' in fila;
    return columnas.reduce(function (o, col, i) {
        var _a;
        return (__assign(__assign({}, o), (_a = {}, _a[col] = valor(posicional ? fila["f".concat(i)] : fila[col]), _a)));
    }, {});
};
exports.mapearFila = mapearFila;
var zonaDe = function (z) { return (typeof z === 'string' && z.length <= 120 && ZONA_RE.test(z) ? z : ''); };
exports.zonaDe = zonaDe;
var sesionKds = function (req) {
    try {
        return (0, encuestas_1.sesionDe)(req);
    }
    catch (_a) {
        throw new encuesta_dash_service_1.ErrorDash(403, 'Tu sesión no tiene acceso a estas estadísticas. Vuelve a iniciar sesión.');
    }
};
var responder = function (res, fn, contexto) {
    return fn().then(function (datos) { return res.status(200).json(datos); }, function (e) {
        if (e instanceof encuesta_dash_service_1.ErrorDash)
            return res.status(e.status).json({ error: e.message });
        logger_1.logger.error("[dash-kds] ".concat(contexto, ":"), e);
        return res.status(500).json({ error: 'No se pudieron cargar las estadísticas de cocina.' });
    });
};
router.get('/', function (_req, res) { res.status(200).json({ message: 'Estás conectado al api dash KDS' }); });
router.post('/get-estadisticas', function (req, res) { return responder(res, function () { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, _a, inicio, fin, zona, sets, _loop_1, _i, _b, set;
    var _c, _d, _e, _f, _g;
    return __generator(this, function (_h) {
        switch (_h.label) {
            case 0:
                idsede = (0, encuestas_1.sedePermitida)(sesionKds(req), (_c = req.body) === null || _c === void 0 ? void 0 : _c.idsede);
                _a = (0, encuestas_1.rangoDe)((_d = req.body) === null || _d === void 0 ? void 0 : _d.params), inicio = _a.inicio, fin = _a.fin;
                zona = (0, exports.zonaDe)((_f = (_e = req.body) === null || _e === void 0 ? void 0 : _e.params) === null || _f === void 0 ? void 0 : _f.zona_key);
                sets = [];
                _loop_1 = function (set) {
                    var filas;
                    return __generator(this, function (_j) {
                        switch (_j.label) {
                            case 0: return [4 /*yield*/, prisma_1["default"].$queryRawUnsafe('CALL sp_kds_estadisticas_uno(?,?,?,?,?)', idsede, zona, inicio, fin, set)];
                            case 1:
                                filas = (_j.sent());
                                sets.push(filas.map(function (f) { return (0, exports.mapearFila)(f, COLUMNAS[set]); }));
                                return [2 /*return*/];
                        }
                    });
                };
                _i = 0, _b = [1, 2, 3, 4, 5];
                _h.label = 1;
            case 1:
                if (!(_i < _b.length)) return [3 /*break*/, 4];
                set = _b[_i];
                return [5 /*yield**/, _loop_1(set)];
            case 2:
                _h.sent();
                _h.label = 3;
            case 3:
                _i++;
                return [3 /*break*/, 1];
            case 4: return [2 /*return*/, { resumen: (_g = sets[0][0]) !== null && _g !== void 0 ? _g : null, lentos: sets[1], por_hora: sets[2], por_zona: sets[3], por_dia: sets[4] }];
        }
    });
}); }, 'get-estadisticas'); });
// para mostrar u ocultar la seccion KDS: la sede uso la pantalla de cocina en los ultimos 30 dias
router.post('/tiene-kds', function (req, res) { return responder(res, function () { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, filas;
    var _a;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                idsede = (0, encuestas_1.sedePermitida)(sesionKds(req), (_a = req.body) === null || _a === void 0 ? void 0 : _a.idsede);
                return [4 /*yield*/, prisma_1["default"].$queryRaw(templateObject_1 || (templateObject_1 = __makeTemplateObject(["SELECT 1 FROM kds_corte WHERE idsede = ", " AND fecha_hora >= NOW() - INTERVAL 30 DAY LIMIT 1"], ["SELECT 1 FROM kds_corte WHERE idsede = ", " AND fecha_hora >= NOW() - INTERVAL 30 DAY LIMIT 1"])), idsede)];
            case 1:
                filas = _b.sent();
                return [2 /*return*/, { tiene: filas.length > 0 }];
        }
    });
}); }, 'tiene-kds'); });
exports["default"] = router;
var templateObject_1;
