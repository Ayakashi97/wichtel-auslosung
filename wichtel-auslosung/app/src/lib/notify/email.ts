import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../env';
import { renderHtml, renderText, subjectFor } from './template';
import type { NotificationProvider } from './types';

let transporter: Transporter | undefined;

export const emailProvider: NotificationProvider = {
  channel: 'email',
  label: 'E-Mail',
  unavailable() {
    const e = env();
    return e.smtp_host && e.smtp_from ? null : 'SMTP ist nicht konfiguriert (smtp_host, smtp_from).';
  },
  canReach: (to) => !!to.email,
  async send({ kind, to, vars, template }) {
    const e = env();
    transporter ??= nodemailer.createTransport({
      host: e.smtp_host,
      port: e.smtp_port,
      secure: e.smtp_secure,
      auth: e.smtp_user ? { user: e.smtp_user, pass: e.smtp_password } : undefined,
    });
    try {
      const info = await transporter.sendMail({
        from: e.smtp_from,
        to: { name: to.name, address: to.email! },
        subject: subjectFor(vars.event, kind),
        text: renderText(template, vars),
        html: renderHtml(template, vars),
      });
      return { ok: true, providerMessageId: info.messageId };
    } catch (err) {
      return { ok: false, error: (err as Error).message.slice(0, 500) };
    }
  },
};
