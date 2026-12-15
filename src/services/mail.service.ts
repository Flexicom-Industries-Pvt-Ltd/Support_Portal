import nodemailer from "nodemailer";
import { z } from "zod";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/api-response";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import {
  PORTAL_LOGO_CID,
  EmailAttachmentSpec,
  buildSmtpDiagnosticEmail,
  getPortalLogoAttachment,
} from "@/lib/mail-templates";

export const SMTP_KEYS = {
  ENABLED: "SMTP_ENABLED",
  HOST: "SMTP_HOST",
  PORT: "SMTP_PORT",
  SECURE: "SMTP_SECURE",
  USER: "SMTP_USER",
  PASS: "SMTP_PASS",
  FROM_NAME: "SMTP_FROM_NAME",
  FROM_EMAIL: "SMTP_FROM_EMAIL",
  SUPPORT_EMAIL: "IT_SUPPORT_EMAIL",
  SUPPORT_PHONE: "IT_SUPPORT_PHONE",
} as const;

export interface SmtpRuntimeConfig {
  enabled: boolean;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromName: string;
  fromEmail: string;
  supportEmail: string;
  supportPhone: string;
}

export interface SmtpPublicSettings {
  enabled: boolean;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  hasPassword: boolean;
  fromName: string;
  fromEmail: string;
  supportEmail: string;
  supportPhone: string;
}

export const SmtpSettingsSchema = z
  .object({
    enabled: z.boolean(),
    host: z.string().trim().max(255),
    port: z.number().int().min(1).max(65535),
    secure: z.boolean(),
    user: z.string().trim().max(255),
    pass: z.string().max(512).optional(),
    clearPassword: z.boolean().optional(),
    fromName: z.string().trim().max(120),
    fromEmail: z.string().trim().max(255),
    supportEmail: z.string().trim().max(255),
    supportPhone: z.string().trim().max(64).optional(),
  })
  .superRefine((val, ctx) => {
    if (!val.enabled) return;
    if (!val.host) {
      ctx.addIssue({ code: "custom", path: ["host"], message: "SMTP Host is required." });
    }
    if (!val.user) {
      ctx.addIssue({ code: "custom", path: ["user"], message: "SMTP Username is required." });
    }
    if (!val.fromEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.fromEmail)) {
      ctx.addIssue({ code: "custom", path: ["fromEmail"], message: "Valid From Email is required." });
    }
    if (val.supportEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.supportEmail)) {
      ctx.addIssue({ code: "custom", path: ["supportEmail"], message: "Valid IT Support Email is required." });
    }
  });

export type SmtpSettingsInput = z.infer<typeof SmtpSettingsSchema>;

function classifySmtpError(err: unknown, host: string, port: number): string {
  const raw = err instanceof Error ? err.message : String(err || "");
  const code = (err as { code?: string; responseCode?: number } | null)?.code || "";
  const respCode = (err as { responseCode?: number } | null)?.responseCode;
  if (code === "EAUTH" || respCode === 535 || /invalid login|authentication failed|535/i.test(raw)) {
    return "SMTP authentication failed. Check SMTP Username and App Password in Settings -> Email & SMTP.";
  }
  if (respCode === 550 || respCode === 553 || /sender|relay|550|553/i.test(raw)) {
    return "Mail server rejected sender address. Verify From Email matches your SMTP account.";
  }
  if (/timed?out|ECONNREFUSED|ENOTFOUND/i.test(raw) || ["ENOTFOUND", "ECONNECTION", "ECONNREFUSED", "ETIMEDOUT"].includes(code)) {
    return `Could not reach mail server (${host}:${port}). Verify SMTP Host, Port, and SSL/TLS.`;
  }
  return raw || "SMTP delivery failed.";
}

function buildAttachments(html: string, custom?: EmailAttachmentSpec[]) {
  const list: EmailAttachmentSpec[] = custom ? [...custom] : [];
  if (html.includes(PORTAL_LOGO_CID) && !list.some((a) => a.cid === PORTAL_LOGO_CID)) {
    const logo = getPortalLogoAttachment();
    if (logo) list.push(logo);
  }
  return list.length > 0 ? list : undefined;
}

