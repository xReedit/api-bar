"use strict";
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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
exports.__esModule = true;
var express = __importStar(require("express"));
var usuario_1 = require("../controllers/usuario");
var auth_1 = require("../middleware/auth");
var rol_1 = __importDefault(require("../controllers/rol"));
var sede_1 = __importDefault(require("../controllers/sede"));
var colaborador_1 = __importDefault(require("../controllers/colaborador"));
var colaborador_contrato_1 = __importDefault(require("../controllers/colaborador.contrato"));
var chat_bot_1 = __importDefault(require("../controllers/chat.bot"));
var chatbot_billing_1 = __importDefault(require("../controllers/chatbot.billing"));
var chatbot_billing_admin_1 = __importDefault(require("../controllers/chatbot.billing.admin"));
var chatbot_v2_1 = __importDefault(require("../controllers/chatbot.v2"));
var login_restobar_1 = __importDefault(require("../controllers/login.restobar"));
var permiso_remoto_1 = __importDefault(require("../controllers/permiso.remoto"));
var encuesta_publica_1 = __importDefault(require("../controllers/encuesta.publica"));
var reimpresion_1 = __importDefault(require("../controllers/reimpresion"));
var app_repartidor_1 = __importDefault(require("../controllers/app.repartidor"));
var cobranza_1 = __importDefault(require("../controllers/restobar/cobranza"));
var ventas_1 = __importDefault(require("../controllers/dashboard/ventas"));
var iecaja_1 = __importDefault(require("../controllers/dashboard/iecaja"));
var colaboradores_1 = __importDefault(require("../controllers/dashboard/colaboradores"));
var producto_receta_1 = __importDefault(require("../controllers/dashboard/producto-receta"));
var clientes_1 = __importDefault(require("../controllers/dashboard/clientes"));
var rrhh_1 = __importDefault(require("../controllers/dashboard/rrhh"));
var usuarios_1 = __importDefault(require("../controllers/dashboard/usuarios"));
var compras_1 = __importDefault(require("../controllers/dashboard/compras"));
var punto_equilibrio_1 = __importDefault(require("../controllers/dashboard/punto-equilibrio"));
var promociones_cupones_1 = __importDefault(require("../controllers/dashboard/promociones-cupones"));
var encuestas_1 = __importDefault(require("../controllers/dashboard/encuestas"));
var kds_1 = __importDefault(require("../controllers/dashboard/kds"));
var asistente_1 = __importDefault(require("../controllers/dashboard/asistente"));
var push_1 = __importDefault(require("../controllers/push"));
var router = express.Router();
router.get('/', function (req, res) {
    res.status(200).json({ message: 'Estás conectado a nuestra API RESTOBAR port: 20223' });
});
router.use('/login', usuario_1.login);
router.use('/login-bot', login_restobar_1["default"]);
router.use('/login-restobar', login_restobar_1["default"]);
router.use('/login-user', login_restobar_1["default"]);
router.use('/verify-login', auth_1.authVerify);
router.use('/rol', auth_1.auth, rol_1["default"]);
router.use('/sede', auth_1.auth, sede_1["default"]);
router.use('/colaborador', auth_1.auth, colaborador_1["default"]);
router.use('/colaborador-contrato', auth_1.auth, colaborador_contrato_1["default"]);
// Recargas del chatbot: requiere sesión del panel (JWT), a diferencia del
// resto de /chat-bot/* que sigue sin auth por compatibilidad.
router.use('/chat-bot/billing', auth_1.auth, chatbot_billing_1["default"]);
router.use('/chat-bot', chat_bot_1["default"]);
// Admin de paquetes/pagos: solo el dashboard del chatbot-go (misma x-api-key
// que /chatbot). Montado ANTES de /chatbot para que resuelva primero.
router.use('/chatbot/billing-admin', auth_1.apiKeyAuth, chatbot_billing_admin_1["default"]);
router.use('/chatbot', auth_1.apiKeyAuth, chatbot_v2_1["default"]);
router.use('/permiso-remoto', permiso_remoto_1["default"]);
// encuesta de satisfaccion publica (sin login): seguridad propia por firma HMAC + nonce + rate limit
router.use('/encuesta-publica', encuesta_publica_1["default"]);
router.use('/reimpresion', reimpresion_1["default"]);
router.use('/app-repartidor', app_repartidor_1["default"]);
// restobar
router.use('/restobar/cobranza', cobranza_1["default"]);
// dashboard
router.use('/dash-ventas', auth_1.auth, auth_1.authSedeBody, ventas_1["default"]);
router.use('/dash-iecaja', auth_1.auth, auth_1.authSedeBody, iecaja_1["default"]);
router.use('/dash-colaboradores', auth_1.auth, auth_1.authSedeBody, colaboradores_1["default"]);
router.use('/dash-producto-receta', auth_1.auth, auth_1.authSedeBody, producto_receta_1["default"]);
router.use('/dash-clientes', auth_1.auth, auth_1.authSedeBody, clientes_1["default"]);
router.use('/dash-rrhh', auth_1.auth, auth_1.authSedeBody, rrhh_1["default"]);
router.use('/dash-usuarios', auth_1.auth, auth_1.authSedeBody, usuarios_1["default"]);
router.use('/dash-compras', auth_1.auth, auth_1.authSedeBody, compras_1["default"]);
router.use('/dash-punto-equilibrio', auth_1.auth, auth_1.authSedeBody, punto_equilibrio_1["default"]);
router.use('/dash-promociones-cupones', auth_1.auth, auth_1.authSedeBody, promociones_cupones_1["default"]);
// valida que cada sede pedida pertenezca al token (los demas dash-* no lo hacen)
router.use('/dash-encuestas', auth_1.auth, auth_1.authSedeBody, encuestas_1["default"]);
// estadisticas de la pantalla de cocina; tambien valida la sede contra el token
router.use('/dash-kds', auth_1.auth, auth_1.authSedeBody, kds_1["default"]);
// Asistente IA del dashboard (docs/PLAN_ASISTENTE_IA.md)
router.use('/dash-asistente', auth_1.auth, auth_1.authSedeBody, asistente_1["default"]);
// push notifications (Web Push VAPID)
router.use('/push', auth_1.auth, push_1["default"]);
// router.use('/usuario', auth, usuario);
exports["default"] = router;
