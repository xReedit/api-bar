import * as express from "express";
import prisma from '../utils/prisma';
import { fechaGuionASlash } from "../utils/utils";
import { getEstructuraPedido } from "../services/cocinar.pedido";
import { validarReglas } from "../services/reglas-negocio";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { construirIndice, leerIndice, guardarIndice } from "../services/carta.indice.service";
import { generarCartaTachada, invalidarVentana } from "../services/carta.tachado.service";
import { esPdf, optimizarPdfCarta } from "../services/carta.pdf.service";
import { auth, authSede } from "../middleware/auth";
import { normalizarTelefono, variantesTelefono } from "../services/telefono";
import { logger } from '../utils/logger';

const router = express.Router();

router.get("/", async (req, res) => {
    res.status(200).json({ message: 'Estás conectado al api chat-bot' })
});

// URL prefirmada para subir la carta (imagen o PDF) a S3. Reemplaza las
// credenciales AWS que vivían en el navegador (panel Piter): ahora las keys
// están solo en el env del server y la URL solo permite PUT de un jpeg o pdf al
// prefijo files-bot/ por 60 segundos.
// `auth` por ruta: sin él, cualquiera podía mintear PUTs firmados y pisar
// cualquier imagen de files-bot/ (incluida la carta que el bot reenvía a los
// clientes). El panel ya manda Authorization: Bearer en esta llamada.
router.post('/presign-upload', auth, async (req, res) => {
    try {
        const safeName = String(req.body?.fileName || '').replace(/[^a-zA-Z0-9._-]/g, '');
        // Solo imágenes o PDF: la URL firmada fija el ContentType, pero el nombre
        // también debe serlo (evita colar .html/.js servidos desde el bucket público).
        if (!safeName || !/\.(jpe?g|png|pdf)$/i.test(safeName)) {
            return res.status(400).json({ success: false, error: 'fileName inválido' });
        }
        if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
            logger.error('presign-upload: faltan AWS_ACCESS_KEY_ID/AWS_SECRET_ACCESS_KEY en el env');
            return res.status(500).json({ success: false, error: 'S3 no configurado en el servidor' });
        }

        const bucket = process.env.AWS_BUCKET_NAME || 'papaya-comercio-files';
        const region = process.env.AWS_REGION || 'us-east-2';
        // El SDK toma las credenciales de AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY.
        const s3 = new S3Client({ region });
        const key = `files-bot/${safeName}`;

        const uploadUrl = await getSignedUrl(
            s3,
            // el panel debe mandar este mismo Content-Type en el PUT (va firmado)
            new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: esPdf(safeName) ? 'application/pdf' : 'image/jpeg' }),
            { expiresIn: 60 }
        );

        res.status(200).json({
            success: true,
            uploadUrl,
            publicUrl: `https://${bucket}.s3.${region}.amazonaws.com/${key}`
        });
    } catch (error) {
        logger.error('Error en presign-upload:', error);
        res.status(500).json({ success: false, error: 'No se pudo generar la URL de subida' });
    }
});

// obtner la informacion de la sede
router.get("/get-sede/:idsede", async (req, res) => {
    const { idsede } = req.params;
    const rpt = await prisma.sede.findMany({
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
    })
    res.status(200).send(rpt);
});

// ── Activación autoservicio del chatbot (venta automática) ──────────────────
// Sedes con show_chatbot='0' ven en Piter la página de venta; al confirmar el
// plan full la activación es inmediata: show_chatbot='1' + registro en
// chatbot_solicitud (estado 'atendida' con fecha/hora), que el dashboard del
// chatbot-go lista como historial de activaciones.
router.post("/activar-chatbot", async (req, res) => {
    const idsede = Number(req.body?.idsede);
    if (!Number.isInteger(idsede) || idsede <= 0) {
        return res.status(400).json({ success: false, error: 'idsede es obligatorio' });
    }
    try {
        // Existencia por SELECT: el UPDATE devuelve 0 filas si el valor ya era
        // '1' (MySQL cuenta filas CAMBIADAS), así que no sirve como check.
        const sedes = await prisma.$queryRaw<{ idsede: number; show_chatbot: string }[]>`
            SELECT idsede, show_chatbot FROM sede WHERE idsede = ${idsede} LIMIT 1`;
        if (!sedes.length) {
            return res.status(404).json({ success: false, error: 'sede no encontrada' });
        }
        if (sedes[0].show_chatbot === '1') {
            return res.status(200).json({ success: true, activado: true, ya_activo: true });
        }
        await prisma.$executeRaw`
            UPDATE sede SET show_chatbot = '1' WHERE idsede = ${idsede}`;
        await prisma.$executeRaw`
            INSERT INTO chatbot_solicitud (idsede, estado, atendido_en)
            VALUES (${idsede}, 'atendida', NOW())`;
        logger.info('chatbot activado (autoservicio)', { idsede });
        res.status(200).json({ success: true, activado: true });
    } catch (error) {
        logger.error('activar-chatbot:', error);
        res.status(500).json({ success: false, error: 'no se pudo activar el chatbot' });
    }
});

