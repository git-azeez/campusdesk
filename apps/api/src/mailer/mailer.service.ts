import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

export interface MailMessage {
  to: string;
  subject: string;
  html?: string;
  text?: string;
}

/**
 * Optional nodemailer wrapper. When SMTP_HOST is empty it logs and resolves —
 * it never throws and never fails a request.
 */
@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private transporter: nodemailer.Transporter | null = null;

  constructor(private readonly configService: ConfigService) {}

  async send(message: MailMessage): Promise<void> {
    const host = this.configService.get<string>('SMTP_HOST');
    if (!host) {
      this.logger.log(
        `SMTP not configured — skipping email "${message.subject}" to ${message.to}`,
      );
      return;
    }
    try {
      const transporter = this.getTransporter(host);
      await transporter.sendMail({
        from: this.configService.get<string>(
          'MAIL_FROM',
          'CampusDesk <no-reply@campusdesk.eu>',
        ),
        ...message,
      });
    } catch (err) {
      this.logger.error(
        `Failed to send email to ${message.to}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  private getTransporter(host: string): nodemailer.Transporter {
    if (!this.transporter) {
      this.transporter = nodemailer.createTransport({
        host,
        port: Number(this.configService.get<string>('SMTP_PORT', '587')),
        secure:
          Number(this.configService.get<string>('SMTP_PORT', '587')) === 465,
        auth: this.configService.get<string>('SMTP_USER')
          ? {
              user: this.configService.get<string>('SMTP_USER'),
              pass: this.configService.get<string>('SMTP_PASS'),
            }
          : undefined,
      });
    }
    return this.transporter;
  }
}
