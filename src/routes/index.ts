import * as express from "express";
import { login } from "../controllers/usuario";
import { auth, authVerify, apiKeyAuth, authSedeBody} from '../middleware/auth';
import rol from "../controllers/rol";
import sede from "../controllers/sede";
import colaborador from "../controllers/colaborador";
import colaborador_contrato from "../controllers/colaborador.contrato";
import chat_bot from "../controllers/chat.bot";
import chatbot_billing from "../controllers/chatbot.billing";
import chatbot_billing_admin from "../controllers/chatbot.billing.admin";
import chatbot_v2 from "../controllers/chatbot.v2";
import loginRestobar from "../controllers/login.restobar";
import permiso_remoto from "../controllers/permiso.remoto";
import encuesta_publica from "../controllers/encuesta.publica";
import reinpresion from "../controllers/reimpresion";
import app_repartidor from "../controllers/app.repartidor";
import restobar_cobranza from "../controllers/restobar/cobranza";
import dashboard_ventas from "../controllers/dashboard/ventas";
import dashboard_iecaja from "../controllers/dashboard/iecaja";
import dashboard_colaboradores from "../controllers/dashboard/colaboradores";
import dashboard_producto_recta from "../controllers/dashboard/producto-receta";
import dashboard_clientes from "../controllers/dashboard/clientes";
import dashboard_rrhh from "../controllers/dashboard/rrhh";
import dashboard_usuarios from "../controllers/dashboard/usuarios";
import dashboard_compras from "../controllers/dashboard/compras";
import dashboard_punto_equilibrio from "../controllers/dashboard/punto-equilibrio";
import dashboard_promociones_cupones from "../controllers/dashboard/promociones-cupones";
import dashboard_encuestas from "../controllers/dashboard/encuestas";
import dashboard_kds from "../controllers/dashboard/kds";
import dashboard_asistente from "../controllers/dashboard/asistente";
import push from "../controllers/push";

const router = express.Router();

router.get('/', function (req, res) {
    res.status(200).json({ message: 'Estás conectado a nuestra API RESTOBAR port: 20223' })
});

router.use('/login', login);
router.use('/login-bot', loginRestobar);
router.use('/login-restobar', loginRestobar);
router.use('/login-user', loginRestobar);
router.use('/verify-login', authVerify);
router.use('/rol', auth, rol);
router.use('/sede', auth, sede);
router.use('/colaborador', auth, colaborador);
router.use('/colaborador-contrato', auth, colaborador_contrato);
// Recargas del chatbot: requiere sesión del panel (JWT), a diferencia del
// resto de /chat-bot/* que sigue sin auth por compatibilidad.
router.use('/chat-bot/billing', auth, chatbot_billing);
router.use('/chat-bot', chat_bot);
// Admin de paquetes/pagos: solo el dashboard del chatbot-go (misma x-api-key
// que /chatbot). Montado ANTES de /chatbot para que resuelva primero.
router.use('/chatbot/billing-admin', apiKeyAuth, chatbot_billing_admin);
router.use('/chatbot', apiKeyAuth, chatbot_v2);
router.use('/permiso-remoto', permiso_remoto);
// encuesta de satisfaccion publica (sin login): seguridad propia por firma HMAC + nonce + rate limit
router.use('/encuesta-publica', encuesta_publica);
router.use('/reimpresion', reinpresion);
router.use('/app-repartidor', app_repartidor);

// restobar
router.use('/restobar/cobranza', restobar_cobranza);

// dashboard
router.use('/dash-ventas', auth, authSedeBody, dashboard_ventas);
router.use('/dash-iecaja', auth, authSedeBody, dashboard_iecaja);
router.use('/dash-colaboradores', auth, authSedeBody, dashboard_colaboradores);
router.use('/dash-producto-receta', auth, authSedeBody, dashboard_producto_recta);
router.use('/dash-clientes', auth, authSedeBody, dashboard_clientes);
router.use('/dash-rrhh', auth, authSedeBody, dashboard_rrhh);
router.use('/dash-usuarios', auth, authSedeBody, dashboard_usuarios);
router.use('/dash-compras', auth, authSedeBody, dashboard_compras);
router.use('/dash-punto-equilibrio', auth, authSedeBody, dashboard_punto_equilibrio);
router.use('/dash-promociones-cupones', auth, authSedeBody, dashboard_promociones_cupones);
// valida que cada sede pedida pertenezca al token (los demas dash-* no lo hacen)
router.use('/dash-encuestas', auth, authSedeBody, dashboard_encuestas);
// estadisticas de la pantalla de cocina; tambien valida la sede contra el token
router.use('/dash-kds', auth, authSedeBody, dashboard_kds);
// Asistente IA del dashboard (docs/PLAN_ASISTENTE_IA.md)
router.use('/dash-asistente', auth, authSedeBody, dashboard_asistente);

// push notifications (Web Push VAPID)
router.use('/push', auth, push);


// router.use('/usuario', auth, usuario);


export default router;
