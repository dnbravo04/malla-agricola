import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { setGlobalOptions } from "firebase-functions";
import * as logger from "firebase-functions/logger";
import { onSchedule } from "firebase-functions/v2/scheduler";

setGlobalOptions({ maxInstances: 10 });

initializeApp();

interface EvaluacionEnFirestore {
  n?: string;
  f?: string;
}

/** Copia mínima de diasHasta (src/domain/logic.ts) — este codebase de Functions no comparte módulos con el app Vite. */
function diasHasta(fechaISO: string, hoy: Date): number | null {
  if (!fechaISO) return null;
  const objetivo = new Date(fechaISO + "T12:00:00");
  const referencia = new Date(hoy);
  referencia.setHours(12, 0, 0, 0);
  return Math.round((objetivo.getTime() - referencia.getTime()) / 86400000);
}

/**
 * Una vez al día: para cada usuario, revisa sus evaluaciones (semestre en
 * curso) y manda push a las que caen en exactamente 7 o 1 día — regla 2 del
 * pedido original de Hito 3. Necesita el plan Blaze (Cloud Scheduler).
 */
export const recordatoriosEvaluaciones = onSchedule(
  { schedule: "every day 08:00", timeZone: "America/Bogota" },
  async () => {
    const db = getFirestore();
    const mensajeria = getMessaging();
    const hoy = new Date();

    const usuarios = await db.collection("usuarios").listDocuments();
    logger.info(`Revisando ${usuarios.length} usuario(s).`);

    for (const usuarioRef of usuarios) {
      const semestreSnap = await usuarioRef.collection("datos").doc("semestre").get();
      const evals = (semestreSnap.data()?.evals ?? {}) as Record<string, EvaluacionEnFirestore[]>;

      const avisos: string[] = [];
      for (const codigo of Object.keys(evals)) {
        for (const evaluacion of evals[codigo] ?? []) {
          const dias = diasHasta(evaluacion.f ?? "", hoy);
          if (dias === 7 || dias === 1) {
            const nombre = evaluacion.n || "Evaluación";
            avisos.push(`${nombre}: ${dias === 1 ? "mañana" : "en 7 días"}`);
          }
        }
      }
      if (!avisos.length) continue;

      const tokensSnap = await usuarioRef.collection("fcmTokens").listDocuments();
      const tokens = tokensSnap.map((t) => t.id);
      if (!tokens.length) continue;

      const resultado = await mensajeria.sendEachForMulticast({
        tokens,
        notification: {
          title: avisos.length === 1 ? "Evaluación próxima" : `${avisos.length} evaluaciones próximas`,
          body: avisos.join(" · "),
        },
      });
      logger.info(`${usuarioRef.id}: ${resultado.successCount}/${tokens.length} notificaciones enviadas.`);

      // Tokens que ya no sirven (el navegador los invalidó) — se limpian para no reintentar siempre.
      resultado.responses.forEach((r, i) => {
        if (!r.success && r.error?.code === "messaging/registration-token-not-registered") {
          usuarioRef.collection("fcmTokens").doc(tokens[i]).delete().catch(() => undefined);
        }
      });
    }
  },
);
