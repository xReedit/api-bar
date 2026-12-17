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
var express = __importStar(require("express"));
var prisma_1 = __importDefault(require("../utils/prisma"));
var utils_1 = require("../utils/utils");
var cocinar_pedido_1 = require("../services/cocinar.pedido");
var reglas_negocio_1 = require("../services/reglas-negocio");
var client_s3_1 = require("@aws-sdk/client-s3");
var s3_request_presigner_1 = require("@aws-sdk/s3-request-presigner");
var carta_indice_service_1 = require("../services/carta.indice.service");
var carta_tachado_service_1 = require("../services/carta.tachado.service");
var carta_pdf_service_1 = require("../services/carta.pdf.service");
var auth_1 = require("../middleware/auth");
var telefono_1 = require("../services/telefono");
var logger_1 = require("../utils/logger");
var router = express.Router();
router.get("/", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    return __generator(this, function (_a) {
        res.status(200).json({ message: 'Estás conectado al api chat-bot' });
        return [2 /*return*/];
    });
}); });
// URL prefirmada para subir la carta (imagen o PDF) a S3. Reemplaza las
// credenciales AWS que vivían en el navegador (panel Piter): ahora las keys
// están solo en el env del server y la URL solo permite PUT de un jpeg o pdf al
// prefijo files-bot/ por 60 segundos.
// `auth` por ruta: sin él, cualquiera podía mintear PUTs firmados y pisar
// cualquier imagen de files-bot/ (incluida la carta que el bot reenvía a los
// clientes). El panel ya manda Authorization: Bearer en esta llamada.
router.post('/presign-upload', auth_1.auth, function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var safeName, bucket, region, s3, key, uploadUrl, error_1;
    var _a;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                _b.trys.push([0, 2, , 3]);
                safeName = String(((_a = req.body) === null || _a === void 0 ? void 0 : _a.fileName) || '').replace(/[^a-zA-Z0-9._-]/g, '');
                // Solo imágenes o PDF: la URL firmada fija el ContentType, pero el nombre
                // también debe serlo (evita colar .html/.js servidos desde el bucket público).
                if (!safeName || !/\.(jpe?g|png|pdf)$/i.test(safeName)) {
                    return [2 /*return*/, res.status(400).json({ success: false, error: 'fileName inválido' })];
                }
                if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
                    logger_1.logger.error('presign-upload: faltan AWS_ACCESS_KEY_ID/AWS_SECRET_ACCESS_KEY en el env');
                    return [2 /*return*/, res.status(500).json({ success: false, error: 'S3 no configurado en el servidor' })];
                }
                bucket = process.env.AWS_BUCKET_NAME || 'papaya-comercio-files';
                region = process.env.AWS_REGION || 'us-east-2';
                s3 = new client_s3_1.S3Client({ region: region });
                key = "files-bot/".concat(safeName);
                return [4 /*yield*/, (0, s3_request_presigner_1.getSignedUrl)(s3, 
                    // el panel debe mandar este mismo Content-Type en el PUT (va firmado)
                    new client_s3_1.PutObjectCommand({ Bucket: bucket, Key: key, ContentType: (0, carta_pdf_service_1.esPdf)(safeName) ? 'application/pdf' : 'image/jpeg' }), { expiresIn: 60 })];
            case 1:
                uploadUrl = _b.sent();
                res.status(200).json({
                    success: true,
                    uploadUrl: uploadUrl,
                    publicUrl: "https://".concat(bucket, ".s3.").concat(region, ".amazonaws.com/").concat(key)
                });
                return [3 /*break*/, 3];
            case 2:
                error_1 = _b.sent();
                logger_1.logger.error('Error en presign-upload:', error_1);
                res.status(500).json({ success: false, error: 'No se pudo generar la URL de subida' });
                return [3 /*break*/, 3];
            case 3: return [2 /*return*/];
        }
    });
}); });
// obtner la informacion de la sede
router.get("/get-sede/:idsede", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, rpt;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                idsede = req.params.idsede;
                return [4 /*yield*/, prisma_1["default"].sede.findMany({
                        where: { idsede: Number(idsede) },
                        select: {
                            idsede: true,
                            idorg: true,
                            nombre: true,
                            direccion: true,
                            ciudad: true,
                            telefono: true,
                            latitude: true,
                            longitude: true,
                            provincia: true,
                            departamento: true,
                            codigo_postal: true,
                            simbolo_moneda: true,
                            ruc_cpe: true,
                            razonsocial_cpe: true,
                            pwa_delivery_importe_min: true,
                            pwa_delivery_servicio_propio: true,
                            pwa_delivery_reparto_solo_app: true,
                            pwa_delivery_comercio_paga_entrega: true,
                            pwa_delivery_habilitar_llamar_repartidor_papaya: true,
                            pwa_delivery_habilitar_calc_costo_servicio_solo_app: true,
                            pwa_min_despacho: true,
                            id_api_comprobante: true,
                            metodo_pago_aceptados_chatbot: true,
                            numero_billetera_chatbot: true,
                            link_carta: true,
                            chatbot_run: true,
                            show_chatbot: true
                        }
                    })];
            case 1:
                rpt = _a.sent();
                res.status(200).send(rpt);
                return [2 /*return*/];
        }
    });
}); });
// ── Activación autoservicio del chatbot (venta automática) ──────────────────
// Sedes con show_chatbot='0' ven en Piter la página de venta; al confirmar el
// plan full la activación es inmediata: show_chatbot='1' + registro en
// chatbot_solicitud (estado 'atendida' con fecha/hora), que el dashboard del
// chatbot-go lista como historial de activaciones.
router.post("/activar-chatbot", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, sedes, error_2;
    var _a;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                idsede = Number((_a = req.body) === null || _a === void 0 ? void 0 : _a.idsede);
                if (!Number.isInteger(idsede) || idsede <= 0) {
                    return [2 /*return*/, res.status(400).json({ success: false, error: 'idsede es obligatorio' })];
                }
                _b.label = 1;
            case 1:
                _b.trys.push([1, 5, , 6]);
                return [4 /*yield*/, prisma_1["default"].$queryRaw(templateObject_1 || (templateObject_1 = __makeTemplateObject(["\n            SELECT idsede, show_chatbot FROM sede WHERE idsede = ", " LIMIT 1"], ["\n            SELECT idsede, show_chatbot FROM sede WHERE idsede = ", " LIMIT 1"])), idsede)];
            case 2:
                sedes = _b.sent();
                if (!sedes.length) {
                    return [2 /*return*/, res.status(404).json({ success: false, error: 'sede no encontrada' })];
                }
                if (sedes[0].show_chatbot === '1') {
                    return [2 /*return*/, res.status(200).json({ success: true, activado: true, ya_activo: true })];
                }
                return [4 /*yield*/, prisma_1["default"].$executeRaw(templateObject_2 || (templateObject_2 = __makeTemplateObject(["\n            UPDATE sede SET show_chatbot = '1' WHERE idsede = ", ""], ["\n            UPDATE sede SET show_chatbot = '1' WHERE idsede = ", ""])), idsede)];
            case 3:
                _b.sent();
                return [4 /*yield*/, prisma_1["default"].$executeRaw(templateObject_3 || (templateObject_3 = __makeTemplateObject(["\n            INSERT INTO chatbot_solicitud (idsede, estado, atendido_en)\n            VALUES (", ", 'atendida', NOW())"], ["\n            INSERT INTO chatbot_solicitud (idsede, estado, atendido_en)\n            VALUES (", ", 'atendida', NOW())"])), idsede)];
            case 4:
                _b.sent();
                logger_1.logger.info('chatbot activado (autoservicio)', { idsede: idsede });
                res.status(200).json({ success: true, activado: true });
                return [3 /*break*/, 6];
            case 5:
                error_2 = _b.sent();
                logger_1.logger.error('activar-chatbot:', error_2);
                res.status(500).json({ success: false, error: 'no se pudo activar el chatbot' });
                return [3 /*break*/, 6];
            case 6: return [2 /*return*/];
        }
    });
}); });
// busca cliente por el numero de telefono
router.get("/cliente/:telefono/:idsede", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var _a, telefono, idsede, telefono_cliente, cliente, cliente_direcciones, lista_direcciones, cliente_direcciones_string, data;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                _a = req.params, telefono = _a.telefono, idsede = _a.idsede;
                telefono_cliente = telefono.replace(/\s/g, '');
                return [4 /*yield*/, prisma_1["default"].$queryRaw(templateObject_4 || (templateObject_4 = __makeTemplateObject(["SELECT c.idcliente, c.nombres, c.direccion, c.telefono FROM cliente c \n        INNER JOIN cliente_sede cs ON cs.idcliente = c.idcliente\n        WHERE cs.idsede = ", " AND REPLACE(c.telefono, ' ', '') LIKE ", ""], ["SELECT c.idcliente, c.nombres, c.direccion, c.telefono FROM cliente c \n        INNER JOIN cliente_sede cs ON cs.idcliente = c.idcliente\n        WHERE cs.idsede = ", " AND REPLACE(c.telefono, ' ', '') LIKE ", ""])), idsede, '%' + telefono_cliente + '%')];
            case 1:
                cliente = _b.sent();
                // sino se encuetra cliente salir
                if (cliente.length === 0) {
                    res.status(200).send(cliente);
                    return [2 /*return*/];
                }
                return [4 /*yield*/, prisma_1["default"].$queryRaw(templateObject_5 || (templateObject_5 = __makeTemplateObject(["SELECT cpd.idcliente_pwa_direccion, cpd.direccion, cpd.referencia, cpd.latitude, cpd.longitude \n            FROM cliente_pwa_direccion cpd\n            inner join cliente_sede cs on cs.idcliente = cpd.idcliente\n            inner join sede_costo_delivery scd on scd.idsede=cs.idsede\n            WHERE cpd.idcliente = ", " AND UPPER(scd.ciudades) LIKE CONCAT('%', UPPER(cpd.ciudad), '%')             \n            GROUP BY cpd.direccion\n            ORDER BY cpd.idcliente_pwa_direccion DESC"], ["SELECT cpd.idcliente_pwa_direccion, cpd.direccion, cpd.referencia, cpd.latitude, cpd.longitude \n            FROM cliente_pwa_direccion cpd\n            inner join cliente_sede cs on cs.idcliente = cpd.idcliente\n            inner join sede_costo_delivery scd on scd.idsede=cs.idsede\n            WHERE cpd.idcliente = ", " AND UPPER(scd.ciudades) LIKE CONCAT('%', UPPER(cpd.ciudad), '%')             \n            GROUP BY cpd.direccion\n            ORDER BY cpd.idcliente_pwa_direccion DESC"])), cliente[0].idcliente)];
            case 2:
                cliente_direcciones = _b.sent();
                lista_direcciones = [];
                cliente[0].pwa_direccion = 0;
                if (!(cliente_direcciones.length > 0)) return [3 /*break*/, 3];
                cliente[0].pwa_direccion = cliente_direcciones[0].idcliente_pwa_direccion;
                cliente_direcciones.forEach(function (element) {
                    lista_direcciones.push({
                        idcliente_pwa_direccion: element.idcliente_pwa_direccion,
                        direccion: element.direccion,
                        referencia: element.referencia,
                        latitude: element.latitude,
                        longitude: element.longitude
                    });
                });
                return [3 /*break*/, 5];
            case 3: return [4 /*yield*/, prisma_1["default"].$queryRaw(templateObject_6 || (templateObject_6 = __makeTemplateObject(["select c.idcliente, c.direccion, c.referencia \n            from cliente_sede cs \n            inner join cliente c on cs.idcliente = c.idcliente where c.idcliente=", " \n            GROUP by c.direccion"], ["select c.idcliente, c.direccion, c.referencia \n            from cliente_sede cs \n            inner join cliente c on cs.idcliente = c.idcliente where c.idcliente=", " \n            GROUP by c.direccion"])), cliente[0].idcliente)];
            case 4:
                cliente_direcciones_string = _b.sent();
                if (cliente_direcciones_string.length > 0) {
                    cliente_direcciones_string.forEach(function (element) {
                        lista_direcciones.push({
                            idcliente_pwa_direccion: 0,
                            direccion: element.direccion,
                            referencia: element.referencia,
                            latitude: '',
                            longitude: ''
                        });
                    });
                }
                _b.label = 5;
            case 5:
                // 4. retornar cliente con direcciones
                // solo enviamos los 7 primeros registros de la lista de direcciones
                lista_direcciones = lista_direcciones.slice(0, 7);
                data = [{
                        idcliente: cliente[0].idcliente,
                        nombres: cliente[0].nombres,
                        direccion: cliente[0].direccion,
                        telefono: cliente[0].telefono,
                        pwa_direccion: cliente[0].pwa_direccion,
                        direcciones: lista_direcciones
                    }];
                res.status(200).send(data);
                return [2 /*return*/];
        }
    });
}); });
// obtener horarios y dias de atención
router.get("/horarios/:idsede", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, rpt;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                idsede = req.params.idsede;
                return [4 /*yield*/, prisma_1["default"].categoria.findMany({
                        select: {
                            idcategoria: true,
                            idsede: true,
                            idorg: true,
                            descripcion: true,
                            hora_ini: true,
                            hora_fin: true,
                            dia_disponible: true,
                            visible_cliente: true,
                            url_carta: true
                        },
                        where: {
                            AND: {
                                idsede: Number(idsede),
                                estado: 0
                            }
                        }
                    })];
            case 1:
                rpt = _a.sent();
                res.status(200).send(rpt);
                return [2 /*return*/];
        }
    });
}); });
// horarios por dia y hora
// obtener los canales de consumot
router.get("/canales/:idsede", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, rpt;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                idsede = req.params.idsede;
                return [4 /*yield*/, prisma_1["default"].tipo_consumo.findMany({
                        where: { AND: {
                                idsede: Number(idsede),
                                estado: 0
                            } },
                        select: {
                            idtipo_consumo: true,
                            descripcion: true,
                            idimpresora: true,
                            estado: true,
                            titulo: true,
                            habilitado_chatbot: true
                        }
                    })];
            case 1:
                rpt = _a.sent();
                res.status(200).send(rpt);
                return [2 /*return*/];
        }
    });
}); });
// obtener los tipos de pago habilitados
router.get("/tipos-pago", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var rpt;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0: return [4 /*yield*/, prisma_1["default"].tipo_pago.findMany({
                    where: { AND: {
                            habilitado_chatbot: '1',
                            estado: 0
                        } },
                    select: {
                        idtipo_pago: true,
                        descripcion: true
                    }
                })];
            case 1:
                rpt = _a.sent();
                res.status(200).send(rpt);
                return [2 /*return*/];
        }
    });
}); });
// obtener listado de la secciones
router.get("/get-secciones-carta/:idsede", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, rpt, error_3;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                idsede = req.params.idsede;
                _a.label = 1;
            case 1:
                _a.trys.push([1, 3, , 4]);
                return [4 /*yield*/, prisma_1["default"].$queryRaw(templateObject_7 || (templateObject_7 = __makeTemplateObject(["SELECT s.descripcion, s.idseccion from carta_lista cl \n            inner join seccion s on cl.idseccion = s.idseccion \n            inner join carta c on cl.idcarta = c.idcarta \n            where c.idsede = ", "\n            GROUP by s.idseccion"], ["SELECT s.descripcion, s.idseccion from carta_lista cl \n            inner join seccion s on cl.idseccion = s.idseccion \n            inner join carta c on cl.idcarta = c.idcarta \n            where c.idsede = ", "\n            GROUP by s.idseccion"])), idsede)];
            case 2:
                rpt = _a.sent();
                res.status(200).send(rpt);
                return [3 /*break*/, 4];
            case 3:
                error_3 = _a.sent();
                res.status(500).send(error_3);
                return [3 /*break*/, 4];
            case 4: return [2 /*return*/];
        }
    });
}); });
router.get('/get-carta-establecimiento/:idsede', function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, rpt, data;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                idsede = req.params.idsede;
                return [4 /*yield*/, prisma_1["default"].$queryRaw(templateObject_8 || (templateObject_8 = __makeTemplateObject(["call porcedure_pwa_pedido_carta(0,", ",0)"], ["call porcedure_pwa_pedido_carta(0,", ",0)"
                        // remplazar nombre de las key de la respuesta
                    ])), idsede)];
            case 1:
                rpt = _a.sent();
                // remplazar nombre de las key de la respuesta
                try {
                    data = {
                        carta: rpt[0].f0,
                        bodega: rpt[0].f1,
                        promociones: rpt[0].f2
                    };
                    res.status(200).send(data);
                }
                catch (error) {
                    res.status(500).send(error);
                }
                return [2 /*return*/];
        }
    });
}); });
// obtener las reglas de la carta
router.get("/get-reglas-carta/:idsede/:idorg", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, idorg, rpt, data, error_4;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                idsede = req.params.idsede;
                idorg = req.params.idorg;
                _a.label = 1;
            case 1:
                _a.trys.push([1, 3, , 4]);
                return [4 /*yield*/, prisma_1["default"].$queryRaw(templateObject_9 || (templateObject_9 = __makeTemplateObject(["call procedure_pwa_reglas_carta_subtotales(", ",", ")"], ["call procedure_pwa_reglas_carta_subtotales(", ",", ")"
                        // remplazar nombre de las key de la respuesta
                    ])), idorg, idsede)];
            case 2:
                rpt = _a.sent();
                data = {
                    reglas: rpt[0].f0,
                    subtotales: rpt[0].f1
                };
                res.status(200).send(data);
                return [3 /*break*/, 4];
            case 3:
                error_4 = _a.sent();
                res.status(500).send(error_4);
                return [3 /*break*/, 4];
            case 4: return [2 /*return*/];
        }
    });
}); });
// obtner la configuracion de delivery de la sede
router.get("/get-config-delivery/:idsede", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, rptConsulta, _parametros, dataSend, _rpt;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                idsede = req.params.idsede;
                return [4 /*yield*/, prisma_1["default"].sede_costo_delivery.findMany({
                        where: {
                            AND: {
                                idsede: Number(idsede),
                                estado: '0'
                            }
                        }
                    })
                    // crea
                ];
            case 1:
                rptConsulta = _a.sent();
                if (!(rptConsulta.length === 0)) return [3 /*break*/, 3];
                _parametros = { "km_base": "2", "km_limite": "7", "km_base_costo": "3", "km_adicional_costo": "2", "obtener_coordenadas_del_cliente": "SI", "costo_fijo": "0" };
                dataSend = {
                    idsede: Number(idsede),
                    ciudades: '',
                    parametros: _parametros
                };
                return [4 /*yield*/, prisma_1["default"].sede_costo_delivery.create({
                        data: dataSend
                    })];
            case 2:
                _rpt = _a.sent();
                rptConsulta.push(_rpt);
                _a.label = 3;
            case 3:
                res.status(200).send(rptConsulta);
                return [2 /*return*/];
        }
    });
}); });
// obtener impresoras
router.get("/get-impresoras/:idsede", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, rpt;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                idsede = req.params.idsede;
                return [4 /*yield*/, prisma_1["default"].$queryRaw(templateObject_10 || (templateObject_10 = __makeTemplateObject(["select i.idimpresora, i.ip, i.descripcion, i.num_copias, i.papel_size, i.copia_local, i.var_margen_iz, i.var_size_font\n            ,cp.isprint_all_short, cp.isprint_cpe_short, cp.isprint_copy_short, cp.isprint_all_delivery\n            ,cp.pie_pagina_precuenta, cp.pie_pagina, cp.pie_pagina_comprobante, cp.isprint_subtotales_comanda, cp.var_size_font_tall_comanda\t\t\n        from conf_print cp \n            inner join impresora i using(idsede)\n        where cp.idsede = ", " and i.estado = 0"], ["select i.idimpresora, i.ip, i.descripcion, i.num_copias, i.papel_size, i.copia_local, i.var_margen_iz, i.var_size_font\n            ,cp.isprint_all_short, cp.isprint_cpe_short, cp.isprint_copy_short, cp.isprint_all_delivery\n            ,cp.pie_pagina_precuenta, cp.pie_pagina, cp.pie_pagina_comprobante, cp.isprint_subtotales_comanda, cp.var_size_font_tall_comanda\t\t\n        from conf_print cp \n            inner join impresora i using(idsede)\n        where cp.idsede = ", " and i.estado = 0"])), idsede)];
            case 1:
                rpt = _a.sent();
                res.status(200).send(rpt);
                return [2 /*return*/];
        }
    });
}); });
// obtener la impresora segun el tipo de consumo y la sede
router.get("/get-impresora-tipo-consumo/:idsede/:idimpresora", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var _a, idsede, idimpresora, rpt;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                _a = req.params, idsede = _a.idsede, idimpresora = _a.idimpresora;
                return [4 /*yield*/, prisma_1["default"].$queryRaw(templateObject_11 || (templateObject_11 = __makeTemplateObject(["select i.idimpresora, i.ip, i.descripcion, i.num_copias, i.papel_size, i.copia_local, i.var_margen_iz, i.var_size_font\n            ,cp.isprint_all_short, cp.isprint_cpe_short, cp.isprint_copy_short, cp.isprint_all_delivery\n            ,cp.pie_pagina_precuenta, cp.pie_pagina, cp.pie_pagina_comprobante, cp.isprint_subtotales_comanda, cp.var_size_font_tall_comanda\t\t\n        from conf_print cp \n            inner join impresora i using(idsede)\n        where cp.idsede = ", " and i.estado = 0 and i.idimpresora = ", ""], ["select i.idimpresora, i.ip, i.descripcion, i.num_copias, i.papel_size, i.copia_local, i.var_margen_iz, i.var_size_font\n            ,cp.isprint_all_short, cp.isprint_cpe_short, cp.isprint_copy_short, cp.isprint_all_delivery\n            ,cp.pie_pagina_precuenta, cp.pie_pagina, cp.pie_pagina_comprobante, cp.isprint_subtotales_comanda, cp.var_size_font_tall_comanda\t\t\n        from conf_print cp \n            inner join impresora i using(idsede)\n        where cp.idsede = ", " and i.estado = 0 and i.idimpresora = ", ""])), idsede, idimpresora)];
            case 1:
                rpt = _b.sent();
                res.status(200).send(rpt);
                return [2 /*return*/];
        }
    });
}); });
// seccion que mas piden
router.get("/get-seccion-mas-piden/:idsede", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, rpt;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                idsede = req.params.idsede;
                return [4 /*yield*/, prisma_1["default"].$queryRaw(templateObject_12 || (templateObject_12 = __makeTemplateObject(["select cast(pd.idseccion as char(10)) idseccion, cast(COUNT(p.idpedido) as char(10)) cantidad_seccion  from pedido p\ninner join pedido_detalle pd using (idpedido)\nwhere p.fecha_hora >= date_add(curdate(), INTERVAL -3 DAY) and p.idsede = ", "\ngroup by pd.idseccion\norder by COUNT(p.idpedido) desc limit 2"], ["select cast(pd.idseccion as char(10)) idseccion, cast(COUNT(p.idpedido) as char(10)) cantidad_seccion  from pedido p\ninner join pedido_detalle pd using (idpedido)\nwhere p.fecha_hora >= date_add(curdate(), INTERVAL -3 DAY) and p.idsede = ", "\ngroup by pd.idseccion\norder by COUNT(p.idpedido) desc limit 2"])), Number(idsede))];
            case 1:
                rpt = _a.sent();
                res.status(200).send(rpt);
                return [2 /*return*/];
        }
    });
}); });
// obnter el comprobante electronico
router.get('/get-comprobante-electronico/:idsede/:dni/:serie/:numero/:fecha', function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var _a, idsede, dni, serie, numero, fecha, isSearchByFecha, _dataSend, rpt, external_id, numero_comprobante, _rpt;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                _a = req.params, idsede = _a.idsede, dni = _a.dni, serie = _a.serie, numero = _a.numero, fecha = _a.fecha;
                isSearchByFecha = fecha == '' || fecha == '0' ? false : true;
                fecha = isSearchByFecha ? (0, utils_1.fechaGuionASlash)(fecha) : '';
                _dataSend = {
                    idsede: Number(idsede),
                    dni: dni,
                    serie: serie,
                    numero: numero,
                    fecha: fecha,
                    isSearchByFecha: isSearchByFecha ? 1 : 0
                };
                return [4 /*yield*/, prisma_1["default"].$queryRaw(templateObject_13 || (templateObject_13 = __makeTemplateObject(["call procedure_chatbot_getidexternal_comprobante(", ")"], ["call procedure_chatbot_getidexternal_comprobante(", ")"])), JSON.stringify(_dataSend))];
            case 1:
                rpt = _b.sent();
                if (rpt.length > 0) {
                    external_id = rpt[0].f0;
                    numero_comprobante = rpt[0].f1;
                    _rpt = {
                        success: true,
                        external_id: external_id,
                        numero_comprobante: numero_comprobante
                    };
                    res.status(200).send(_rpt);
                }
                else {
                    res.status(500).send({
                        success: false
                    });
                }
                return [2 /*return*/];
        }
    });
}); });
// actualizar carta
router.put('/update-carta/:id', function (req, res, next) { return __awaiter(void 0, void 0, void 0, function () {
    var id, dataBody, rpt;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                id = req.params.id;
                dataBody = req.body;
                return [4 /*yield*/, prisma_1["default"].categoria.updateMany({
                        data: dataBody,
                        where: {
                            idcategoria: Number(id)
                        }
                    })];
            case 1:
                rpt = _a.sent();
                res.status(200).send(rpt);
                return [2 /*return*/];
        }
    });
}); });
router.put('/update-canal-consumo/:id', function (req, res, next) { return __awaiter(void 0, void 0, void 0, function () {
    var id, dataBody, rpt;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                id = req.params.id;
                dataBody = req.body;
                return [4 /*yield*/, prisma_1["default"].tipo_consumo.updateMany({
                        data: dataBody,
                        where: {
                            idtipo_consumo: Number(id)
                        }
                    })];
            case 1:
                rpt = _a.sent();
                res.status(200).send(rpt);
                return [2 /*return*/];
        }
    });
}); });
// update metodo_pago_aceptados_chatbot por la sede
router.put('/update-tipo-pago-sede/:id', function (req, res, next) { return __awaiter(void 0, void 0, void 0, function () {
    var id, dataBody, rpt;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                id = req.params.id;
                dataBody = req.body;
                return [4 /*yield*/, prisma_1["default"].sede.updateMany({
                        data: dataBody,
                        where: {
                            idsede: Number(id)
                        }
                    })];
            case 1:
                rpt = _a.sent();
                res.status(200).send(rpt);
                return [2 /*return*/];
        }
    });
}); });
// guardar datos del delivery update-config-delivery
router.put('/update-config-delivery/:id', function (req, res, next) { return __awaiter(void 0, void 0, void 0, function () {
    var id, dataBody, _a, texto, error, titular, rpt, error_5;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                id = req.params.id;
                dataBody = req.body;
                // Las reglas del local son texto libre que termina dentro del system prompt
                // del bot: se validan aquí y no solo en el panel, porque este endpoint no
                // tiene auth y el frontend no es una barrera.
                if ((dataBody === null || dataBody === void 0 ? void 0 : dataBody.parametros) && 'reglas_negocio' in dataBody.parametros) {
                    _a = (0, reglas_negocio_1.validarReglas)(dataBody.parametros.reglas_negocio), texto = _a.texto, error = _a.error;
                    if (error)
                        return [2 /*return*/, res.status(400).send({ error: error })];
                    dataBody.parametros = __assign(__assign({}, dataBody.parametros), { reglas_negocio: texto });
                }
                // El titular de la billetera también termina dentro del system prompt del
                // bot: solo letras/espacios/puntos/apóstrofes, máx 60. Endpoint sin auth.
                if ((dataBody === null || dataBody === void 0 ? void 0 : dataBody.parametros) && 'titular_billetera_chatbot' in dataBody.parametros) {
                    titular = String(dataBody.parametros.titular_billetera_chatbot || '')
                        .replace(/[^\p{L}\s.'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 60);
                    dataBody.parametros = __assign(__assign({}, dataBody.parametros), { titular_billetera_chatbot: titular });
                }
                _b.label = 1;
            case 1:
                _b.trys.push([1, 3, 4, 5]);
                return [4 /*yield*/, prisma_1["default"].sede_costo_delivery.updateMany({
                        data: dataBody,
                        where: {
                            idsede_costo_delivery: Number(id)
                        }
                    })];
            case 2:
                rpt = _b.sent();
                res.status(200).send(rpt);
                return [3 /*break*/, 5];
            case 3:
                error_5 = _b.sent();
                res.status(500).send({ error: 'error al actualizar update-config-delivery.' });
                return [3 /*break*/, 5];
            case 4: return [7 /*endfinally*/];
            case 5: return [2 /*return*/];
        }
    });
}); });
// guardar datos del delivery update-config-delivery
router.post('/create-config-delivery', function (req, res, next) { return __awaiter(void 0, void 0, void 0, function () {
    var dataBody, rpt;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                dataBody = req.body;
                return [4 /*yield*/, prisma_1["default"].sede_costo_delivery.create({
                        data: dataBody
                    })];
            case 1:
                rpt = _a.sent();
                res.status(200).send(rpt);
                return [2 /*return*/];
        }
    });
}); });
// from bot - guardar en chatbot_cliente los datos para ser recuperados en la tienda en linea
router.post('/create-history-chatbot-cliente', function (req, res, next) { return __awaiter(void 0, void 0, void 0, function () {
    var dataBody, rpt;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                dataBody = __assign(__assign({}, req.body), { fecha: new Date().toISOString().slice(0, 19).replace('T', ' ') });
                return [4 /*yield*/, prisma_1["default"].chatbot_cliente.create({
                        data: dataBody
                    })];
            case 1:
                rpt = _a.sent();
                res.status(200).send(rpt);
                return [2 /*return*/];
        }
    });
}); });
router.get("/get-user-bot/:idsede", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, rpt;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                idsede = req.params.idsede;
                return [4 /*yield*/, prisma_1["default"].usuario.findMany({
                        where: { AND: {
                                idsede: Number(idsede),
                                isbot: '1'
                            } },
                        select: {
                            idusuario: true,
                            nombres: true
                        }
                    })];
            case 1:
                rpt = _a.sent();
                res.status(200).send(rpt);
                return [2 /*return*/];
        }
    });
}); });
// cambiar nombre del cliente
router.put('/change-name-cliente', function (req, res, next) { return __awaiter(void 0, void 0, void 0, function () {
    var dataBody, rpt;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                dataBody = __assign({}, req.body);
                return [4 /*yield*/, prisma_1["default"].cliente.update({
                        data: {
                            nombres: dataBody.nombres
                        },
                        where: {
                            idcliente: Number(dataBody.idcliente)
                        }
                    })];
            case 1:
                rpt = _a.sent();
                res.status(200).send(rpt);
                return [2 /*return*/];
        }
    });
}); });
// cambiar nombre del cliente
router.put('/change-name-cliente', function (req, res, next) { return __awaiter(void 0, void 0, void 0, function () {
    var dataBody, rpt;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                dataBody = __assign({}, req.body);
                return [4 /*yield*/, prisma_1["default"].cliente.update({
                        data: {
                            nombres: dataBody.nombres
                        },
                        where: {
                            idcliente: Number(dataBody.idcliente)
                        }
                    })];
            case 1:
                rpt = _a.sent();
                res.status(200).send(rpt);
                return [2 /*return*/];
        }
    });
}); });
// INTERACCION CON GPTS - PITER
// obtener la carta
router.get("/get-carta/:idsede", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, rpt;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                idsede = req.params.idsede;
                return [4 /*yield*/, prisma_1["default"].$queryRaw(templateObject_14 || (templateObject_14 = __makeTemplateObject(["select cll.idcarta_lista, cll.idcarta, cll.idseccion, cll.iditem, s.descripcion descripcion_seccion, i.descripcion, i.detalle as receta, cll.precio, \n\t\tIF(cll.cantidad='SP',(IFNULL(( SELECT FLOOR(if (sum(i1.necesario) >= 1,\n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\tif(i1.viene_de='1', min(cast(p1.stock as SIGNED)), \n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\tmin(cast(ps.stock as SIGNED)))\n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t,if(i1.viene_de='1', cast(p1.stock as SIGNED), \n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\tcast(ps.stock as SIGNED))) /i1.cantidad)  cantidad \n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t  FROM item_ingrediente AS i1 \n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t  \tleft JOIN porcion AS p1 ON i1.idporcion=p1.idporcion \n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\tleft JOIN producto_stock ps on ps.idproducto_stock = i1.idproducto_stock \n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t  WHERE i1.iditem=cll.iditem GROUP BY i1.iditem, i1.necesario ORDER BY i1.necesario desc, i1.iditem_ingrediente limit 1)\n\t\t\t\t\t\t\t\t\t\t\t,IFNULL((SELECT sum(FLOOR(p1.stock/i1.cantidad)) \n\t\t\t\t\t\t\t\t\t\t\t\tFROM item_subitem_content ic\n\t\t\t\t\t\t\t\t\t\t\t\tinner join item_subitem AS i1 on ic.iditem_subitem_content = i1.iditem_subitem_content and i1.estado=0\n\t\t\t\t\t\t\t\t\t\t\t\tINNER JOIN porcion AS p1 ON i1.idporcion=p1.idporcion \n\t\t\t\t\t\t\t\t\t\t\t\tWHERE i1.iditem_subitem_content=( \t\t\t\t\t\t\t\t\t\t\t\t\t\n\t\t\t\t\t\t\t\t\t\t\t\t\tSELECT iditem_subitem_content from item_subitem_content_detalle where iditem = cll.iditem and estado = 0 order by iditem_subitem_content_detalle limit 1\n\t\t\t\t\t\t\t\t\t\t\t\t)\t\t\t\t\t\t\t\t\t\t\t\n\t\t\t\t\t\t\t\t\t\t\t),0)\n\t\t\t\t\t\t\t\t\t\t\t)),if(cll.cantidad = 'ND', 1000, cll.cantidad)) as stock \n\tfrom carta_lista cll\n        inner join item i on i.iditem = cll.iditem \n        inner join seccion s on s.idseccion = cll.idseccion\n        inner JOIN carta c on c.idcarta = cll.idcarta \n        inner join categoria as catt on catt.idcategoria = c.idcategoria\n        where c.idsede = ", " and (catt.estado = 0 AND catt.visible_cliente=1 and (catt.url_carta <> '' AND catt.url_carta IS NOT NULL)) and i.estado=0 and cll.is_visible_cliente = 0 and s.is_visible_cliente=0"], ["select cll.idcarta_lista, cll.idcarta, cll.idseccion, cll.iditem, s.descripcion descripcion_seccion, i.descripcion, i.detalle as receta, cll.precio, \n\t\tIF(cll.cantidad='SP',(IFNULL(( SELECT FLOOR(if (sum(i1.necesario) >= 1,\n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\tif(i1.viene_de='1', min(cast(p1.stock as SIGNED)), \n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\tmin(cast(ps.stock as SIGNED)))\n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t,if(i1.viene_de='1', cast(p1.stock as SIGNED), \n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\tcast(ps.stock as SIGNED))) /i1.cantidad)  cantidad \n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t  FROM item_ingrediente AS i1 \n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t  \tleft JOIN porcion AS p1 ON i1.idporcion=p1.idporcion \n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\tleft JOIN producto_stock ps on ps.idproducto_stock = i1.idproducto_stock \n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t  WHERE i1.iditem=cll.iditem GROUP BY i1.iditem, i1.necesario ORDER BY i1.necesario desc, i1.iditem_ingrediente limit 1)\n\t\t\t\t\t\t\t\t\t\t\t,IFNULL((SELECT sum(FLOOR(p1.stock/i1.cantidad)) \n\t\t\t\t\t\t\t\t\t\t\t\tFROM item_subitem_content ic\n\t\t\t\t\t\t\t\t\t\t\t\tinner join item_subitem AS i1 on ic.iditem_subitem_content = i1.iditem_subitem_content and i1.estado=0\n\t\t\t\t\t\t\t\t\t\t\t\tINNER JOIN porcion AS p1 ON i1.idporcion=p1.idporcion \n\t\t\t\t\t\t\t\t\t\t\t\tWHERE i1.iditem_subitem_content=( \t\t\t\t\t\t\t\t\t\t\t\t\t\n\t\t\t\t\t\t\t\t\t\t\t\t\tSELECT iditem_subitem_content from item_subitem_content_detalle where iditem = cll.iditem and estado = 0 order by iditem_subitem_content_detalle limit 1\n\t\t\t\t\t\t\t\t\t\t\t\t)\t\t\t\t\t\t\t\t\t\t\t\n\t\t\t\t\t\t\t\t\t\t\t),0)\n\t\t\t\t\t\t\t\t\t\t\t)),if(cll.cantidad = 'ND', 1000, cll.cantidad)) as stock \n\tfrom carta_lista cll\n        inner join item i on i.iditem = cll.iditem \n        inner join seccion s on s.idseccion = cll.idseccion\n        inner JOIN carta c on c.idcarta = cll.idcarta \n        inner join categoria as catt on catt.idcategoria = c.idcategoria\n        where c.idsede = ", " and (catt.estado = 0 AND catt.visible_cliente=1 and (catt.url_carta <> '' AND catt.url_carta IS NOT NULL)) and i.estado=0 and cll.is_visible_cliente = 0 and s.is_visible_cliente=0"])), idsede)];
            case 1:
                rpt = _a.sent();
                res.status(200).send(rpt);
                return [2 /*return*/];
        }
    });
}); });
router.get("/get-carta-by-seccion/:idsede/:idseccion", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var _a, idsede, idseccion, rpt;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                _a = req.params, idsede = _a.idsede, idseccion = _a.idseccion;
                return [4 /*yield*/, prisma_1["default"].$queryRaw(templateObject_15 || (templateObject_15 = __makeTemplateObject(["select cll.idcarta_lista, cll.idcarta, cll.idseccion, cll.iditem, s.descripcion descripcion_seccion, i.descripcion, i.detalle as receta, cll.precio, \n\t\tIF(cll.cantidad='SP',(IFNULL(( SELECT FLOOR(if (sum(i1.necesario) >= 1,\n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\tif(i1.viene_de='1', min(cast(p1.stock as SIGNED)), \n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\tmin(cast(ps.stock as SIGNED)))\n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t,if(i1.viene_de='1', cast(p1.stock as SIGNED), \n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\tcast(ps.stock as SIGNED))) /i1.cantidad)  cantidad \n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t  FROM item_ingrediente AS i1 \n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t  \tleft JOIN porcion AS p1 ON i1.idporcion=p1.idporcion \n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\tleft JOIN producto_stock ps on ps.idproducto_stock = i1.idproducto_stock \n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t  WHERE i1.iditem=cll.iditem GROUP BY i1.iditem, i1.necesario ORDER BY i1.necesario desc, i1.iditem_ingrediente limit 1)\n\t\t\t\t\t\t\t\t\t\t\t,IFNULL((SELECT sum(FLOOR(p1.stock/i1.cantidad)) \n\t\t\t\t\t\t\t\t\t\t\t\tFROM item_subitem_content ic\n\t\t\t\t\t\t\t\t\t\t\t\tinner join item_subitem AS i1 on ic.iditem_subitem_content = i1.iditem_subitem_content and i1.estado=0\n\t\t\t\t\t\t\t\t\t\t\t\tINNER JOIN porcion AS p1 ON i1.idporcion=p1.idporcion \n\t\t\t\t\t\t\t\t\t\t\t\tWHERE i1.iditem_subitem_content=( \t\t\t\t\t\t\t\t\t\t\t\t\t\n\t\t\t\t\t\t\t\t\t\t\t\t\tSELECT iditem_subitem_content from item_subitem_content_detalle where iditem = cll.iditem and estado = 0 order by iditem_subitem_content_detalle limit 1\n\t\t\t\t\t\t\t\t\t\t\t\t)\t\t\t\t\t\t\t\t\t\t\t\n\t\t\t\t\t\t\t\t\t\t\t),0)\n\t\t\t\t\t\t\t\t\t\t\t)),if(cll.cantidad = 'ND', 1000, cll.cantidad)) as stock \n\tfrom carta_lista cll\n        inner join item i on i.iditem = cll.iditem \n        inner join seccion s on s.idseccion = cll.idseccion\n        inner JOIN carta c on c.idcarta = cll.idcarta \n        inner join categoria as catt on catt.idcategoria = c.idcategoria\n        where (c.idsede = ", " and s.idseccion= ", ") and catt.estado = 0 and i.estado=0 and cll.is_visible_cliente = 0"], ["select cll.idcarta_lista, cll.idcarta, cll.idseccion, cll.iditem, s.descripcion descripcion_seccion, i.descripcion, i.detalle as receta, cll.precio, \n\t\tIF(cll.cantidad='SP',(IFNULL(( SELECT FLOOR(if (sum(i1.necesario) >= 1,\n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\tif(i1.viene_de='1', min(cast(p1.stock as SIGNED)), \n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\tmin(cast(ps.stock as SIGNED)))\n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t,if(i1.viene_de='1', cast(p1.stock as SIGNED), \n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\tcast(ps.stock as SIGNED))) /i1.cantidad)  cantidad \n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t  FROM item_ingrediente AS i1 \n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t  \tleft JOIN porcion AS p1 ON i1.idporcion=p1.idporcion \n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\tleft JOIN producto_stock ps on ps.idproducto_stock = i1.idproducto_stock \n\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t  WHERE i1.iditem=cll.iditem GROUP BY i1.iditem, i1.necesario ORDER BY i1.necesario desc, i1.iditem_ingrediente limit 1)\n\t\t\t\t\t\t\t\t\t\t\t,IFNULL((SELECT sum(FLOOR(p1.stock/i1.cantidad)) \n\t\t\t\t\t\t\t\t\t\t\t\tFROM item_subitem_content ic\n\t\t\t\t\t\t\t\t\t\t\t\tinner join item_subitem AS i1 on ic.iditem_subitem_content = i1.iditem_subitem_content and i1.estado=0\n\t\t\t\t\t\t\t\t\t\t\t\tINNER JOIN porcion AS p1 ON i1.idporcion=p1.idporcion \n\t\t\t\t\t\t\t\t\t\t\t\tWHERE i1.iditem_subitem_content=( \t\t\t\t\t\t\t\t\t\t\t\t\t\n\t\t\t\t\t\t\t\t\t\t\t\t\tSELECT iditem_subitem_content from item_subitem_content_detalle where iditem = cll.iditem and estado = 0 order by iditem_subitem_content_detalle limit 1\n\t\t\t\t\t\t\t\t\t\t\t\t)\t\t\t\t\t\t\t\t\t\t\t\n\t\t\t\t\t\t\t\t\t\t\t),0)\n\t\t\t\t\t\t\t\t\t\t\t)),if(cll.cantidad = 'ND', 1000, cll.cantidad)) as stock \n\tfrom carta_lista cll\n        inner join item i on i.iditem = cll.iditem \n        inner join seccion s on s.idseccion = cll.idseccion\n        inner JOIN carta c on c.idcarta = cll.idcarta \n        inner join categoria as catt on catt.idcategoria = c.idcategoria\n        where (c.idsede = ", " and s.idseccion= ", ") and catt.estado = 0 and i.estado=0 and cll.is_visible_cliente = 0"])), idsede, idseccion)];
            case 1:
                rpt = _b.sent();
                res.status(200).send(rpt);
                return [2 /*return*/];
        }
    });
}); });
// consultar stock de un item
router.get("/get-stock-item/:idsede/:iditem", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var _a, idsede, iditem, rpt;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                _a = req.params, idsede = _a.idsede, iditem = _a.iditem;
                return [4 /*yield*/, prisma_1["default"].$queryRaw(templateObject_16 || (templateObject_16 = __makeTemplateObject(["select cl.idcarta_lista, cl.idcarta, cl.idseccion, cl.iditem, i.descripcion, cl.precio, cl.cantidad as stock from carta_lista cl \n        inner join item i on i.iditem = cl.iditem \n        inner JOIN carta c on c.idcarta = cl.idcarta \n        where c.idsede = ", " and i.estado=0 and cl.iditem = ", ""], ["select cl.idcarta_lista, cl.idcarta, cl.idseccion, cl.iditem, i.descripcion, cl.precio, cl.cantidad as stock from carta_lista cl \n        inner join item i on i.iditem = cl.iditem \n        inner JOIN carta c on c.idcarta = cl.idcarta \n        where c.idsede = ", " and i.estado=0 and cl.iditem = ", ""])), idsede, iditem)];
            case 1:
                rpt = _b.sent();
                res.status(200).send(rpt);
                return [2 /*return*/];
        }
    });
}); });
// obtener seccion y los items seleccionados by listIdItem
router.post("/get-seccion-items", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var _a, idsede, items, _items, rpt, data;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                _a = req.body, idsede = _a.idsede, items = _a.items;
                _items = typeof items === 'string' ? JSON.parse(items) : items;
                return [4 /*yield*/, prisma_1["default"].$queryRaw(templateObject_17 || (templateObject_17 = __makeTemplateObject(["call procedure_get_seccion_items_chatbot(", ", ", ")"], ["call procedure_get_seccion_items_chatbot(", ", ", ")"])), idsede, JSON.stringify(_items))];
            case 1:
                rpt = _b.sent();
                try {
                    data = {
                        secciones: rpt[0].f0
                    };
                    res.status(200).send(data);
                }
                catch (error) {
                    res.status(500).send(error);
                }
                return [2 /*return*/];
        }
    });
}); });
// obtner informacion para el delivery de la sede
router.get("/get-info-delivery/:idsede", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, rpt;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                idsede = req.params.idsede;
                return [4 /*yield*/, prisma_1["default"].$queryRaw(templateObject_18 || (templateObject_18 = __makeTemplateObject(["select JSON_OBJECT('latitude',s.latitude, 'longitude', s.longitude) coordenadas_sede, scd.ciudades ciudades_disponible, scd.parametros->>'$.km_limite' distancia_maxima from sede s \n        inner join sede_costo_delivery scd on s.idsede = scd.idsede \n        where s.idsede = ", ""], ["select JSON_OBJECT('latitude',s.latitude, 'longitude', s.longitude) coordenadas_sede, scd.ciudades ciudades_disponible, scd.parametros->>'$.km_limite' distancia_maxima from sede s \n        inner join sede_costo_delivery scd on s.idsede = scd.idsede \n        where s.idsede = ", ""])), idsede)];
            case 1:
                rpt = _a.sent();
                res.status(200).send(rpt);
                return [2 /*return*/];
        }
    });
}); });
// reducir tokens
// obtener la paramtrosSedeDelivery
router.get("/get-parametros-delivery/:idsede", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, rptParams, rptSede, paramsSede, dataRpt;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                idsede = req.params.idsede;
                return [4 /*yield*/, prisma_1["default"].sede_costo_delivery.findMany({
                        where: {
                            AND: {
                                idsede: Number(idsede),
                                estado: '0'
                            }
                        }
                    })
                    // coordenadas de la sede
                ];
            case 1:
                rptParams = _a.sent();
                return [4 /*yield*/, prisma_1["default"].sede.findMany({
                        where: {
                            idsede: Number(idsede)
                        },
                        select: {
                            latitude: true,
                            longitude: true
                        }
                    })];
            case 2:
                rptSede = _a.sent();
                paramsSede = [];
                if (rptParams.length == 0) {
                    paramsSede = [{ "km_base": "2", "km_limite": "7", "km_base_costo": "3", "km_adicional_costo": "2", "obtener_coordenadas_del_cliente": "SI", "costo_fijo": "0" }];
                }
                else {
                    paramsSede = rptParams;
                }
                dataRpt = {
                    obtener_coordenadas_del_cliente: paramsSede[0].parametros.obtener_coordenadas_del_cliente || 'SI',
                    coordenadas_sede: {
                        latitude: rptSede[0].latitude,
                        longitude: rptSede[0].longitude
                    },
                    ciudades_disponible: paramsSede[0].ciudades,
                    distancia_maxima_en_kilometros: paramsSede[0].parametros.km_limite,
                    costo_delivery: 0,
                    parametros_delivery: paramsSede[0].parametros
                };
                res.status(200).send(dataRpt);
                return [2 /*return*/];
        }
    });
}); });
// cocina estructura de pedido
router.post("/get-estructura-pedido", function (req, res, next) { return __awaiter(void 0, void 0, void 0, function () {
    var _a, items, tipo_entrega, datos_entrega, idsede, estrutura_pedido;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                _a = req.body, items = _a.items, tipo_entrega = _a.tipo_entrega, datos_entrega = _a.datos_entrega, idsede = _a.idsede;
                return [4 /*yield*/, (0, cocinar_pedido_1.getEstructuraPedido)(items, tipo_entrega, datos_entrega, idsede)["catch"](next)];
            case 1:
                estrutura_pedido = _b.sent();
                res.status(200).send(estrutura_pedido);
                return [2 /*return*/];
        }
    });
}); });
// registrar nuevo cliente
router.post("/create-cliente-from-bot", function (req, res, next) { return __awaiter(void 0, void 0, void 0, function () {
    var _a, telefono, idsede, nombres, rpt, idcliente;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                _a = req.body, telefono = _a.telefono, idsede = _a.idsede, nombres = _a.nombres;
                return [4 /*yield*/, prisma_1["default"].cliente.create({
                        data: {
                            telefono: telefono,
                            idorg: 1,
                            nombres: nombres.toUpperCase(),
                            f_registro: new Date().toISOString().slice(0, 19).replace('T', ' '),
                            ruc: '',
                            direccion: '',
                            pwa_id: '',
                            email: '',
                            estado: 0
                        }
                    })];
            case 1:
                rpt = _b.sent();
                idcliente = rpt.idcliente;
                // ahora guardamos en cliente-sede
                return [4 /*yield*/, prisma_1["default"].cliente_sede.create({
                        data: {
                            idcliente: idcliente,
                            idsede: idsede,
                            telefono: telefono
                        }
                    })];
            case 2:
                // ahora guardamos en cliente-sede
                _b.sent();
                res.status(200).send(rpt);
                return [2 /*return*/];
        }
    });
}); });
// guardar pedido realizado por el bot
router.post("/create-pedido-bot", function (req, res, next) { return __awaiter(void 0, void 0, void 0, function () {
    var _a, idpedido, idsede, rpt;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                _a = req.body, idpedido = _a.idpedido, idsede = _a.idsede;
                return [4 /*yield*/, prisma_1["default"].pedido_bot.create({
                        data: {
                            idpedido: idpedido,
                            fecha: new Date(),
                            idsede: idsede
                        }
                    })["catch"](next)];
            case 1:
                rpt = _b.sent();
                res.status(200).send(rpt);
                return [2 /*return*/];
        }
    });
}); });
// cuenta los pedidos del bot
router.get("/count-pedidos-bot/:idsede", function (req, res, next) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, rpt, rptCount;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                idsede = req.params.idsede;
                return [4 /*yield*/, prisma_1["default"].pedido_bot.count({
                        where: {
                            idsede: Number(idsede)
                        }
                    })["catch"](next)];
            case 1:
                rpt = _a.sent();
                rptCount = {
                    count: rpt
                };
                res.status(200).send(rptCount);
                return [2 /*return*/];
        }
    });
}); });
// lista de productos disponibles para el bot
router.get("/get-list-productos-disponibles/:idsede", function (req, res, next) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, rpt, listProductos_1, error_6;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                idsede = req.params.idsede;
                _a.label = 1;
            case 1:
                _a.trys.push([1, 3, 4, 5]);
                return [4 /*yield*/, prisma_1["default"].$queryRaw(templateObject_19 || (templateObject_19 = __makeTemplateObject(["call procedure_secciones_mas_salen_bot(", ")"], ["call procedure_secciones_mas_salen_bot(", ")"])), idsede)];
            case 2:
                rpt = _a.sent();
                listProductos_1 = [];
                rpt.forEach(function (seccion) {
                    var seccionAdd = {
                        idseccion: seccion.f0,
                        seccion: seccion.f1,
                        items: seccion.f2
                    };
                    listProductos_1.push(seccionAdd);
                });
                res.status(200).send(listProductos_1);
                return [3 /*break*/, 5];
            case 3:
                error_6 = _a.sent();
                next(error_6);
                return [3 /*break*/, 5];
            case 4: return [7 /*endfinally*/];
            case 5: return [2 /*return*/];
        }
    });
}); });
// registra la direccion del cliente para el pedido - bot
router.post("/create-direccion-cliente-pedido-bot", function (req, res, next) { return __awaiter(void 0, void 0, void 0, function () {
    var _a, direccion, idcliente, rptDireccion, rpt;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                _a = req.body, direccion = _a.direccion, idcliente = _a.idcliente;
                return [4 /*yield*/, prisma_1["default"].cliente_pwa_direccion.findMany({
                        where: {
                            AND: {
                                idcliente: idcliente,
                                direccion: direccion.direccion
                            }
                        }
                    })["catch"](next)];
            case 1:
                rptDireccion = _b.sent();
                // si la direccion ya existe retornamos
                if (rptDireccion.length > 0) {
                    res.status(200).send(rptDireccion);
                    return [2 /*return*/];
                }
                return [4 /*yield*/, prisma_1["default"].cliente_pwa_direccion.create({
                        data: {
                            idcliente: idcliente,
                            direccion: direccion.direccion,
                            referencia: direccion.referencia || '',
                            latitude: direccion.coordenadas.latitude || '',
                            longitude: direccion.coordenadas.longitude || '',
                            ciudad: direccion.political.ciudad || '',
                            provincia: direccion.political.provincia || '',
                            departamento: direccion.political.departamento || '',
                            codigo: direccion.political.codigo || '',
                            pais: direccion.political.pais || '',
                            titulo: ''
                        }
                    })["catch"](next)];
            case 2:
                rpt = _b.sent();
                res.status(200).send(rpt);
                return [2 /*return*/];
        }
    });
}); });
// registra la cantidad de token utilizado por idsede
router.post("/register-used-gpt-sede", function (req, res, next) { return __awaiter(void 0, void 0, void 0, function () {
    var data, rpt;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                data = req.body.data;
                return [4 /*yield*/, prisma_1["default"].$queryRaw(templateObject_20 || (templateObject_20 = __makeTemplateObject(["call procedure_use_gpt(", ")"], ["call procedure_use_gpt(", ")"])), JSON.stringify(data))];
            case 1:
                rpt = _a.sent();
                try {
                    res.status(200).send(data);
                }
                catch (error) {
                    res.status(500).send(error);
                }
                return [2 /*return*/];
        }
    });
}); });
// consultar el estado del pedido
router.get("/get-estado-pedido/:idsede/:telefono", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var _a, idsede, telefono, rpt;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                _a = req.params, idsede = _a.idsede, telefono = _a.telefono;
                return [4 /*yield*/, prisma_1["default"].$queryRaw(templateObject_21 || (templateObject_21 = __makeTemplateObject(["call procedure_get_estado_pedido_bot(", ", ", ")"], ["call procedure_get_estado_pedido_bot(", ", ", ")"])), idsede, telefono)];
            case 1:
                rpt = _b.sent();
                res.status(200).send(rpt);
                return [2 /*return*/];
        }
    });
}); });
// bloquear numero de telefono
router.post("/bloquear-telefono", function (req, res, next) { return __awaiter(void 0, void 0, void 0, function () {
    var _a, telefono, info, idsede, rpt, err_1;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                _a = req.body, telefono = _a.telefono, info = _a.info;
                idsede = Number(req.body.idsede);
                if (!telefono || !Number.isInteger(idsede)) {
                    return [2 /*return*/, res.status(400).send({ error: 'telefono e idsede (numérico) son requeridos' })];
                }
                _b.label = 1;
            case 1:
                _b.trys.push([1, 4, , 5]);
                // idempotente: borra cualquier fila previa del mismo número antes de crear,
                // así nunca aparece 2 veces en la lista de pausados aunque las peticiones
                // (pausar/activar disparadas sin await) lleguen desordenadas.
                return [4 /*yield*/, prisma_1["default"].chatbot_num_bloqueados.deleteMany({
                        where: { telefono: String(telefono), idsede: idsede }
                    })["catch"](function () { })];
            case 2:
                // idempotente: borra cualquier fila previa del mismo número antes de crear,
                // así nunca aparece 2 veces en la lista de pausados aunque las peticiones
                // (pausar/activar disparadas sin await) lleguen desordenadas.
                _b.sent();
                return [4 /*yield*/, prisma_1["default"].chatbot_num_bloqueados.create({
                        data: {
                            telefono: String(telefono),
                            idsede: idsede,
                            info: info,
                            fecha_bloqueo: new Date()
                        }
                    })];
            case 3:
                rpt = _b.sent();
                res.status(200).send(rpt);
                return [3 /*break*/, 5];
            case 4:
                err_1 = _b.sent();
                next(err_1);
                return [3 /*break*/, 5];
            case 5: return [2 /*return*/];
        }
    });
}); });
// desbloquear numero de telefono
router.post("/desbloquear-telefono", function (req, res, next) { return __awaiter(void 0, void 0, void 0, function () {
    var telefono, idsede, rpt, err_2;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                telefono = req.body.telefono;
                idsede = Number(req.body.idsede);
                if (!telefono || !Number.isInteger(idsede)) {
                    return [2 /*return*/, res.status(400).send({ error: 'telefono e idsede (numérico) son requeridos' })];
                }
                _a.label = 1;
            case 1:
                _a.trys.push([1, 3, , 4]);
                return [4 /*yield*/, prisma_1["default"].chatbot_num_bloqueados.deleteMany({
                        where: {
                            AND: {
                                telefono: String(telefono),
                                idsede: idsede
                            }
                        }
                    })];
            case 2:
                rpt = _a.sent();
                res.status(200).send(rpt);
                return [3 /*break*/, 4];
            case 3:
                err_2 = _a.sent();
                next(err_2);
                return [3 /*break*/, 4];
            case 4: return [2 /*return*/];
        }
    });
}); });
// listar telefonos bloqueados
router.get("/list-telefonos-bloqueados/:idsede", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, rpt, vistos, unicos;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                idsede = req.params.idsede;
                return [4 /*yield*/, prisma_1["default"].chatbot_num_bloqueados.findMany({
                        select: {
                            info: true,
                            fecha_bloqueo: true
                        },
                        where: {
                            idsede: Number(idsede)
                        },
                        orderBy: { fecha_bloqueo: 'asc' }
                    })
                    // dedup por teléfono (limpia filas duplicadas de pausas anteriores; se queda con la más antigua)
                ];
            case 1:
                rpt = _a.sent();
                vistos = new Set();
                unicos = rpt.filter(function (item) {
                    var _a;
                    var tel = (_a = item === null || item === void 0 ? void 0 : item.info) === null || _a === void 0 ? void 0 : _a.telefono;
                    if (!tel || vistos.has(tel))
                        return false;
                    vistos.add(tel);
                    return true;
                });
                res.status(200).send(unicos);
                return [2 /*return*/];
        }
    });
}); });
// consultar numero bloqueado
router.get("/get-telefono-bloqueado/:telefono/:idsede", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var _a, telefono, idsede, rpt;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                _a = req.params, telefono = _a.telefono, idsede = _a.idsede;
                return [4 /*yield*/, prisma_1["default"].chatbot_num_bloqueados.findMany({
                        where: {
                            AND: {
                                telefono: telefono,
                                idsede: Number(idsede)
                            }
                        }
                    })
                    // retornar verdadero si el telefono esta bloqueado
                ];
            case 1:
                rpt = _b.sent();
                // retornar verdadero si el telefono esta bloqueado
                res.status(200).send(rpt.length > 0);
                return [2 /*return*/];
        }
    });
}); });
// guardar / actualizar la referencia (nota manual) de un cliente para el chatbot.
// El chatbot la lee en /contexto y la respeta como regla fija del cliente.
router.post("/guardar-referencia-cliente", function (req, res, next) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, tel, texto, rpt, err_3;
    var _a, _b, _c, _d;
    return __generator(this, function (_e) {
        switch (_e.label) {
            case 0:
                idsede = Number((_a = req.body) === null || _a === void 0 ? void 0 : _a.idsede);
                tel = (0, telefono_1.normalizarTelefono)((_b = req.body) === null || _b === void 0 ? void 0 : _b.telefono);
                if (!Number.isInteger(idsede) || !tel)
                    return [2 /*return*/, res.status(400).send({ error: 'idsede y telefono son requeridos' })];
                texto = String((_d = (_c = req.body) === null || _c === void 0 ? void 0 : _c.referencia) !== null && _d !== void 0 ? _d : '').trim();
                _e.label = 1;
            case 1:
                _e.trys.push([1, 4, , 5]);
                // Se borran también las variantes legacy (ej. guardada con 9 dígitos) para
                // que no quede una nota vieja duplicada compitiendo con la nueva.
                return [4 /*yield*/, prisma_1["default"].chatbot_cliente_referencia.deleteMany({
                        where: { idsede: idsede, telefono: { "in": (0, telefono_1.variantesTelefono)(tel) } }
                    })];
            case 2:
                // Se borran también las variantes legacy (ej. guardada con 9 dígitos) para
                // que no quede una nota vieja duplicada compitiendo con la nueva.
                _e.sent();
                // referencia vacía = borrar la nota.
                if (texto === '')
                    return [2 /*return*/, res.status(200).send({ referencia: '' })];
                return [4 /*yield*/, prisma_1["default"].chatbot_cliente_referencia.create({
                        data: { idsede: idsede, telefono: tel, referencia: texto }
                    })];
            case 3:
                rpt = _e.sent();
                res.status(200).send(rpt);
                return [3 /*break*/, 5];
            case 4:
                err_3 = _e.sent();
                next(err_3);
                return [3 /*break*/, 5];
            case 5: return [2 /*return*/];
        }
    });
}); });
// consultar la referencia (nota manual) de un cliente — tolerante al formato
router.get("/get-referencia-cliente/:telefono/:idsede", function (req, res, next) { return __awaiter(void 0, void 0, void 0, function () {
    var rpt, err_4;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                _a.trys.push([0, 2, , 3]);
                return [4 /*yield*/, prisma_1["default"].chatbot_cliente_referencia.findFirst({
                        where: { idsede: Number(req.params.idsede), telefono: { "in": (0, telefono_1.variantesTelefono)(req.params.telefono) } },
                        orderBy: { updated_at: 'desc' }
                    })];
            case 1:
                rpt = _a.sent();
                res.status(200).send({ referencia: (rpt === null || rpt === void 0 ? void 0 : rpt.referencia) || '' });
                return [3 /*break*/, 3];
            case 2:
                err_4 = _a.sent();
                next(err_4);
                return [3 /*break*/, 3];
            case 3: return [2 /*return*/];
        }
    });
}); });
// Listado de clientes con referencia de la sede (pestaña "Con referencia" del panel).
// Lleva auth + authSede: son datos de clientes y sin candado cualquiera los leería.
router.get("/referencias-cliente/:idsede", auth_1.auth, auth_1.authSede, function (req, res, next) { return __awaiter(void 0, void 0, void 0, function () {
    var rpt, err_5;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                _a.trys.push([0, 2, , 3]);
                return [4 /*yield*/, prisma_1["default"].chatbot_cliente_referencia.findMany({
                        where: { idsede: Number(req.params.idsede) },
                        select: { telefono: true, referencia: true, updated_at: true },
                        orderBy: { updated_at: 'desc' }
                    })];
            case 1:
                rpt = _a.sent();
                res.status(200).send(rpt);
                return [3 /*break*/, 3];
            case 2:
                err_5 = _a.sent();
                next(err_5);
                return [3 /*break*/, 3];
            case 3: return [2 /*return*/];
        }
    });
}); });
// horarios por dia y hora
// obtener horarios de trabajo por dia
router.get("/get-horario-dias/:idsede", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, rpt, error_7;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                idsede = req.params.idsede;
                _a.label = 1;
            case 1:
                _a.trys.push([1, 3, , 4]);
                return [4 /*yield*/, prisma_1["default"].$queryRaw(templateObject_22 || (templateObject_22 = __makeTemplateObject(["\n            SELECT \n                idsede_horario_trabajo,\n                idsede,\n                de,\n                a,\n                estado,\n                numdia,\n                desdia\n            FROM sede_horario_trabajo\n            WHERE idsede = ", "\n            and estado = '0'\n            ORDER BY numdia\n        "], ["\n            SELECT \n                idsede_horario_trabajo,\n                idsede,\n                de,\n                a,\n                estado,\n                numdia,\n                desdia\n            FROM sede_horario_trabajo\n            WHERE idsede = ", "\n            and estado = '0'\n            ORDER BY numdia\n        "])), Number(idsede))];
            case 2:
                rpt = _a.sent();
                res.status(200).send(rpt);
                return [3 /*break*/, 4];
            case 3:
                error_7 = _a.sent();
                res.status(500).send(error_7);
                return [3 /*break*/, 4];
            case 4: return [2 /*return*/];
        }
    });
}); });
// guardar o modificar horario de trabajo
router.post("/set-horario-dias", function (req, res, next) { return __awaiter(void 0, void 0, void 0, function () {
    var _a, idsede, horarios, insertados, _i, horarios_1, horario, de, a, estado, numdia, error_8;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                _a = req.body, idsede = _a.idsede, horarios = _a.horarios;
                _b.label = 1;
            case 1:
                _b.trys.push([1, 7, , 8]);
                // Eliminar todos los horarios existentes de la sede
                return [4 /*yield*/, prisma_1["default"].$executeRaw(templateObject_23 || (templateObject_23 = __makeTemplateObject(["\n            DELETE FROM sede_horario_trabajo \n            WHERE idsede = ", "\n        "], ["\n            DELETE FROM sede_horario_trabajo \n            WHERE idsede = ", "\n        "])), idsede)];
            case 2:
                // Eliminar todos los horarios existentes de la sede
                _b.sent();
                insertados = 0;
                _i = 0, horarios_1 = horarios;
                _b.label = 3;
            case 3:
                if (!(_i < horarios_1.length)) return [3 /*break*/, 6];
                horario = horarios_1[_i];
                de = horario.de, a = horario.a, estado = horario.estado, numdia = horario.numdia;
                // Guardar todos los días en una sola fila
                return [4 /*yield*/, prisma_1["default"].$executeRaw(templateObject_24 || (templateObject_24 = __makeTemplateObject(["\n                INSERT INTO sede_horario_trabajo (idsede, de, a, estado, numdia, desdia)\n                VALUES (", ", ", ", ", ", ", ", ", ", ", ")\n            "], ["\n                INSERT INTO sede_horario_trabajo (idsede, de, a, estado, numdia, desdia)\n                VALUES (", ", ", ", ", ", ", ", ", ", ", ")\n            "])), idsede, de, a, estado, numdia, null)];
            case 4:
                // Guardar todos los días en una sola fila
                _b.sent();
                insertados++;
                _b.label = 5;
            case 5:
                _i++;
                return [3 /*break*/, 3];
            case 6:
                res.status(200).send({
                    success: true,
                    message: 'Horarios actualizados correctamente',
                    horariosInsertados: insertados
                });
                return [3 /*break*/, 8];
            case 7:
                error_8 = _b.sent();
                next(error_8);
                return [3 /*break*/, 8];
            case 8: return [2 /*return*/];
        }
    });
}); });
// end point donde se pone run o stop al chatbot
router.get('/run/:idsede', function (req, res, next) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, idSedeNum, sede, error_9;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                _a.trys.push([0, 2, , 3]);
                idsede = req.params.idsede;
                idSedeNum = Number(idsede);
                if (isNaN(idSedeNum) || idSedeNum <= 0) {
                    return [2 /*return*/, res.status(400).json({ error: 'ID de sede inválido' })];
                }
                return [4 /*yield*/, prisma_1["default"].sede.update({
                        where: { idsede: idSedeNum },
                        data: { chatbot_run: '1' }
                    })];
            case 1:
                sede = _a.sent();
                res.status(200).json({ message: 'Chatbot iniciado', sede: sede });
                return [3 /*break*/, 3];
            case 2:
                error_9 = _a.sent();
                if (error_9.code === 'P2025') {
                    return [2 /*return*/, res.status(404).json({ error: 'Sede no encontrada' })];
                }
                next(error_9);
                return [3 /*break*/, 3];
            case 3: return [2 /*return*/];
        }
    });
}); });
router.get('/stop/:idsede', function (req, res, next) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, idSedeNum, sede, error_10;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                _a.trys.push([0, 2, , 3]);
                idsede = req.params.idsede;
                idSedeNum = Number(idsede);
                if (isNaN(idSedeNum) || idSedeNum <= 0) {
                    return [2 /*return*/, res.status(400).json({ error: 'ID de sede inválido' })];
                }
                return [4 /*yield*/, prisma_1["default"].sede.update({
                        where: { idsede: idSedeNum },
                        data: { chatbot_run: '0' }
                    })];
            case 1:
                sede = _a.sent();
                res.status(200).json({ message: 'Chatbot detenido', sede: sede });
                return [3 /*break*/, 3];
            case 2:
                error_10 = _a.sent();
                if (error_10.code === 'P2025') {
                    return [2 /*return*/, res.status(404).json({ error: 'Sede no encontrada' })];
                }
                next(error_10);
                return [3 /*break*/, 3];
            case 3: return [2 /*return*/];
        }
    });
}); });
// ---------------------------------------------------------------------------
// Carta con agotados tachados (panel Piter). construirIndice re-OCRea la carta,
// por eso SOLO se llama desde estos endpoints del panel: ninguna ruta que
// atienda al cliente/bot debe dispararlo.
//
// Estas 4 llevan `auth` por ruta aunque el resto de /chat-bot/* siga sin auth
// por compatibilidad: indexar gasta cuota de Google Vision en cada llamada y
// los agotados se ven en la carta que recibe el cliente, así que no pueden
// quedar abiertas. El panel ya manda Authorization: Bearer en todas sus
// llamadas. Mismo criterio que /chat-bot/billing en routes/index.ts.
// ---------------------------------------------------------------------------
// idsede llega por URL: se valida acá para no pasarle un NaN a los servicios.
var sedeValida = function (raw) {
    var n = Number(raw);
    return !Number.isInteger(n) || n <= 0 ? null : n;
};
// Comprime con Ghostscript la carta PDF de la categoría si supera el umbral.
// El archivo sale de la BD (categoría de la sede autenticada), nunca del body:
// así nadie puede pisar PDFs ajenos de files-bot/. Se llama tras guardar la carta.
router.post('/carta-pdf-optimizar/:idsede/:idcategoria', auth_1.auth, auth_1.authSede, function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, idcategoria, categoria, archivo, r, error_11;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                _a.trys.push([0, 3, , 4]);
                idsede = sedeValida(req.params.idsede);
                idcategoria = sedeValida(req.params.idcategoria);
                if (!idsede || !idcategoria)
                    return [2 /*return*/, res.status(400).json({ success: false, error: 'Parámetros inválidos' })];
                return [4 /*yield*/, prisma_1["default"].categoria.findFirst({
                        where: { idcategoria: idcategoria, idsede: idsede }, select: { url_carta: true }
                    })];
            case 1:
                categoria = _a.sent();
                archivo = categoria === null || categoria === void 0 ? void 0 : categoria.url_carta;
                if (!archivo || !(0, carta_pdf_service_1.esPdf)(archivo))
                    return [2 /*return*/, res.status(400).json({ success: false, error: 'La carta no es un PDF' })];
                return [4 /*yield*/, (0, carta_pdf_service_1.optimizarPdfCarta)(archivo)];
            case 2:
                r = _a.sent();
                res.status(200).json(__assign({ success: true }, r));
                return [3 /*break*/, 4];
            case 3:
                error_11 = _a.sent();
                logger_1.logger.error('Error en carta-pdf-optimizar', error_11);
                res.status(500).json({ success: false, error: 'Error al optimizar el PDF' });
                return [3 /*break*/, 4];
            case 4: return [2 /*return*/];
        }
    });
}); });
// Indexa (OCR) la carta actual de la sede. Idempotente: si la imagen no cambió, devuelve el índice vigente.
router.post('/carta-indexar/:idsede', auth_1.auth, auth_1.authSede, function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, r, error_12;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                _a.trys.push([0, 2, , 3]);
                idsede = sedeValida(req.params.idsede);
                if (!idsede)
                    return [2 /*return*/, res.status(400).json({ success: false, error: 'ID de sede inválido' })];
                return [4 /*yield*/, (0, carta_indice_service_1.construirIndice)(idsede, prisma_1["default"])];
            case 1:
                r = _a.sent();
                // Invalida también cuando la carta resultó demasiado larga: el índice previo se
                // borró y no hay que seguir sirviendo la imagen tachada vieja hasta 5 min.
                if (r.indice || r.motivo)
                    (0, carta_tachado_service_1.invalidarVentana)(idsede);
                res.status(200).json(__assign({ success: !!r.indice, indice: r.indice }, (r.motivo ? { motivo: r.motivo, lineas: r.lineas, max: r.max } : {})));
                return [3 /*break*/, 3];
            case 2:
                error_12 = _a.sent();
                logger_1.logger.error('Error en carta-indexar', error_12);
                res.status(500).send({ error: 'Error al indexar la carta' });
                return [3 /*break*/, 3];
            case 3: return [2 /*return*/];
        }
    });
}); });
router.get('/carta-indice/:idsede', auth_1.auth, auth_1.authSede, function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, indice, error_13;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                _a.trys.push([0, 2, , 3]);
                idsede = sedeValida(req.params.idsede);
                if (!idsede)
                    return [2 /*return*/, res.status(400).json({ success: false, error: 'ID de sede inválido' })];
                return [4 /*yield*/, (0, carta_indice_service_1.leerIndice)(idsede)];
            case 1:
                indice = _a.sent();
                res.status(200).json({ success: true, indice: indice });
                return [3 /*break*/, 3];
            case 2:
                error_13 = _a.sent();
                logger_1.logger.error('Error en carta-indice', error_13);
                res.status(500).send({ error: 'Error al leer el indice' });
                return [3 /*break*/, 3];
            case 3: return [2 /*return*/];
        }
    });
}); });
// Modo manual: el operador marca/desmarca agotados por texto de línea. Reemplaza el set completo.
router.put('/carta-agotados/:idsede', auth_1.auth, auth_1.authSede, function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, recibidos, textos_1, idx, actualizado, ok, error_14;
    var _a;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                _b.trys.push([0, 3, , 4]);
                idsede = sedeValida(req.params.idsede);
                if (!idsede)
                    return [2 /*return*/, res.status(400).json({ success: false, error: 'ID de sede inválido' })];
                recibidos = (_a = req.body) === null || _a === void 0 ? void 0 : _a.textos;
                if (!Array.isArray(recibidos) || recibidos.some(function (t) { return typeof t !== 'string'; })) {
                    return [2 /*return*/, res.status(400).json({ success: false, error: 'textos debe ser un array de strings' })];
                }
                textos_1 = new Set(recibidos);
                return [4 /*yield*/, (0, carta_indice_service_1.leerIndice)(idsede)];
            case 1:
                idx = _b.sent();
                if (!idx)
                    return [2 /*return*/, res.status(404).json({ success: false, error: 'Sin indice; indexa la carta primero' })];
                actualizado = __assign(__assign({}, idx), { lineas: idx.lineas.map(function (l) { return (__assign(__assign({}, l), { agotado: textos_1.has(l.texto) })); }), actualizado: new Date().toISOString() });
                return [4 /*yield*/, (0, carta_indice_service_1.guardarIndice)(idsede, actualizado)];
            case 2:
                ok = _b.sent();
                (0, carta_tachado_service_1.invalidarVentana)(idsede); // el próximo pedido de carta regenera ya
                res.status(200).json({ success: ok });
                return [3 /*break*/, 4];
            case 3:
                error_14 = _b.sent();
                logger_1.logger.error('Error en carta-agotados', error_14);
                res.status(500).send({ error: 'Error al guardar agotados' });
                return [3 /*break*/, 4];
            case 4: return [2 /*return*/];
        }
    });
}); });
// Preview para el panel: fuerza regeneración inmediata (sin esperar la ventana)
router.get('/carta-preview/:idsede', auth_1.auth, auth_1.authSede, function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var idsede, r, error_15;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                _a.trys.push([0, 2, , 3]);
                idsede = sedeValida(req.params.idsede);
                if (!idsede)
                    return [2 /*return*/, res.status(400).json({ success: false, error: 'ID de sede inválido' })];
                (0, carta_tachado_service_1.invalidarVentana)(idsede);
                return [4 /*yield*/, (0, carta_tachado_service_1.generarCartaTachada)(idsede, prisma_1["default"])];
            case 1:
                r = _a.sent();
                res.status(200).json(__assign({ success: true }, r));
                return [3 /*break*/, 3];
            case 2:
                error_15 = _a.sent();
                logger_1.logger.error('Error en carta-preview', error_15);
                res.status(500).send({ error: 'Error al generar preview' });
                return [3 /*break*/, 3];
            case 3: return [2 /*return*/];
        }
    });
}); });
exports["default"] = router;
var templateObject_1, templateObject_2, templateObject_3, templateObject_4, templateObject_5, templateObject_6, templateObject_7, templateObject_8, templateObject_9, templateObject_10, templateObject_11, templateObject_12, templateObject_13, templateObject_14, templateObject_15, templateObject_16, templateObject_17, templateObject_18, templateObject_19, templateObject_20, templateObject_21, templateObject_22, templateObject_23, templateObject_24;
