/** Sends a test email with what's in .env, to know whether failure alerts will get through. */
import { sendMail } from '../api/_alert.js';

const sent = await sendMail({ subject: 'Divydoo: prueba', text: 'Si te llega esto, los avisos de fallos funcionan.' }, process.env);
if (!sent) throw new Error('Faltan SMTP_USER, SMTP_PASSWORD o ALERT_EMAIL en .env');
console.log(`Enviado a ${process.env.ALERT_EMAIL}`);
