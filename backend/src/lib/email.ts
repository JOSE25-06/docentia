/**
 * Email Service — SKULL AI
 * Envío de credenciales y notificaciones a docentes vía Resend API
 */

interface WelcomeEmailParams {
  to: string;
  name?: string | null;
  plan: string;
  password?: string;
  loginUrl: string;
}

interface SubscriptionUpdatedEmailParams {
  to: string;
  name?: string | null;
  plan: string;
  loginUrl: string;
}

const RESEND_API_URL = 'https://api.resend.com/emails';

export async function sendWelcomeCredentialsEmail(params: WelcomeEmailParams): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn('[Email] RESEND_API_KEY no está configurado. Omitiendo envío de correo de bienvenida.');
    console.info(`[Email Backup] Docente: ${params.to} | Plan: ${params.plan} (credenciales redactadas por seguridad)`);
    return false;
  }

  const fromEmail = process.env.RESEND_FROM_EMAIL || 'SKULL <notificaciones@skull.pe>';
  const planLabel = params.plan === 'senior' ? 'Plan Senior (500 Créditos)' : 'Plan Junior (250 Créditos)';
  const queriesLabel = params.plan === 'senior'
    ? '500 Créditos Mensuales + Soporte Prioritario con los 8 Especialistas CNEB'
    : '250 Créditos Pedagógicos Mensuales con los 8 Especialistas CNEB';
  const greetingName = params.name ? `Prof(a). ${params.name}` : 'Estimado(a) Docente';

  const html = `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Bienvenido(a) a SKULL</title>
</head>
<body style="margin:0;padding:0;background-color:#0b172a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f8fafc;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color:#0b172a;padding:40px 10px;">
    <tr>
      <td align="center">
        <table width="100%" style="max-width:600px;background-color:#1e293b;border:1px solid rgba(29,108,219,0.35);border-radius:16px;overflow:hidden;box-shadow:0 20px 40px rgba(0,0,0,0.6);">
          
          <!-- Header Azul Real -->
          <tr>
            <td style="padding:32px 30px 24px;text-align:center;background:linear-gradient(180deg, rgba(29,108,219,0.2) 0%, rgba(30,41,59,0) 100%);border-bottom:1px solid rgba(29,108,219,0.2);">
              <h1 style="margin:0;font-size:26px;letter-spacing:2px;color:#ffffff;font-weight:900;">
                SKULL
              </h1>
              <p style="margin:6px 0 0;font-size:12px;letter-spacing:1px;color:#94a3b8;text-transform:uppercase;">
                Inteligencia Artificial para tu formación pedagógica
              </p>
            </td>
          </tr>

          <!-- Contenido Principal -->
          <tr>
            <td style="padding:32px 30px;">
              <h2 style="margin:0 0 16px;font-size:20px;color:#ffffff;font-weight:600;">
                ¡Bienvenido(a) a su plataforma pedagógica, ${greetingName}!
              </h2>
              <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#cbd5e1;">
                Su acceso a <strong style="color:#60a5fa;">SKULL</strong> se encuentra completamente activo en el <strong style="color:#60a5fa;">${planLabel}</strong> (${queriesLabel}).
              </p>

              <!-- Tarjeta de Credenciales -->
              <table width="100%" style="background-color:#0f172a;border:1px solid rgba(29,108,219,0.3);border-radius:12px;margin:24px 0;padding:20px;">
                <tr>
                  <td>
                    <p style="margin:0 0 12px;font-size:11px;font-weight:700;color:#60a5fa;text-transform:uppercase;letter-spacing:1px;">
                      Credenciales de Acceso
                    </p>
                    <p style="margin:6px 0;font-size:14px;color:#ffffff;">
                      <span style="color:#94a3b8;">Usuario / Correo:</span> <strong>${params.to}</strong>
                    </p>
                    ${params.password ? `
                    <p style="margin:6px 0;font-size:14px;color:#ffffff;">
                      <span style="color:#94a3b8;">Contraseña temporal:</span> <code style="background-color:#1e293b;padding:4px 8px;border-radius:6px;color:#93c5fd;font-weight:700;border:1px solid rgba(59,130,246,0.3);">${params.password}</code>
                    </p>
                    ` : ''}
                    <p style="margin:12px 0 0;font-size:11px;color:#94a3b8;line-height:1.4;">
                      * Podrá actualizar su contraseña desde su perfil en cualquier momento.
                    </p>
                  </td>
                </tr>
              </table>

              <!-- Botón de Ingreso -->
              <table border="0" cellspacing="0" cellpadding="0" style="margin:28px auto 24px;">
                <tr>
                  <td align="center" bgcolor="#1d6cdb" style="border-radius:10px;background-color:#1d6cdb;padding:0;">
                    <a href="${params.loginUrl}" target="_blank" style="display:inline-block;padding:16px 38px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:14px;font-weight:700;color:#ffffff !important;text-decoration:none;border-radius:10px;text-transform:uppercase;letter-spacing:1px;background-color:#1d6cdb;">
                      <span style="color:#ffffff !important;font-weight:700;">INGRESAR A SKULL &rarr;</span>
                    </a>
                  </td>
                </tr>
              </table>

              <!-- Qué incluye -->
              <div style="margin-top:24px;padding-top:20px;border-top:1px solid rgba(255,255,255,0.08);">
                <p style="margin:0 0 10px;font-size:12px;font-weight:600;color:#60a5fa;text-transform:uppercase;letter-spacing:1px;">
                  Su suscripción pedagógica incluye:
                </p>
                <ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.6;color:#94a3b8;">
                  <li>9 Docentes formadores especialistas en el Currículo Nacional CNEB (MINEDU)</li>
                  <li>Generación y adaptación de Sesiones, Unidades y Proyectos de Aprendizaje</li>
                  <li>Diseño de Rúbricas analíticas y holísticas según R.V.M. 094-2020-MINEDU</li>
                  <li>Escaneo inteligente de materiales curriculares y fichas de trabajo</li>
                </ul>
              </div>

            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:20px 30px;background-color:#0f172a;border-top:1px solid rgba(255,255,255,0.06);text-align:center;">
              <p style="margin:0;font-size:12px;color:#64748b;">
                SKULL · Inteligencia Artificial para la Formación · Perú
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;

  try {
    const res = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [params.to],
        subject: `¡Bienvenido(a) a SKULL! Su acceso al ${planLabel} está listo`,
        html,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error('[Email] Falló el envío vía Resend:', errText);
      return false;
    }
    console.log(`[Email] Correo de bienvenida enviado a: ${params.to}`);
    return true;
  } catch (err) {
    console.error('[Email] Error inesperado en sendWelcomeCredentialsEmail:', err);
    return false;
  }
}

export async function sendSubscriptionUpdatedEmail(params: SubscriptionUpdatedEmailParams): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return false;

  const fromEmail = process.env.RESEND_FROM_EMAIL || 'SKULL <notificaciones@skull.pe>';
  const planLabel = params.plan === 'senior' ? 'Plan Senior (500 Créditos)' : 'Plan Junior (250 Créditos)';
  const greetingName = params.name ? `Prof(a). ${params.name}` : 'Estimado(a) Docente';

  const html = `
