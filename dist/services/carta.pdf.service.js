"use strict";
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
exports.optimizarPdfCarta = exports.argsGhostscript = exports.convieneReemplazar = exports.esPdf = exports.umbralPdfBytes = void 0;
// Carta en PDF: si pesa mucho se comprime con Ghostscript (binario del sistema,
// `apt install ghostscript`; sin dep npm). /printer = imágenes a 300 dpi y el
// texto sigue vectorial: a la vista es la misma carta, solo más liviana para
// WhatsApp. Falla-abierto: si gs no está o algo falla, queda el PDF original.
var axios_1 = __importDefault(require("axios"));
var child_process_1 = require("child_process");
var util_1 = require("util");
var promises_1 = require("fs/promises");
var os_1 = require("os");
var path_1 = require("path");
var client_s3_1 = require("@aws-sdk/client-s3");
var carta_indice_service_1 = require("./carta.indice.service");
var logger_1 = require("../utils/logger");
var MB = 1024 * 1024;
var bucket = function () { return process.env.AWS_BUCKET_NAME || 'papaya-comercio-files'; };
var region = function () { return process.env.AWS_REGION || 'us-east-2'; };
// descarga + gs < 150s del panel, para que el toast refleje el resultado real
var DESCARGA_TIMEOUT_MS = 45000;
var GS_TIMEOUT_MS = 90000;
var MAX_DESCARGA_BYTES = 100 * MB; // tope de documento de WhatsApp
// Solo se reemplaza si ahorra al menos 10%: recomprimir por migajas no vale el riesgo.
var GANANCIA_MINIMA = 0.9;
// Umbral desde el que se intenta comprimir (env CARTA_PDF_UMBRAL_MB, default 5).
var umbralPdfBytes = function () {
    var n = Number(process.env.CARTA_PDF_UMBRAL_MB);
    return (Number.isFinite(n) && n > 0 ? n : 5) * MB;
};
exports.umbralPdfBytes = umbralPdfBytes;
var esPdf = function (archivo) { return /\.pdf$/i.test(String(archivo || '')); };
exports.esPdf = esPdf;
var convieneReemplazar = function (original, comprimido) {
    return comprimido > 0 && comprimido < original * GANANCIA_MINIMA;
};
exports.convieneReemplazar = convieneReemplazar;
var argsGhostscript = function (entrada, salida) { return [
    '-sDEVICE=pdfwrite', '-dCompatibilityLevel=1.5', '-dPDFSETTINGS=/printer',
    '-dSAFER', '-dNOPAUSE', '-dQUIET', '-dBATCH',
    "-sOutputFile=".concat(salida),
    entrada
]; };
exports.argsGhostscript = argsGhostscript;
var run = (0, util_1.promisify)(child_process_1.execFile);
var comprimirConGhostscript = function (pdf) { return __awaiter(void 0, void 0, void 0, function () {
    var dir, entrada, salida;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0: return [4 /*yield*/, (0, promises_1.mkdtemp)((0, path_1.join)((0, os_1.tmpdir)(), 'carta-pdf-'))];
            case 1:
                dir = _a.sent();
                _a.label = 2;
            case 2:
                _a.trys.push([2, , 6, 8]);
                entrada = (0, path_1.join)(dir, 'in.pdf'), salida = (0, path_1.join)(dir, 'out.pdf');
                return [4 /*yield*/, (0, promises_1.writeFile)(entrada, pdf)];
            case 3:
                _a.sent();
                return [4 /*yield*/, run(process.env.GS_BIN || 'gs', (0, exports.argsGhostscript)(entrada, salida), { timeout: GS_TIMEOUT_MS, maxBuffer: 10 * MB })];
            case 4:
                _a.sent();
                return [4 /*yield*/, (0, promises_1.readFile)(salida)];
            case 5: return [2 /*return*/, _a.sent()];
            case 6: return [4 /*yield*/, (0, promises_1.rm)(dir, { recursive: true, force: true })];
            case 7:
                _a.sent();
                return [7 /*endfinally*/];
            case 8: return [2 /*return*/];
        }
    });
}); };
var depsReales = {
    descargar: function (url) { return __awaiter(void 0, void 0, void 0, function () {
        var r;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0: return [4 /*yield*/, axios_1["default"].get(url, { responseType: 'arraybuffer', timeout: DESCARGA_TIMEOUT_MS, maxContentLength: MAX_DESCARGA_BYTES })];
                case 1:
                    r = _a.sent();
                    return [2 /*return*/, Buffer.from(r.data)];
            }
        });
    }); },
    comprimir: comprimirConGhostscript,
    subir: function (archivo, pdf) { return __awaiter(void 0, void 0, void 0, function () {
        var s3;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    s3 = new client_s3_1.S3Client({ region: region() });
                    return [4 /*yield*/, s3.send(new client_s3_1.PutObjectCommand({
                            Bucket: bucket(), Key: "files-bot/".concat(archivo), Body: pdf, ContentType: 'application/pdf'
                        }))];
                case 1:
                    _a.sent();
                    return [2 /*return*/];
            }
        });
    }); }
};
// ponytail: cola global, un PDF a la vez (el EC2 es compartido: 2-3 gs en paralelo
// con PDFs de 100 MB en memoria arriesgan OOM). Si la espera molesta, pasar a N.
var cola = Promise.resolve();
var enCola = function (fn) {
    var p = cola.then(fn, fn);
    cola = p["catch"](function () { return undefined; });
    return p;
};
var optimizarPdfCarta = function (archivo, deps) {
    if (deps === void 0) { deps = depsReales; }
    return enCola(function () { return optimizar(archivo, deps); });
};
exports.optimizarPdfCarta = optimizarPdfCarta;
var optimizar = function (archivo, deps) { return __awaiter(void 0, void 0, void 0, function () {
    var original, antes, comprimido, despues, e_1;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                _a.trys.push([0, 4, , 5]);
                return [4 /*yield*/, deps.descargar((0, carta_indice_service_1.urlCartaBase)(archivo))];
            case 1:
                original = _a.sent();
                antes = original.length;
                if (antes <= (0, exports.umbralPdfBytes)())
                    return [2 /*return*/, { optimizado: false, motivo: 'liviano', antes: antes }];
                return [4 /*yield*/, deps.comprimir(original)];
            case 2:
                comprimido = _a.sent();
                despues = comprimido.length;
                if (!(0, exports.convieneReemplazar)(antes, despues))
                    return [2 /*return*/, { optimizado: false, motivo: 'sin_ganancia', antes: antes, despues: despues }];
                return [4 /*yield*/, deps.subir(archivo, comprimido)];
            case 3:
                _a.sent();
                logger_1.logger.info("[carta-pdf] ".concat(archivo, ": ").concat(antes, " -> ").concat(despues, " bytes"));
                return [2 /*return*/, { optimizado: true, antes: antes, despues: despues }];
            case 4:
                e_1 = _a.sent();
                logger_1.logger.warn('[carta-pdf] no se pudo optimizar, queda el original (¿falta ghostscript?)', e_1);
                return [2 /*return*/, { optimizado: false, motivo: 'error' }];
            case 5: return [2 /*return*/];
        }
    });
}); };
