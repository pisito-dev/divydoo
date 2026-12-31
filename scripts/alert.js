/** Sends a test email with what's in .env, to know whether failure alerts will get through. */
import { sendMail } from '../api/_alert.js';

const sent = await sendMail({ subject: 'Divydoo: test', text: 'If you get this, failure alerts work.' }, process.env);
if (!sent) throw new Error('SMTP_USER, SMTP_PASSWORD or ALERT_EMAIL missing in .env');
console.log(`Sent to ${process.env.ALERT_EMAIL}`);
