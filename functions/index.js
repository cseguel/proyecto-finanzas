const functions = require('firebase-functions');
const admin     = require('firebase-admin');
const nodemailer = require('nodemailer');

admin.initializeApp();

/**
 * Se ejecuta todos los días a las 8:00 AM hora de Chile.
 * Busca eventos cuya fechaInicio sea hoy y envía push
 * a los tokens FCM correspondientes.
 */
exports.notificarEventosHoy = functions.pubsub
  .schedule('0 8 * * *')
  .timeZone('America/Santiago')
  .onRun(async () => {
    const db = admin.firestore();

    // Fecha de hoy en formato YYYY-MM-DD (en zona Chile)
    const hoy = new Date(
      new Date().toLocaleString('en-US', { timeZone: 'America/Santiago' })
    );
    const yyyy = hoy.getFullYear();
    const mm   = String(hoy.getMonth() + 1).padStart(2, '0');
    const dd   = String(hoy.getDate()).padStart(2, '0');
    const fechaHoy = `${yyyy}-${mm}-${dd}`;

    console.log('Buscando eventos para:', fechaHoy);

    // Obtener eventos de hoy
    const eventosSnap = await db.collection('eventos')
      .where('fechaInicio', '==', fechaHoy)
      .get();

    if (eventosSnap.empty) {
      console.log('Sin eventos hoy.');
      return null;
    }

    // Obtener todos los tokens FCM registrados
    const tokensSnap = await db.collection('fcm_tokens').get();
    if (tokensSnap.empty) {
      console.log('Sin tokens FCM registrados.');
      return null;
    }

    // Mapa profileKey -> token
    const tokenMap = {};
    tokensSnap.docs.forEach(d => {
      tokenMap[d.id] = d.data().token;
    });
    const todosLosTokens = Object.values(tokenMap);

    // Enviar notificación por cada evento
    for (const eventoDoc of eventosSnap.docs) {
      const evento = eventoDoc.data();
      const titulo = evento.titulo ?? 'Evento hoy';
      const tipo   = evento.tipo;    // 'Compartido' | 'Personal'
      const persona = evento.persona;

      let tokens = [];
      if (tipo === 'Compartido') {
        tokens = todosLosTokens;
      } else {
        // Personal: solo notificar al dueño
        const clave = persona.replace(/ /g, '_');
        if (tokenMap[clave]) tokens = [tokenMap[clave]];
      }

      if (tokens.length === 0) continue;

      try {
        const resultado = await admin.messaging().sendEachForMulticast({
          tokens,
          notification: {
            title: '📅 Evento hoy',
            body: titulo,
          },
        });
        console.log(
          `"${titulo}" → ${resultado.successCount} enviados, ${resultado.failureCount} errores`
        );
      } catch (err) {
        console.error(`Error enviando "${titulo}":`, err);
      }
    }

    return null;
  });

/**
 * Se ejecuta todos los días a las 8:00 AM hora de Chile.
 * Busca cumpleaños cuyo mes y día coincidan con hoy y envía push.
 */
exports.notificarCumpleanosHoy = functions.pubsub
  .schedule('0 8 * * *')
  .timeZone('America/Santiago')
  .onRun(async () => {
    const db = admin.firestore();

    const hoy = new Date(
      new Date().toLocaleString('en-US', { timeZone: 'America/Santiago' })
    );
    const mm = String(hoy.getMonth() + 1).padStart(2, '0');
    const dd = String(hoy.getDate()).padStart(2, '0');
    // Buscar documentos cuya fecha termine en -MM-DD
    const cumplesnap = await db.collection('cumpleanos').get();
    const hoy_mmd = `${mm}-${dd}`;

    const cumpleHoy = cumplesnap.docs.filter(d => {
      const fecha = d.data().fecha ?? '';
      return fecha.slice(5) === hoy_mmd; // YYYY-MM-DD -> MM-DD
    });

    if (cumpleHoy.length === 0) {
      console.log('Sin cumpleaños hoy.');
      return null;
    }

    const tokensSnap = await db.collection('fcm_tokens').get();
    if (tokensSnap.empty) return null;

    const tokenMap = {};
    tokensSnap.docs.forEach(d => { tokenMap[d.id] = d.data().token; });
    const todosLosTokens = Object.values(tokenMap);

    for (const cumpleDoc of cumpleHoy) {
      const c = cumpleDoc.data();
      const nombre = c.nombre ?? 'Alguien';
      const tipo   = c.tipo ?? 'Compartido';
      const persona = c.persona ?? '';
      const anioNac = parseInt((c.fecha ?? '').split('-')[0], 10);
      const edad = hoy.getFullYear() - anioNac;

      let tokens = [];
      if (tipo === 'Compartido') {
        tokens = todosLosTokens;
      } else {
        const clave = persona.replace(/ /g, '_');
        if (tokenMap[clave]) tokens = [tokenMap[clave]];
      }

      if (tokens.length === 0) continue;

      try {
        await admin.messaging().sendEachForMulticast({
          tokens,
          notification: {
            title: '🎂 Cumpleaños hoy',
            body: `${nombre} cumple ${edad} años hoy!`,
          },
        });
        console.log(`Notificación enviada: ${nombre} cumple ${edad}`);
      } catch (err) {
        console.error(`Error enviando cumpleaños "${nombre}":`, err);
      }
    }

    return null;
  });