// busca cliente por el numero de telefono
router.get("/cliente/:telefono/:idsede", async (req, res) => {    
    const { telefono, idsede } = req.params;
    
    // telefono del cliente sin espacios en blanco
    let telefono_cliente = telefono.replace(/\s/g, '');

    // 1. buscar cliente por telefono y sede
    const cliente: any = await prisma.$queryRaw`SELECT c.idcliente, c.nombres, c.direccion, c.telefono FROM cliente c 
        INNER JOIN cliente_sede cs ON cs.idcliente = c.idcliente
        WHERE cs.idsede = ${idsede} AND REPLACE(c.telefono, ' ', '') LIKE ${'%' + telefono_cliente + '%'}`;

    // sino se encuetra cliente salir
    if (cliente.length === 0) {
        res.status(200).send(cliente);
        return;
    }
    // 2. si no encuentra el cliente por telefono, buscar direcciones registradas
    const cliente_direcciones: any = await prisma.$queryRaw`SELECT cpd.idcliente_pwa_direccion, cpd.direccion, cpd.referencia, cpd.latitude, cpd.longitude 
            FROM cliente_pwa_direccion cpd
            inner join cliente_sede cs on cs.idcliente = cpd.idcliente
            inner join sede_costo_delivery scd on scd.idsede=cs.idsede
            WHERE cpd.idcliente = ${cliente[0].idcliente} AND UPPER(scd.ciudades) LIKE CONCAT('%', UPPER(cpd.ciudad), '%')             
            GROUP BY cpd.direccion
            ORDER BY cpd.idcliente_pwa_direccion DESC`;

    // 3. Si existe cliente, agregar las direcciones
    let lista_direcciones: any = [];
    cliente[0].pwa_direccion = 0;
    if ( cliente_direcciones.length > 0 ){
        cliente[0].pwa_direccion = cliente_direcciones[0].idcliente_pwa_direccion;
        cliente_direcciones.forEach((element: any) => {
            lista_direcciones.push({
                idcliente_pwa_direccion: element.idcliente_pwa_direccion,
                direccion: element.direccion,
                referencia: element.referencia,
                latitude: element.latitude,
                longitude: element.longitude
            })
        })
    } else {
        const cliente_direcciones_string: any = await prisma.$queryRaw`select c.idcliente, c.direccion, c.referencia 
            from cliente_sede cs 
            inner join cliente c on cs.idcliente = c.idcliente where c.idcliente=${cliente[0].idcliente} 
            GROUP by c.direccion`;
        
        if ( cliente_direcciones_string.length > 0 ){
            cliente_direcciones_string.forEach((element: any) => {
                lista_direcciones.push({
                    idcliente_pwa_direccion: 0,
                    direccion: element.direccion,
                    referencia: element.referencia,
                    latitude: '',
                    longitude: ''
                })
            })
        }
    }

    // 4. retornar cliente con direcciones
    // solo enviamos los 7 primeros registros de la lista de direcciones
    lista_direcciones = lista_direcciones.slice(0, 7);
    const data = [{        
        idcliente: cliente[0].idcliente,
        nombres: cliente[0].nombres,
        direccion: cliente[0].direccion,
        telefono: cliente[0].telefono,
        pwa_direccion: cliente[0].pwa_direccion,
        direcciones: lista_direcciones
    }]

    res.status(200).send(data);

    
//     const rpt = await prisma.$queryRaw`
//         SELECT c.idcliente, c.nombres, c.direccion, c.telefono, cast(COALESCE(cpd.idcliente_pwa_direccion,0) as char) pwa_direccion,
//     JSON_ARRAYAGG(
//         JSON_OBJECT(
//         'idcliente_pwa_direccion', cpd.idcliente_pwa_direccion,
//         'direccion', concat(cpd.direccion, ', ', cpd.ciudad, ' ', cpd.codigo),
//         'referencia', cpd.referencia,
//         'latitude', cpd.latitude,
//         'longitude', cpd.longitude 
//         )
//     ) AS direcciones
// FROM cliente c
// inner join cliente_sede cs on cs.idcliente = c.idcliente
// left JOIN (
// 		select cp.idcliente, cp.idcliente_pwa_direccion, cp.direccion, cp.referencia, cp.latitude, cp.longitude, cp.ciudad, cp.codigo 
// 		from cliente_pwa_direccion cp
// 		order by cp.idcliente_pwa_direccion desc		
// 	) cpd on cpd.idcliente = c.idcliente 
// WHERE cs.idsede = 13 and REPLACE(c.telefono, ' ', '') = REPLACE(${telefono}, ' ', '')
// GROUP by c.telefono, SOUNDEX(c.nombres)
// ORDER BY c.idcliente DESC
// LIMIT 1;`;    

    // res.status(200).send(rpt);
})

// obtener horarios y dias de atención
router.get("/horarios/:idsede", async (req, res) => {
    const { idsede } = req.params;
    const rpt = await prisma.categoria.findMany({
        select: {
            idcategoria: true,
            idsede: true,
            idorg: true,
            descripcion: true,
            hora_ini: true,
            hora_fin: true,
            dia_disponible: true,
            visible_cliente: true,
            url_carta: true,
        },
        where: { 
            AND: {
                idsede: Number(idsede),
                estado: 0
            }
        }        
    })    

    res.status(200).send(rpt);
});

// horarios por dia y hora


// obtener los canales de consumot
router.get("/canales/:idsede", async (req, res) => {
    const { idsede } = req.params;
    const rpt = await prisma.tipo_consumo.findMany({
        where: { AND: {
            idsede: Number(idsede),             
            estado: 0
        }},
        select: {
            idtipo_consumo: true,
            descripcion: true,            
            idimpresora: true,
            estado: true,
            titulo: true,
            habilitado_chatbot: true            
        }
    })
    res.status(200).send(rpt);
});

// obtener los tipos de pago habilitados
router.get("/tipos-pago", async (req, res) => {    
    const rpt = await prisma.tipo_pago.findMany({
        where: { AND: {
            habilitado_chatbot: '1',
            estado: 0
        }},
        select: {
            idtipo_pago: true,
            descripcion: true,
        }
    })
    res.status(200).send(rpt);
})       

// obtener listado de la secciones
router.get("/get-secciones-carta/:idsede", async (req, res) => {
    const { idsede } = req.params;
    try {        
        const rpt: any = await prisma.$queryRaw`SELECT s.descripcion, s.idseccion from carta_lista cl 
            inner join seccion s on cl.idseccion = s.idseccion 
            inner join carta c on cl.idcarta = c.idcarta 
            where c.idsede = ${idsede}
            GROUP by s.idseccion`
        res.status(200).send(rpt);
    } catch (error) {
        res.status(500).send(error);
    }
});