<!DOCTYPE html>
<html lang="es">
<body style="margin:0;padding:0;background-color:#0b172a;font-family:sans-serif;color:#f8fafc;">
  <table width="100%" style="background-color:#0b172a;padding:30px 10px;">
    <tr>
      <td align="center">
        <table width="100%" style="max-width:560px;background-color:#1e293b;border:1px solid rgba(29,108,219,0.3);border-radius:12px;padding:28px;">
          <tr>
            <td>
              <h1 style="color:#60a5fa;font-size:20px;margin:0 0 10px;">SKULL &bull; Suscripción Actualizada</h1>
              <p style="color:#cbd5e1;font-size:14px;line-height:1.5;">
                Hola ${greetingName}, confirmamos que su cuenta pedagógica ha sido actualizada con éxito al <strong style="color:#60a5fa;">${planLabel}</strong>.
              </p>
              <p style="color:#94a3b8;font-size:13px;line-height:1.5;margin:12px 0;">
                ✓ Sus consultas y herramientas pedagógicas están activas de inmediato.<br>
                ✓ Sus credenciales de ingreso (correo y contraseña) se mantienen sin cambios.<br>
                ✓ Su periodo corre a partir de hoy.
              </p>
              <p style="margin:20px 0;">
                <a href="${params.loginUrl}" style="display:inline-block;padding:12px 24px;background:#1d6cdb;color:#ffffff !important;text-decoration:none;font-weight:700;border-radius:8px;">
                  Ingresar a SKULL &rarr;
                </a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;

  try {
    const res = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [params.to],
        subject: `Suscripción Actualizada a ${planLabel} - SKULL`,
        html,
      }),
    });
    return res.ok;
  } catch (err) {
    console.error('[Email] Error enviando actualización de suscripción:', err);
    return false;
  }
}