/**
 * Se ejecuta el último día de cada mes a las 8:00 PM hora de Chile.
 * Envía un resumen financiero mensual por email a Carlos y Katherine.
 */
exports.resumenMensual = functions.pubsub
  .schedule('0 20 28-31 * *')
  .timeZone('America/Santiago')
  .onRun(async () => {
    const db = admin;

    // Verificar que hoy es el último día del mes
    const hoy = new Date(
      new Date().toLocaleString('en-US', { timeZone: 'America/Santiago' })
    );
    const manana = new Date(hoy);
    manana.setDate(hoy.getDate() + 1);
    if (manana.getDate() !== 1) {
      console.log('No es el último día del mes, saltando.');
      return null;
    }

    const mes  = hoy.getMonth() + 1;
    const anio = hoy.getFullYear();
    const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
    const mesNombre = MESES[hoy.getMonth()];

    console.log(`Generando resumen para ${mesNombre} ${anio}`);

    // Obtener todas las entradas del mes
    const snap = await admin.firestore().collection('entradas')
      .where('mes', '==', mes)
      .where('anio', '==', anio)
      .get();

    const entradas = snap.docs.map(d => ({ id: d.id, ...d.data() }));

    const perfiles = [
      { nombre: 'Carlos Seguel', email: 'carlos.seguel94@gmail.com' },
      { nombre: 'Katherine San Cristobal', email: 'kathysancristobal@gmail.com' },
    ];

    const cfg = functions.config().gmail || {};
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: cfg.user, pass: cfg.pass },
    });

    const fmt = (n) => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(n);

    for (const perfil of perfiles) {
      const gastos   = entradas.filter(e => e.tipo === 'Gasto' && e.persona === perfil.nombre);
      const ingresos = entradas.filter(e => e.tipo === 'Ingreso' && e.persona === perfil.nombre);
      const compartidos = entradas.filter(e => e.tipo === 'Compartido');

      const totalGastos   = gastos.reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
      const totalIngresos = ingresos.reduce((s, e) => s + (e.montoMensual ?? e.monto ?? 0), 0);
      const totalCompartidos = compartidos.reduce((s, e) => s + (e.monto ?? 0) / 2, 0);
      const balance = totalIngresos - totalGastos - totalCompartidos;

      const filasGastos = gastos.map(e =>
        `<tr><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9">${e.descripcion}</td>
         <td style="padding:6px 8px;border-bottom:1px solid #f1f5f9;text-align:right">${fmt(e.montoMensual ?? e.monto ?? 0)}</td>
         <td style="padding:6px 8px;border-bottom:1px solid #f1f5f9;text-align:center">
           <span style="background:${e.estado==='Pagado'?'#d1fae5':'#fee2e2'};color:${e.estado==='Pagado'?'#065f46':'#991b1b'};padding:2px 8px;border-radius:9999px;font-size:11px">${e.estado}</span>
         </td></tr>`
      ).join('');

      const filasIngresos = ingresos.map(e =>
        `<tr><td style="padding:6px 8px;border-bottom:1px solid #f1f5f9">${e.descripcion}</td>
         <td style="padding:6px 8px;border-bottom:1px solid #f1f5f9;text-align:right">${fmt(e.montoMensual ?? e.monto ?? 0)}</td></tr>`
      ).join('');

      const html = `
<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:'Inter',system-ui,sans-serif">
  <div style="max-width:560px;margin:32px auto;background:#fff;border-radius:24px;overflow:hidden;box-shadow:0 4px 24px rgba(15,23,42,0.08)">

    <!-- Header -->
    <div style="background:#1e40af;padding:28px 32px">
      <h1 style="margin:0;color:#fff;font-size:20px;font-weight:700">💰 Resumen de ${mesNombre} ${anio}</h1>
      <p style="margin:6px 0 0;color:#bfdbfe;font-size:14px">Hola ${perfil.nombre.split(' ')[0]}, acá va tu resumen financiero del mes.</p>
    </div>

    <!-- Balance -->
    <div style="padding:24px 32px;border-bottom:1px solid #f1f5f9">
      <p style="margin:0 0 8px;font-size:12px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:0.05em">Balance del mes</p>
      <p style="margin:0;font-size:28px;font-weight:800;color:${balance >= 0 ? '#065f46' : '#991b1b'}">${fmt(balance)}</p>
    </div>

    <!-- Resumen rápido -->
    <div style="display:flex;gap:0;border-bottom:1px solid #f1f5f9">
      <div style="flex:1;padding:20px 24px;text-align:center;border-right:1px solid #f1f5f9">
        <p style="margin:0 0 4px;font-size:11px;font-weight:600;color:#64748b;text-transform:uppercase">Ingresos</p>
        <p style="margin:0;font-size:18px;font-weight:700;color:#059669">${fmt(totalIngresos)}</p>
      </div>
      <div style="flex:1;padding:20px 24px;text-align:center;border-right:1px solid #f1f5f9">
        <p style="margin:0 0 4px;font-size:11px;font-weight:600;color:#64748b;text-transform:uppercase">Gastos</p>
        <p style="margin:0;font-size:18px;font-weight:700;color:#dc2626">${fmt(totalGastos)}</p>
      </div>
      <div style="flex:1;padding:20px 24px;text-align:center">
        <p style="margin:0 0 4px;font-size:11px;font-weight:600;color:#64748b;text-transform:uppercase">Compartidos</p>
        <p style="margin:0;font-size:18px;font-weight:700;color:#7c3aed">${fmt(totalCompartidos)}</p>
      </div>
    </div>

    <!-- Detalle gastos -->
    ${gastos.length > 0 ? `
    <div style="padding:24px 32px;border-bottom:1px solid #f1f5f9">
      <p style="margin:0 0 12px;font-size:13px;font-weight:700;color:#0f172a">Mis gastos</p>
      <table style="width:100%;border-collapse:collapse;font-size:13px">
        <thead>
          <tr style="background:#f8fafc">
            <th style="padding:6px 8px;text-align:left;font-weight:600;color:#64748b">Descripción</th>
            <th style="padding:6px 8px;text-align:right;font-weight:600;color:#64748b">Monto</th>
            <th style="padding:6px 8px;text-align:center;font-weight:600;color:#64748b">Estado</th>
          </tr>
        </thead>
        <tbody>${filasGastos}</tbody>
        <tfoot>
          <tr style="background:#fef2f2">
            <td style="padding:8px 8px;font-weight:700;color:#991b1b">Total</td>
            <td style="padding:8px 8px;text-align:right;font-weight:700;color:#991b1b">${fmt(totalGastos)}</td>
            <td></td>
          </tr>
        </tfoot>
      </table>
    </div>` : ''}

    <!-- Detalle ingresos -->
    ${ingresos.length > 0 ? `
    <div style="padding:24px 32px;border-bottom:1px solid #f1f5f9">
      <p style="margin:0 0 12px;font-size:13px;font-weight:700;color:#0f172a">Mis ingresos</p>
      <table style="width:100%;border-collapse:collapse;font-size:13px">
        <thead>
          <tr style="background:#f8fafc">
            <th style="padding:6px 8px;text-align:left;font-weight:600;color:#64748b">Descripción</th>
            <th style="padding:6px 8px;text-align:right;font-weight:600;color:#64748b">Monto</th>
          </tr>
        </thead>
        <tbody>${filasIngresos}</tbody>
        <tfoot>
          <tr style="background:#f0fdf4">
            <td style="padding:8px 8px;font-weight:700;color:#065f46">Total</td>
            <td style="padding:8px 8px;text-align:right;font-weight:700;color:#065f46">${fmt(totalIngresos)}</td>
          </tr>
        </tfoot>
      </table>
    </div>` : ''}

    <!-- Footer -->
    <div style="padding:20px 32px;text-align:center">
      <p style="margin:0;font-size:12px;color:#94a3b8">Enviado automáticamente por tu app de finanzas 💙</p>
    </div>

  </div>
</body>
</html>`;

      try {
        await transporter.sendMail({
          from: `"App Finanzas" <${cfg.user}>`,
          to: perfil.email,
          subject: `💰 Resumen ${mesNombre} ${anio}`,
          html,
        });
        console.log(`Email enviado a ${perfil.email}`);
      } catch (err) {
        console.error(`Error enviando a ${perfil.email}:`, err);
      }
    }

    return null;
  });