router.get('/get-carta-establecimiento/:idsede', async (req: any, res) => {
    const { idsede } = req.params
    const rpt: any = await prisma.$queryRaw`call porcedure_pwa_pedido_carta(0,${idsede},0)`
    // remplazar nombre de las key de la respuesta
    try {        
        const data = {
                carta: rpt[0].f0,
                bodega: rpt[0].f1,
                promociones: rpt[0].f2
            }
        res.status(200).send(data);
    } catch (error) {        
        res.status(500).send(error);
    }
})

// obtener las reglas de la carta
router.get("/get-reglas-carta/:idsede/:idorg", async (req, res) => {
    const { idsede } = req.params;
    const { idorg } = req.params;
    // La llamada al procedure iba fuera del try/catch: un error de MySQL acá
    // (procedure ausente, timeout, etc.) quedaba como promise rejection sin
    // manejar dentro de un handler async de Express y tumbaba TODO el proceso
    // (Node termina el proceso en unhandledRejection) en vez de responder 500
    // solo a esta request. Se descubrió en un smoke test local (Fase 3) al
    // cargar el panel contra una BD sin ese procedure.
    try {
        const rpt: any = await prisma.$queryRaw`call procedure_pwa_reglas_carta_subtotales(${idorg},${idsede})`
        // remplazar nombre de las key de la respuesta
        const data = {
            reglas: rpt[0].f0,
            subtotales: rpt[0].f1,
        }
        res.status(200).send(data);
    } catch (error) {
        res.status(500).send(error);
    }
})

// obtner la configuracion de delivery de la sede
router.get("/get-config-delivery/:idsede", async (req, res) => {
    const { idsede } = req.params;
    let rptConsulta;
    rptConsulta = await prisma.sede_costo_delivery.findMany({
        where: {
            AND: {
                idsede: Number(idsede),                
                estado: '0'
            }
        }
    })

    // crea
    if (rptConsulta.length === 0 ) {
        const _parametros = { "km_base": "2", "km_limite": "7", "km_base_costo": "3", "km_adicional_costo": "2", "obtener_coordenadas_del_cliente":"SI", "costo_fijo":"0" }
        const dataSend = {
            idsede: Number(idsede),
            ciudades: '',
            parametros: _parametros
        }

        const _rpt = await prisma.sede_costo_delivery.create({
            data: dataSend
            }
        )        

        rptConsulta.push(_rpt)
    }
    res.status(200).send(rptConsulta);
});

// obtener impresoras
router.get("/get-impresoras/:idsede", async (req, res) => {
    const { idsede } = req.params;
    const rpt = await prisma.$queryRaw`select i.idimpresora, i.ip, i.descripcion, i.num_copias, i.papel_size, i.copia_local, i.var_margen_iz, i.var_size_font
            ,cp.isprint_all_short, cp.isprint_cpe_short, cp.isprint_copy_short, cp.isprint_all_delivery
            ,cp.pie_pagina_precuenta, cp.pie_pagina, cp.pie_pagina_comprobante, cp.isprint_subtotales_comanda, cp.var_size_font_tall_comanda		
        from conf_print cp 
            inner join impresora i using(idsede)
        where cp.idsede = ${idsede} and i.estado = 0`

    res.status(200).send(rpt);
});

// obtener la impresora segun el tipo de consumo y la sede
router.get("/get-impresora-tipo-consumo/:idsede/:idimpresora", async (req, res) => {
    const { idsede, idimpresora } = req.params;
    const rpt = await prisma.$queryRaw`select i.idimpresora, i.ip, i.descripcion, i.num_copias, i.papel_size, i.copia_local, i.var_margen_iz, i.var_size_font
            ,cp.isprint_all_short, cp.isprint_cpe_short, cp.isprint_copy_short, cp.isprint_all_delivery
            ,cp.pie_pagina_precuenta, cp.pie_pagina, cp.pie_pagina_comprobante, cp.isprint_subtotales_comanda, cp.var_size_font_tall_comanda		
        from conf_print cp 
            inner join impresora i using(idsede)
        where cp.idsede = ${idsede} and i.estado = 0 and i.idimpresora = ${idimpresora}`

    res.status(200).send(rpt);
});

// seccion que mas piden
router.get("/get-seccion-mas-piden/:idsede", async (req, res) => {
    const { idsede } = req.params;
    // fecha_hora (datetime + índice idx_idsede_fecha_hora) en vez de
    // STR_TO_DATE(fecha) sobre varchar: eso forzaba full-scan de pedido y
    // colgaba el panel del chatbot en sedes con muchos pedidos.
    // order by COUNT(...): el alias casteado a char ordenaba alfabético ("9">"10").
    const rpt = await prisma.$queryRaw`select cast(pd.idseccion as char(10)) idseccion, cast(COUNT(p.idpedido) as char(10)) cantidad_seccion  from pedido p
inner join pedido_detalle pd using (idpedido)
where p.fecha_hora >= date_add(curdate(), INTERVAL -3 DAY) and p.idsede = ${Number(idsede)}
group by pd.idseccion
order by COUNT(p.idpedido) desc limit 2`

    res.status(200).send(rpt);
})

// obnter el comprobante electronico
router.get('/get-comprobante-electronico/:idsede/:dni/:serie/:numero/:fecha', async (req: any, res) => {    
    let { idsede, dni, serie, numero, fecha } = req.params;
    const isSearchByFecha = fecha == '' || fecha == '0' ? false : true    
        
    fecha = isSearchByFecha ?  fechaGuionASlash(fecha) : ''    

    const _dataSend = {
        idsede: Number(idsede),
        dni: dni,
        serie: serie,
        numero: numero,
        fecha: fecha,
        isSearchByFecha: isSearchByFecha ?  1 : 0
    }




    const rpt: any = await prisma.$queryRaw`call procedure_chatbot_getidexternal_comprobante(${JSON.stringify(_dataSend)})`


    if ( rpt.length > 0 ) {
        const external_id = rpt[0].f0
        const numero_comprobante = rpt[0].f1
        // const datosReceptor = rpt[0].datos.datos_del_cliente_o_receptor
        
        // enviamos el comprobante            
        const _rpt = {
            success: true,
            external_id: external_id,
            numero_comprobante: numero_comprobante
        }
        res.status(200).send(_rpt);
        
    } else {
        res.status(500).send({
            success: false
        }); 
    }
});


