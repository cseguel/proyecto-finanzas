const functions = require('firebase-functions');
const admin     = require('firebase-admin');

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