export class SupportMailService {
  static async getRuntimeConfig(): Promise<SmtpRuntimeConfig> {
    const rows = await db.systemSetting.findMany({
      where: { key: { in: Object.values(SMTP_KEYS) } },
    });
    const map = new Map(rows.map((r) => [r.key, r.value]));
    const port = Number.parseInt(map.get(SMTP_KEYS.PORT) || "465", 10);

    return {
      enabled: map.get(SMTP_KEYS.ENABLED) === "true",
      host: map.get(SMTP_KEYS.HOST) || "",
      port: Number.isFinite(port) && port > 0 ? port : 465,
      secure: map.has(SMTP_KEYS.SECURE) ? map.get(SMTP_KEYS.SECURE) === "true" : port === 465,
      user: map.get(SMTP_KEYS.USER) || "",
      pass: decryptSecret(map.get(SMTP_KEYS.PASS)),
      fromName: map.get(SMTP_KEYS.FROM_NAME) || "Flexicom IT Support",
      fromEmail: map.get(SMTP_KEYS.FROM_EMAIL) || "",
      supportEmail: map.get(SMTP_KEYS.SUPPORT_EMAIL) || "",
      supportPhone: map.get(SMTP_KEYS.SUPPORT_PHONE) || "",
    };
  }

  static async getPublicSettings(): Promise<SmtpPublicSettings> {
    const cfg = await this.getRuntimeConfig();
    return {
      enabled: cfg.enabled,
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      user: cfg.user,
      hasPassword: Boolean(cfg.pass),
      fromName: cfg.fromName,
      fromEmail: cfg.fromEmail,
      supportEmail: cfg.supportEmail,
      supportPhone: cfg.supportPhone,
    };
  }

  static async saveSettings(input: SmtpSettingsInput): Promise<SmtpPublicSettings> {
    const existing = await this.getRuntimeConfig();
    let finalPass = existing.pass;
    if (input.clearPassword) finalPass = "";
    else if (input.pass && input.pass.trim().length > 0) finalPass = input.pass.trim();

    if (input.enabled && !finalPass) {
      throw new ApiError("SMTP Password / App Password is required when enabling mail.", 400);
    }

    const entries: Array<[string, string]> = [
      [SMTP_KEYS.ENABLED, input.enabled ? "true" : "false"],
      [SMTP_KEYS.HOST, input.host],
      [SMTP_KEYS.PORT, String(input.port)],
      [SMTP_KEYS.SECURE, input.secure ? "true" : "false"],
      [SMTP_KEYS.USER, input.user],
      [SMTP_KEYS.PASS, finalPass ? encryptSecret(finalPass) : ""],
      [SMTP_KEYS.FROM_NAME, input.fromName || "Flexicom IT Support"],
      [SMTP_KEYS.FROM_EMAIL, input.fromEmail],
      [SMTP_KEYS.SUPPORT_EMAIL, input.supportEmail],
      [SMTP_KEYS.SUPPORT_PHONE, input.supportPhone || ""],
    ];

    await db.$transaction(
      entries.map(([key, value]) =>
        db.systemSetting.upsert({
          where: { key },
          update: { value },
          create: { key, value },
        })
      )
    );

    return this.getPublicSettings();
  }

  static async sendMail(params: {
    to: string;
    subject: string;
    html: string;
    text: string;
    replyTo?: string;
    attachments?: EmailAttachmentSpec[];
    inReplyTo?: string;
    references?: string;
  }): Promise<string> {
    const cfg = await this.getRuntimeConfig();
    if (!cfg.enabled || !cfg.host || !cfg.user || !cfg.pass) {
      throw new ApiError("Outgoing SMTP is not configured or disabled in Settings -> Email & SMTP.", 422, "SMTP_NOT_CONFIGURED");
    }

    const fromAddr = cfg.fromEmail || cfg.user;
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: { user: cfg.user, pass: cfg.pass },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });

    try {
      const info = await transporter.sendMail({
        from: `"${cfg.fromName.replace(/[\r\n"]/g, " ").trim()}" <${fromAddr}>`,
        to: params.to,
        replyTo: params.replyTo,
        subject: params.subject,
        text: params.text,
        html: params.html,
        inReplyTo: params.inReplyTo,
        references: params.references,
        attachments: buildAttachments(params.html, params.attachments),
      });
      return info.messageId;
    } catch (err) {
      throw new ApiError(classifySmtpError(err, cfg.host, cfg.port), 502, "SMTP_DELIVERY_FAILED");
    }
  }

  static async sendTestEmail(to: string): Promise<{ recipient: string; messageId: string }> {
    const cfg = await this.getRuntimeConfig();
    const sender = cfg.fromEmail || cfg.user;
    const rendered = buildSmtpDiagnosticEmail({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      senderEmail: sender,
    });
    const messageId = await this.sendMail({
      to: to.trim(),
      subject: "[Flexicom IT Support] Outgoing Mail Relay Test",
      text: rendered.text,
      html: rendered.html,
      attachments: rendered.inlineAttachments,
    });
    return { recipient: to.trim(), messageId };
  }
}
