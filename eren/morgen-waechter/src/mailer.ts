import nodemailer from "nodemailer";

export interface OutgoingMail {
  to: string;
  subject: string;
  body: string;
}

export interface Mailer {
  send(mail: OutgoingMail): Promise<{ messageId: string }>;
}

/** Gmail SMTP mit App-Passwort. Wird ausschließlich nach ausdrücklicher Freigabe aufgerufen. */
export class GmailMailer implements Mailer {
  private readonly transport;

  constructor(
    private readonly user: string,
    appPassword: string,
  ) {
    this.transport = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user, pass: appPassword },
    });
  }

  async send(mail: OutgoingMail): Promise<{ messageId: string }> {
    const info = await this.transport.sendMail({
      from: this.user,
      to: mail.to,
      subject: mail.subject,
      text: mail.body,
    });
    return { messageId: String(info.messageId) };
  }
}

/** Platzhalter, wenn kein App-Passwort gesetzt ist: Senden schlägt sauber fehl. */
export class DisabledMailer implements Mailer {
  async send(): Promise<{ messageId: string }> {
    throw new Error("Mailversand ist nicht eingerichtet (GMAIL_APP_PASSWORD fehlt)");
  }
}