// actualizar carta
router.put('/update-carta/:id', async (req: any, res, next) => {
    const { id } = req.params
    const dataBody = req.body    
    const rpt = await prisma.categoria.updateMany({
        data: dataBody,
        where: {
             idcategoria: Number(id)            
        }

    }
    )

    res.status(200).send(rpt);

})


router.put('/update-canal-consumo/:id', async (req: any, res, next) => {
    const { id } = req.params
    const dataBody = req.body
    const rpt = await prisma.tipo_consumo.updateMany({
        data: dataBody,
        where: {
            idtipo_consumo: Number(id)
        }

    }
    )

    res.status(200).send(rpt);

})

// update metodo_pago_aceptados_chatbot por la sede
router.put('/update-tipo-pago-sede/:id', async (req: any, res, next) => {
    const { id } = req.params
    const dataBody = req.body
    const rpt = await prisma.sede.updateMany({
        data: dataBody,
        where: {
            idsede: Number(id)
        }

    }
    )

    res.status(200).send(rpt);

})

// guardar datos del delivery update-config-delivery
router.put('/update-config-delivery/:id', async (req: any, res, next) => {
    const { id } = req.params
    const dataBody = req.body

    // Las reglas del local son texto libre que termina dentro del system prompt
    // del bot: se validan aquí y no solo en el panel, porque este endpoint no
    // tiene auth y el frontend no es una barrera.
    if (dataBody?.parametros && 'reglas_negocio' in dataBody.parametros) {
        const { texto, error } = validarReglas(dataBody.parametros.reglas_negocio)
        if (error) return res.status(400).send({ error })
        dataBody.parametros = { ...dataBody.parametros, reglas_negocio: texto }
    }

    // El titular de la billetera también termina dentro del system prompt del
    // bot: solo letras/espacios/puntos/apóstrofes, máx 60. Endpoint sin auth.
    if (dataBody?.parametros && 'titular_billetera_chatbot' in dataBody.parametros) {
        const titular = String(dataBody.parametros.titular_billetera_chatbot || '')
            .replace(/[^\p{L}\s.'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 60)
        dataBody.parametros = { ...dataBody.parametros, titular_billetera_chatbot: titular }
    }

    try {
        const rpt = await prisma.sede_costo_delivery.updateMany({
            data: dataBody,
            where: {
                idsede_costo_delivery: Number(id)
            }
        })
        res.status(200).send(rpt);
    } catch (error) {
        res.status(500).send({ error: 'error al actualizar update-config-delivery.' });
    } finally {
    }        

})

// guardar datos del delivery update-config-delivery
router.post('/create-config-delivery', async (req: any, res, next) => {    
    const dataBody = req.body
    const rpt = await prisma.sede_costo_delivery.create({
        data: dataBody
    }
    )

    res.status(200).send(rpt);

})

// from bot - guardar en chatbot_cliente los datos para ser recuperados en la tienda en linea
router.post('/create-history-chatbot-cliente', async (req: any, res, next) => {
    const dataBody = { ...req.body, fecha: new Date().toISOString().slice(0, 19).replace('T', ' ')}
    const rpt = await prisma.chatbot_cliente.create({
        data: dataBody
    })

    res.status(200).send(rpt);
})

router.get("/get-user-bot/:idsede", async (req, res) => {
    const { idsede } = req.params;
    const rpt = await prisma.usuario.findMany({
        where: { AND: {
            idsede: Number(idsede),
            isbot: '1'
        }},
        select: {
            idusuario: true,
            nombres: true,
        }
    }
)

    res.status(200).send(rpt);
})

// cambiar nombre del cliente
router.put('/change-name-cliente', async (req: any, res, next) => {
    const dataBody = { ...req.body}
    const rpt = await prisma.cliente.update({
        data: {
            nombres: dataBody.nombres,
        },
        where: {
            idcliente: Number(dataBody.idcliente)
        }
    })

    res.status(200).send(rpt);
})

// cambiar nombre del cliente
router.put('/change-name-cliente', async (req: any, res, next) => {
    const dataBody = { ...req.body}
    const rpt = await prisma.cliente.update({
        data: {
            nombres: dataBody.nombres,
        },
        where: {
            idcliente: Number(dataBody.idcliente)
        }
    })

    res.status(200).send(rpt);
})





// INTERACCION CON GPTS - PITER
// obtener la carta
router.get("/get-carta/:idsede", async (req, res) => {    
    const { idsede } = req.params;
    const rpt = await prisma.$queryRaw`select cll.idcarta_lista, cll.idcarta, cll.idseccion, cll.iditem, s.descripcion descripcion_seccion, i.descripcion, i.detalle as receta, cll.precio, 
		IF(cll.cantidad='SP',(IFNULL(( SELECT FLOOR(if (sum(i1.necesario) >= 1,
																		if(i1.viene_de='1', min(cast(p1.stock as SIGNED)), 
																			min(cast(ps.stock as SIGNED)))
																		,if(i1.viene_de='1', cast(p1.stock as SIGNED), 
																			cast(ps.stock as SIGNED))) /i1.cantidad)  cantidad 
																	  FROM item_ingrediente AS i1 
																	  	left JOIN porcion AS p1 ON i1.idporcion=p1.idporcion 
																		left JOIN producto_stock ps on ps.idproducto_stock = i1.idproducto_stock 
																	  WHERE i1.iditem=cll.iditem GROUP BY i1.iditem, i1.necesario ORDER BY i1.necesario desc, i1.iditem_ingrediente limit 1)
											,IFNULL((SELECT sum(FLOOR(p1.stock/i1.cantidad)) 
												FROM item_subitem_content ic
												inner join item_subitem AS i1 on ic.iditem_subitem_content = i1.iditem_subitem_content and i1.estado=0
												INNER JOIN porcion AS p1 ON i1.idporcion=p1.idporcion 
												WHERE i1.iditem_subitem_content=( 													
													SELECT iditem_subitem_content from item_subitem_content_detalle where iditem = cll.iditem and estado = 0 order by iditem_subitem_content_detalle limit 1
												)											
											),0)
											)),if(cll.cantidad = 'ND', 1000, cll.cantidad)) as stock 
	from carta_lista cll
        inner join item i on i.iditem = cll.iditem 
        inner join seccion s on s.idseccion = cll.idseccion
        inner JOIN carta c on c.idcarta = cll.idcarta 
        inner join categoria as catt on catt.idcategoria = c.idcategoria
        where c.idsede = ${idsede} and (catt.estado = 0 AND catt.visible_cliente=1 and (catt.url_carta <> '' AND catt.url_carta IS NOT NULL)) and i.estado=0 and cll.is_visible_cliente = 0 and s.is_visible_cliente=0`;
    
    res.status(200).send(rpt);
    
})

router.get("/get-carta-by-seccion/:idsede/:idseccion", async (req, res) => {    
    const { idsede, idseccion } = req.params;
    const rpt = await prisma.$queryRaw`select cll.idcarta_lista, cll.idcarta, cll.idseccion, cll.iditem, s.descripcion descripcion_seccion, i.descripcion, i.detalle as receta, cll.precio, 
		IF(cll.cantidad='SP',(IFNULL(( SELECT FLOOR(if (sum(i1.necesario) >= 1,
																		if(i1.viene_de='1', min(cast(p1.stock as SIGNED)), 
																			min(cast(ps.stock as SIGNED)))
																		,if(i1.viene_de='1', cast(p1.stock as SIGNED), 
																			cast(ps.stock as SIGNED))) /i1.cantidad)  cantidad 
																	  FROM item_ingrediente AS i1 
																	  	left JOIN porcion AS p1 ON i1.idporcion=p1.idporcion 
																		left JOIN producto_stock ps on ps.idproducto_stock = i1.idproducto_stock 
																	  WHERE i1.iditem=cll.iditem GROUP BY i1.iditem, i1.necesario ORDER BY i1.necesario desc, i1.iditem_ingrediente limit 1)
											,IFNULL((SELECT sum(FLOOR(p1.stock/i1.cantidad)) 
												FROM item_subitem_content ic
												inner join item_subitem AS i1 on ic.iditem_subitem_content = i1.iditem_subitem_content and i1.estado=0
												INNER JOIN porcion AS p1 ON i1.idporcion=p1.idporcion 
												WHERE i1.iditem_subitem_content=( 													
													SELECT iditem_subitem_content from item_subitem_content_detalle where iditem = cll.iditem and estado = 0 order by iditem_subitem_content_detalle limit 1
												)											
											),0)
											)),if(cll.cantidad = 'ND', 1000, cll.cantidad)) as stock 
	from carta_lista cll
        inner join item i on i.iditem = cll.iditem 
        inner join seccion s on s.idseccion = cll.idseccion
        inner JOIN carta c on c.idcarta = cll.idcarta 
        inner join categoria as catt on catt.idcategoria = c.idcategoria
        where (c.idsede = ${idsede} and s.idseccion= ${idseccion}) and catt.estado = 0 and i.estado=0 and cll.is_visible_cliente = 0`;
    
    res.status(200).send(rpt);
    
})

// consultar stock de un item
router.get("/get-stock-item/:idsede/:iditem", async (req, res) => {
    const { idsede, iditem } = req.params;
    const rpt = await prisma.$queryRaw`select cl.idcarta_lista, cl.idcarta, cl.idseccion, cl.iditem, i.descripcion, cl.precio, cl.cantidad as stock from carta_lista cl 
        inner join item i on i.iditem = cl.iditem 
        inner JOIN carta c on c.idcarta = cl.idcarta 
        where c.idsede = ${idsede} and i.estado=0 and cl.iditem = ${iditem}`;
    
    res.status(200).send(rpt);
    
})

// obtener seccion y los items seleccionados by listIdItem
router.post("/get-seccion-items", async (req, res) => {
    const { idsede, items } = req.body;     

    // verificamos si items es un json, sino lo es lo convertimos a json
    const _items = typeof items === 'string' ? JSON.parse(items) : items;
    


    // logger.debug('sql', `call procedure_get_seccion_items_chatbot(${idsede}, ${JSON.stringify(_items)})`);       
    const rpt: any = await prisma.$queryRaw`call procedure_get_seccion_items_chatbot(${idsede}, ${JSON.stringify(_items)})`        
    try {
        const data = {
            secciones: rpt[0].f0            
        }
        res.status(200).send(data);
    } catch (error) {
        res.status(500).send(error);
    }
})

// obtner informacion para el delivery de la sede
router.get("/get-info-delivery/:idsede", async (req, res) => {
    const { idsede } = req.params;
    const rpt = await prisma.$queryRaw`select JSON_OBJECT('latitude',s.latitude, 'longitude', s.longitude) coordenadas_sede, scd.ciudades ciudades_disponible, scd.parametros->>'$.km_limite' distancia_maxima from sede s 
        inner join sede_costo_delivery scd on s.idsede = scd.idsede 
        where s.idsede = ${idsede}`

    res.status(200).send(rpt); 
})

// reducir tokens
// obtener la paramtrosSedeDelivery
router.get("/get-parametros-delivery/:idsede", async (req, res) => {
    const { idsede } = req.params;
    const rptParams = await prisma.sede_costo_delivery.findMany({
        where: {
            AND: {
                idsede: Number(idsede),                
                estado: '0'
            }
        }
    })

    // coordenadas de la sede
    const rptSede:any = await prisma.sede.findMany({
        where: {
            idsede: Number(idsede)
        },
        select: {
            latitude: true,
            longitude: true
        }
    })

    let paramsSede: any[] = []    
    if ( rptParams.length == 0 ) {
        paramsSede = [{ "km_base": "2", "km_limite": "7", "km_base_costo": "3", "km_adicional_costo": "2", "obtener_coordenadas_del_cliente":"SI", "costo_fijo":"0" }]
    } else {
        paramsSede = rptParams
    }

    
    const dataRpt = {
        obtener_coordenadas_del_cliente: paramsSede[0].parametros.obtener_coordenadas_del_cliente || 'SI',
        coordenadas_sede: {
            latitude: rptSede[0].latitude,
            longitude: rptSede[0].longitude
        },
        ciudades_disponible: paramsSede[0].ciudades,
        distancia_maxima_en_kilometros: paramsSede[0].parametros.km_limite,
        costo_delivery: 0,
        parametros_delivery: paramsSede[0].parametros
    }
    

    res.status(200).send(dataRpt);
})


// cocina estructura de pedido
router.post("/get-estructura-pedido", async (req, res, next) => {
    const { items, tipo_entrega, datos_entrega, idsede } = req.body;    
    const estrutura_pedido = await getEstructuraPedido(items, tipo_entrega, datos_entrega, idsede).catch(next);    
    res.status(200).send(estrutura_pedido);
})

// registrar nuevo cliente
router.post("/create-cliente-from-bot", async (req, res, next) => {
    const {telefono, idsede, nombres} = req.body;
    const rpt = await prisma.cliente.create({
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
    })
    const idcliente = rpt.idcliente;

    // ahora guardamos en cliente-sede
    await prisma.cliente_sede.create({
        data: {
            idcliente: idcliente,
            idsede: idsede,
            telefono: telefono         
        }
    })   

    res.status(200).send(rpt);
})


// guardar pedido realizado por el bot
router.post("/create-pedido-bot", async (req, res, next) => {
    const { idpedido, idsede } = req.body;
        
        const rpt = await prisma.pedido_bot.create({
            data: {
                idpedido: idpedido,
                fecha: new Date(),
                idsede: idsede
            }
        }).catch(next);
        res.status(200).send(rpt);    
})

// cuenta los pedidos del bot
router.get("/count-pedidos-bot/:idsede", async (req, res, next) => {
    const { idsede } = req.params;
    const rpt = await prisma.pedido_bot.count({
        where: {
            idsede: Number(idsede)
        }
    }).catch(next);     
        
    const rptCount = {
        count: rpt    
    };
    res.status(200).send(rptCount)
})

// lista de productos disponibles para el bot
router.get("/get-list-productos-disponibles/:idsede", async (req, res, next) => {    
    const { idsede } = req.params;    
    try {
        const rpt: any = await prisma.$queryRaw`call procedure_secciones_mas_salen_bot(${idsede})`        

        let listProductos: any[] = []
        rpt.forEach((seccion: any) => {
            const seccionAdd = {
                idseccion: seccion.f0,
                seccion: seccion.f1,
                items: seccion.f2,
            }            
            listProductos.push(seccionAdd)
        })        
        res.status(200).send(listProductos);
    } catch (error) {
        next(error);
    } finally {
    }
})

// registra la direccion del cliente para el pedido - bot
router.post("/create-direccion-cliente-pedido-bot", async (req, res, next) => {
    const { direccion, idcliente } = req.body;   
    // logger.debug('direccion', direccion); 
    // logger.debug('idcliente', idcliente);

    // 1 - buscar si la direccion ya existe
    const rptDireccion: any = await prisma.cliente_pwa_direccion.findMany({
        where: {
            AND: {
                idcliente: idcliente,
                direccion: direccion.direccion
            }
        }
    }).catch(next);

    // si la direccion ya existe retornamos
    if (rptDireccion.length > 0) {
        res.status(200).send(rptDireccion);
        return;
    }

    const rpt = await prisma.cliente_pwa_direccion.create({        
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
    }).catch(next);
    res.status(200).send(rpt);
})

// registra la cantidad de token utilizado por idsede
router.post("/register-used-gpt-sede", async (req, res, next) => {
    const { data } = req.body;    
    const rpt: any = await prisma.$queryRaw`call procedure_use_gpt(${JSON.stringify(data)})`        
    try {        
        res.status(200).send(data);
    } catch (error) {
        res.status(500).send(error);
    }
})

// consultar el estado del pedido
router.get("/get-estado-pedido/:idsede/:telefono", async (req, res) => {
    const { idsede, telefono } = req.params;
    const rpt: any = await prisma.$queryRaw`call procedure_get_estado_pedido_bot(${idsede}, ${telefono})`
    res.status(200).send(rpt);    
})

// bloquear numero de telefono
router.post("/bloquear-telefono", async (req, res, next) => {
    const { telefono, info } = req.body;
    // el panel manda idsede como string (viene del token de sesión); Prisma
    // exige Int y sin esta conversión el create explotaba con
    // PrismaClientValidationError → la pausa nunca persistía a BD.
    const idsede = Number(req.body.idsede);
    if (!telefono || !Number.isInteger(idsede)) {
        return res.status(400).send({ error: 'telefono e idsede (numérico) son requeridos' });
    }
    try {
        // idempotente: borra cualquier fila previa del mismo número antes de crear,
        // así nunca aparece 2 veces en la lista de pausados aunque las peticiones
        // (pausar/activar disparadas sin await) lleguen desordenadas.
        await prisma.chatbot_num_bloqueados.deleteMany({
            where: { telefono: String(telefono), idsede: idsede }
        }).catch(() => {});
        const rpt = await prisma.chatbot_num_bloqueados.create({
            data: {
                telefono: String(telefono),
                idsede: idsede,
                info: info,
                fecha_bloqueo: new Date()
            }
        });
        res.status(200).send(rpt);
    } catch (err) {
        next(err);
    }
})

// desbloquear numero de telefono
router.post("/desbloquear-telefono", async (req, res, next) => {
    const { telefono } = req.body;
    const idsede = Number(req.body.idsede); // mismo caso: el panel manda string
    if (!telefono || !Number.isInteger(idsede)) {
        return res.status(400).send({ error: 'telefono e idsede (numérico) son requeridos' });
    }
    try {
        const rpt = await prisma.chatbot_num_bloqueados.deleteMany({
            where: {
                AND: {
                    telefono: String(telefono),
                    idsede: idsede
                }
            }
        });
        res.status(200).send(rpt);
    } catch (err) {
        next(err);
    }
})

// listar telefonos bloqueados
router.get("/list-telefonos-bloqueados/:idsede", async (req, res) => {
    const { idsede } = req.params;
    const rpt = await prisma.chatbot_num_bloqueados.findMany({
        select: {
            info: true,
            fecha_bloqueo: true,
        },
        where: {
            idsede: Number(idsede)
        },
        orderBy: { fecha_bloqueo: 'asc' }
    })
    // dedup por teléfono (limpia filas duplicadas de pausas anteriores; se queda con la más antigua)
    const vistos = new Set<string>();
    const unicos = rpt.filter((item: any) => {
        const tel = item?.info?.telefono;
        if (!tel || vistos.has(tel)) return false;
        vistos.add(tel);
        return true;
    });
    res.status(200).send(unicos);
})

// consultar numero bloqueado
router.get("/get-telefono-bloqueado/:telefono/:idsede", async (req, res) => {
    const { telefono, idsede } = req.params;
    const rpt = await prisma.chatbot_num_bloqueados.findMany({
        where: { 
            AND: {
                telefono: telefono,
                idsede: Number(idsede)
            }
        }
    })

    // retornar verdadero si el telefono esta bloqueado
    res.status(200).send(rpt.length > 0);
})

// guardar / actualizar la referencia (nota manual) de un cliente para el chatbot.
// El chatbot la lee en /contexto y la respeta como regla fija del cliente.
router.post("/guardar-referencia-cliente", async (req, res, next) => {
    const idsede = Number(req.body?.idsede);
    // Siempre en forma canónica (51 + 9 dígitos): el panel recibe el número de
    // WhatsApp y el operador lo teclea sin 51; antes quedaban en formatos distintos.
    const tel = normalizarTelefono(req.body?.telefono);
    if (!Number.isInteger(idsede) || !tel) return res.status(400).send({ error: 'idsede y telefono son requeridos' });
    const texto = String(req.body?.referencia ?? '').trim();
    try {
        // Se borran también las variantes legacy (ej. guardada con 9 dígitos) para
        // que no quede una nota vieja duplicada compitiendo con la nueva.
        await prisma.chatbot_cliente_referencia.deleteMany({
            where: { idsede, telefono: { in: variantesTelefono(tel) } }
        });
        // referencia vacía = borrar la nota.
        if (texto === '') return res.status(200).send({ referencia: '' });
        const rpt = await prisma.chatbot_cliente_referencia.create({
            data: { idsede, telefono: tel, referencia: texto }
        });
        res.status(200).send(rpt);
    } catch (err) {
        next(err);
    }
})

// consultar la referencia (nota manual) de un cliente — tolerante al formato
router.get("/get-referencia-cliente/:telefono/:idsede", async (req, res, next) => {
    try {
        const rpt = await prisma.chatbot_cliente_referencia.findFirst({
            where: { idsede: Number(req.params.idsede), telefono: { in: variantesTelefono(req.params.telefono) } },
            orderBy: { updated_at: 'desc' }
        });
        res.status(200).send({ referencia: rpt?.referencia || '' });
    } catch (err) {
        next(err);
    }
})

// Listado de clientes con referencia de la sede (pestaña "Con referencia" del panel).
// Lleva auth + authSede: son datos de clientes y sin candado cualquiera los leería.
router.get("/referencias-cliente/:idsede", auth, authSede, async (req, res, next) => {
    try {
        const rpt = await prisma.chatbot_cliente_referencia.findMany({
            where: { idsede: Number(req.params.idsede) },
            select: { telefono: true, referencia: true, updated_at: true },
            orderBy: { updated_at: 'desc' }
        });
        res.status(200).send(rpt);
    } catch (err) {
        next(err);
    }
})

// horarios por dia y hora
// obtener horarios de trabajo por dia
router.get("/get-horario-dias/:idsede", async (req, res) => {
    const { idsede } = req.params;
    try {
        const rpt: any = await prisma.$queryRaw`
            SELECT 
                idsede_horario_trabajo,
                idsede,
                de,
                a,
                estado,
                numdia,
                desdia
            FROM sede_horario_trabajo
            WHERE idsede = ${Number(idsede)}
            and estado = '0'
            ORDER BY numdia
        `;
        res.status(200).send(rpt);
    } catch (error) {
        res.status(500).send(error);
    }
});

// guardar o modificar horario de trabajo
router.post("/set-horario-dias", async (req, res, next) => {
    const { idsede, horarios } = req.body;
    
    try {
        // Eliminar todos los horarios existentes de la sede
        await prisma.$executeRaw`
            DELETE FROM sede_horario_trabajo 
            WHERE idsede = ${idsede}
        `;
        
        // Insertar los nuevos horarios del array
        let insertados = 0;
        for (const horario of horarios) {
            const { de, a, estado, numdia } = horario;
            
            // Guardar todos los días en una sola fila
            await prisma.$executeRaw`
                INSERT INTO sede_horario_trabajo (idsede, de, a, estado, numdia, desdia)
                VALUES (${idsede}, ${de}, ${a}, ${estado}, ${numdia}, ${null})
            `;
            insertados++;
        }
        
        res.status(200).send({ 
            success: true, 
            message: 'Horarios actualizados correctamente',
            horariosInsertados: insertados 
        });
    } catch (error) {
        next(error);
    }
});

// end point donde se pone run o stop al chatbot
router.get('/run/:idsede', async (req, res, next) => {
    try {
        const { idsede } = req.params;
        
        const idSedeNum = Number(idsede);
        if (isNaN(idSedeNum) || idSedeNum <= 0) {
            return res.status(400).json({ error: 'ID de sede inválido' });
        }
        
        const sede = await prisma.sede.update({
            where: { idsede: idSedeNum },
            data: { chatbot_run: '1' }
        });
        
        res.status(200).json({ message: 'Chatbot iniciado', sede });
    } catch (error: any) {
        if (error.code === 'P2025') {
            return res.status(404).json({ error: 'Sede no encontrada' });
        }
        next(error);
    }
});

router.get('/stop/:idsede', async (req, res, next) => {
    try {
        const { idsede } = req.params;
        
        const idSedeNum = Number(idsede);
        if (isNaN(idSedeNum) || idSedeNum <= 0) {
            return res.status(400).json({ error: 'ID de sede inválido' });
        }
        
        const sede = await prisma.sede.update({
            where: { idsede: idSedeNum },
            data: { chatbot_run: '0' }
        });
        
        res.status(200).json({ message: 'Chatbot detenido', sede });
    } catch (error: any) {
        if (error.code === 'P2025') {
            return res.status(404).json({ error: 'Sede no encontrada' });
        }
        next(error);
    }
});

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
const sedeValida = (raw: any): number | null => {
    const n = Number(raw);
    return !Number.isInteger(n) || n <= 0 ? null : n;
};

// Comprime con Ghostscript la carta PDF de la categoría si supera el umbral.
// El archivo sale de la BD (categoría de la sede autenticada), nunca del body:
// así nadie puede pisar PDFs ajenos de files-bot/. Se llama tras guardar la carta.
router.post('/carta-pdf-optimizar/:idsede/:idcategoria', auth, authSede, async (req: any, res) => {
    try {
        const idsede = sedeValida(req.params.idsede);
        const idcategoria = sedeValida(req.params.idcategoria);
        if (!idsede || !idcategoria) return res.status(400).json({ success: false, error: 'Parámetros inválidos' });

        const categoria = await prisma.categoria.findFirst({
            where: { idcategoria, idsede }, select: { url_carta: true }
        });
        const archivo = categoria?.url_carta;
        if (!archivo || !esPdf(archivo)) return res.status(400).json({ success: false, error: 'La carta no es un PDF' });

        const r = await optimizarPdfCarta(archivo);
        res.status(200).json({ success: true, ...r });
    } catch (error) {
        logger.error('Error en carta-pdf-optimizar', error);
        res.status(500).json({ success: false, error: 'Error al optimizar el PDF' });
    }
});

// Indexa (OCR) la carta actual de la sede. Idempotente: si la imagen no cambió, devuelve el índice vigente.
router.post('/carta-indexar/:idsede', auth, authSede, async (req: any, res) => {
    try {
        const idsede = sedeValida(req.params.idsede);
        if (!idsede) return res.status(400).json({ success: false, error: 'ID de sede inválido' });

        const r = await construirIndice(idsede, prisma);
        // Invalida también cuando la carta resultó demasiado larga: el índice previo se
        // borró y no hay que seguir sirviendo la imagen tachada vieja hasta 5 min.
        if (r.indice || r.motivo) invalidarVentana(idsede);
        res.status(200).json({ success: !!r.indice, indice: r.indice, ...(r.motivo ? { motivo: r.motivo, lineas: r.lineas, max: r.max } : {}) });
    } catch (error) {
        logger.error('Error en carta-indexar', error);
        res.status(500).send({ error: 'Error al indexar la carta' });
    }
});

router.get('/carta-indice/:idsede', auth, authSede, async (req: any, res) => {
    try {
        const idsede = sedeValida(req.params.idsede);
        if (!idsede) return res.status(400).json({ success: false, error: 'ID de sede inválido' });

        const indice = await leerIndice(idsede);
        res.status(200).json({ success: true, indice });
    } catch (error) {
        logger.error('Error en carta-indice', error);
        res.status(500).send({ error: 'Error al leer el indice' });
    }
});

// Modo manual: el operador marca/desmarca agotados por texto de línea. Reemplaza el set completo.
router.put('/carta-agotados/:idsede', auth, authSede, async (req: any, res) => {
    try {
        const idsede = sedeValida(req.params.idsede);
        if (!idsede) return res.status(400).json({ success: false, error: 'ID de sede inválido' });

        // Se exige el array explícito: un body malformado no debe interpretarse
        // como "ningún agotado" y borrar en silencio lo que marcó el operador.
        const recibidos = req.body?.textos;
        if (!Array.isArray(recibidos) || recibidos.some((t: any) => typeof t !== 'string')) {
            return res.status(400).json({ success: false, error: 'textos debe ser un array de strings' });
        }

        const textos = new Set<string>(recibidos);
        const idx = await leerIndice(idsede);
        if (!idx) return res.status(404).json({ success: false, error: 'Sin indice; indexa la carta primero' });

        const actualizado = {
            ...idx,
            lineas: idx.lineas.map((l) => ({ ...l, agotado: textos.has(l.texto) })),
            actualizado: new Date().toISOString()
        };
        const ok = await guardarIndice(idsede, actualizado);
        invalidarVentana(idsede); // el próximo pedido de carta regenera ya
        res.status(200).json({ success: ok });
    } catch (error) {
        logger.error('Error en carta-agotados', error);
        res.status(500).send({ error: 'Error al guardar agotados' });
    }
});

// Preview para el panel: fuerza regeneración inmediata (sin esperar la ventana)
router.get('/carta-preview/:idsede', auth, authSede, async (req: any, res) => {
    try {
        const idsede = sedeValida(req.params.idsede);
        if (!idsede) return res.status(400).json({ success: false, error: 'ID de sede inválido' });

        invalidarVentana(idsede);
        const r = await generarCartaTachada(idsede, prisma);
        res.status(200).json({ success: true, ...r });
    } catch (error) {
        logger.error('Error en carta-preview', error);
        res.status(500).send({ error: 'Error al generar preview' });
    }
});

export default router;

