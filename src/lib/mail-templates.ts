import fs from "fs";
import path from "path";

export const PORTAL_LOGO_CID = "flexicom-support-logo@portal";

export interface EmailAttachmentSpec {
  filename: string;
  content: Buffer;
  contentType?: string;
  cid?: string;
  contentDisposition?: "inline" | "attachment";
}

let cachedLogo: Buffer | null | undefined;

export function getPortalLogoAttachment(): EmailAttachmentSpec | null {
  if (cachedLogo === undefined) {
    try {
      const p = path.join(process.cwd(), "public", "icon-192x192.png");
      cachedLogo = fs.existsSync(p) ? fs.readFileSync(p) : null;
    } catch {
      cachedLogo = null;
    }
  }
  if (!cachedLogo) return null;
  return {
    filename: "flexicom-logo.png",
    content: cachedLogo,
    contentType: "image/png",
    cid: PORTAL_LOGO_CID,
    contentDisposition: "inline",
  };
}

export function escapeHtml(val: string): string {
  return val
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatIstTimestamp(date: Date = new Date()): string {
  try {
    return (
      new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        weekday: "short",
        month: "short",
        day: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }).format(date) + " IST"
    );
  } catch {
    return date.toISOString();
  }
}

interface MetaRow {
  label: string;
  value: string;
  mono?: boolean;
}

interface BrandedTemplateSpec {
  badge: string;
  greeting: string;
  leadHtml: string;
  messageBox?: { title: string; body: string };
  metaTitle?: string;
  metaRows?: MetaRow[];
  cta?: { label: string; url: string; hint?: string };
  closingHtml?: string;
  footerNote: string;
  textLines: string[];
}

export interface RenderedSupportEmail {
  html: string;
  text: string;
  inlineAttachments: EmailAttachmentSpec[];
}

function renderBrandedTemplate(spec: BrandedTemplateSpec): RenderedSupportEmail {
  const logo = getPortalLogoAttachment();
  const logoHtml = logo
    ? `<img src="cid:${PORTAL_LOGO_CID}" alt="Flexicom" width="34" height="34" style="display:block;width:34px;height:34px;border-radius:8px;border:1px solid #e2e8f0;" />`
    : "";

  const metaHtml =
    spec.metaRows && spec.metaRows.length > 0
      ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:20px;border:1px solid #e2e8f0;border-radius:10px;background:#f8fafc;border-collapse:separate;">
          ${
            spec.metaTitle
              ? `<tr><td colspan="2" style="padding:10px 14px 6px;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#64748b;border-bottom:1px solid #e2e8f0;">${escapeHtml(
                  spec.metaTitle
                )}</td></tr>`
              : ""
          }
          ${spec.metaRows
            .map(
              (r) => `<tr>
                <td style="padding:8px 14px;font-size:12px;color:#64748b;width:34%;border-bottom:1px solid #f1f5f9;">${escapeHtml(
                  r.label
                )}</td>
                <td style="padding:8px 14px;font-size:12px;color:#0f172a;font-weight:600;border-bottom:1px solid #f1f5f9;${
                  r.mono ? "font-family:ui-monospace,SFMono-Regular,Consolas,monospace;" : ""
                }">${escapeHtml(r.value)}</td>
              </tr>`
            )
            .join("")}
        </table>`
      : "";

  const messageHtml = spec.messageBox
    ? `<div style="margin-top:18px;border:1px solid #e2e8f0;border-left:3px solid #0284c7;border-radius:8px;background:#f8fafc;padding:14px 16px;">
        <div style="font-size:11px;font-weight:700;letter-spacing:0.05em;text-transform:uppercase;color:#475569;margin-bottom:6px;">${escapeHtml(
          spec.messageBox.title
        )}</div>
        <div style="font-size:13.5px;line-height:1.6;color:#0f172a;white-space:pre-wrap;">${escapeHtml(
          spec.messageBox.body
        )}</div>
      </div>`
    : "";

  const ctaHtml = spec.cta
    ? `<div style="margin-top:22px;">
        <a href="${escapeHtml(spec.cta.url)}" target="_blank" rel="noopener" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;font-size:13px;font-weight:600;padding:11px 20px;border-radius:8px;">${escapeHtml(
          spec.cta.label
        )}</a>
        ${
          spec.cta.hint
            ? `<div style="margin-top:6px;font-size:11.5px;color:#64748b;">${escapeHtml(
                spec.cta.hint
              )}</div>`
            : ""
        }
      </div>`
    : "";

  const html = `<!doctype html>
<html>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:28px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;">
          <tr>
            <td style="padding:18px 24px;border-bottom:1px solid #e2e8f0;background:#ffffff;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="vertical-align:middle;">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        ${logoHtml ? `<td style="padding-right:10px;vertical-align:middle;">${logoHtml}</td>` : ""}
                        <td style="vertical-align:middle;">
                          <div style="font-size:15px;font-weight:700;color:#0f172a;line-height:1.2;">Flexicom IT Support</div>
                          <div style="font-size:11px;color:#64748b;">Central Multi-ERP Helpdesk</div>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" style="vertical-align:middle;">
                    <span style="display:inline-block;background:#f0f9ff;color:#0369a1;border:1px solid #bae6fd;border-radius:999px;font-size:11px;font-weight:700;padding:4px 10px;letter-spacing:0.04em;text-transform:uppercase;">${escapeHtml(
                      spec.badge
                    )}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;">
              <div style="font-size:18px;font-weight:700;color:#0f172a;margin-bottom:10px;">${escapeHtml(
                spec.greeting
              )}</div>
              <div style="font-size:14px;line-height:1.6;color:#334155;">${spec.leadHtml}</div>
              ${messageHtml}
              ${metaHtml}
              ${ctaHtml}
              ${
                spec.closingHtml
                  ? `<div style="margin-top:20px;font-size:13px;line-height:1.6;color:#475569;">${spec.closingHtml}</div>`
                  : ""
              }
            </td>
          </tr>
          <tr>
            <td style="padding:14px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;">
              ${escapeHtml(spec.footerNote)}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    html,
    text: spec.textLines.join("\n"),
    inlineAttachments: logo ? [logo] : [],
  };
}

export function buildNewTicketItAlertEmail(params: {
  ticketRef: string;
  sourceAppName: string;
  subject: string;
  description: string;
  priority: string;
  category: string;
  reporterName: string;
  reporterEmail: string;
  reporterRole?: string | null;
  pageUrl?: string | null;
  ipAddress?: string | null;
  portalUrl: string;
  attachmentFilename?: string | null;
}): RenderedSupportEmail {
  const ts = formatIstTimestamp();
  return renderBrandedTemplate({
    badge: `NEW • ${params.priority}`,
    greeting: "Hi IT Support Team,",
    leadHtml: `<strong>${escapeHtml(params.reporterName)}</strong> raised ticket <strong style="font-family:monospace;">${escapeHtml(
      params.ticketRef
    )}</strong> from <strong>${escapeHtml(params.sourceAppName)}</strong>: <strong>&ldquo;${escapeHtml(
      params.subject
    )}&rdquo;</strong>.`,
    messageBox: {
      title: "Issue Description",
      body: params.description,
    },
    metaTitle: "Ticket Details & Telemetry",
    metaRows: [
      { label: "Ticket ID", value: params.ticketRef, mono: true },
      { label: "Source System", value: params.sourceAppName },
      { label: "Category / Priority", value: `${params.category} • ${params.priority}` },
      { label: "Reporter", value: `${params.reporterName} (${params.reporterEmail})` },
      ...(params.reporterRole ? [{ label: "Role", value: params.reporterRole }] : []),
      ...(params.pageUrl ? [{ label: "Screen / Route", value: params.pageUrl, mono: true }] : []),
      ...(params.ipAddress ? [{ label: "Client IP", value: params.ipAddress, mono: true }] : []),
      {
        label: "Attachment",
        value: params.attachmentFilename ? `${params.attachmentFilename} (attached)` : "None",
      },
      { label: "Created At", value: ts },
    ],
    cta: {
      label: `Open ${params.ticketRef} in Support Portal`,
      url: params.portalUrl,
      hint: "View full details, respond cleanly via email, or assign an IT agent.",
    },
    closingHtml: `You can also reply directly to this email to reach <strong>${escapeHtml(
      params.reporterEmail
    )}</strong>.`,
    footerNote: `Flexicom Central IT Helpdesk • Ticket ${params.ticketRef}`,
    textLines: [
      `New IT Support Ticket: ${params.ticketRef}`,
      `Source: ${params.sourceAppName}`,
      `Priority: ${params.priority} | Category: ${params.category}`,
      `Reporter: ${params.reporterName} <${params.reporterEmail}>`,
      params.pageUrl ? `Page: ${params.pageUrl}` : "",
      `Subject: ${params.subject}`,
      "",
      params.description,
      "",
      `Open in Portal: ${params.portalUrl}`,
    ].filter(Boolean),
  });
}

export function buildReporterReceiptEmail(params: {
  ticketRef: string;
  sourceAppName: string;
  subject: string;
  reporterName: string;
  trackingUrl: string;
}): RenderedSupportEmail {
  const ts = formatIstTimestamp();
  return renderBrandedTemplate({
    badge: "TICKET RECEIVED",
    greeting: `Hi ${params.reporterName},`,
    leadHtml: `Your support request from <strong>${escapeHtml(
      params.sourceAppName
    )}</strong> has been logged with the IT Support team under reference <strong style="font-family:monospace;">${escapeHtml(
      params.ticketRef
    )}</strong>.`,
    metaTitle: "Ticket Summary",
    metaRows: [
      { label: "Ticket ID", value: params.ticketRef, mono: true },
      { label: "Subject", value: params.subject },
      { label: "Status", value: "OPEN" },
      { label: "Logged At", value: ts },
    ],
    cta: {
      label: "Track Ticket Status & Replies",
      url: params.trackingUrl,
      hint: "Bookmark this private link to view live IT replies or post screenshots.",
    },
    closingHtml: "Our IT team will review your ticket and send updates directly to your email.",
    footerNote: `Flexicom Central IT Helpdesk • Reference ${params.ticketRef}`,
    textLines: [
      `Hi ${params.reporterName},`,
      "",
      `Your support ticket ${params.ticketRef} ("${params.subject}") has been logged.`,
      `Track live status & replies: ${params.trackingUrl}`,
    ],
  });
}

export function buildAgentReplyEmail(params: {
  ticketRef: string;
  subject: string;
  reporterName: string;
  agentName: string;
  status: string;
  replyBody: string;
  trackingUrl: string;
}): RenderedSupportEmail {
  const ts = formatIstTimestamp();
  return renderBrandedTemplate({
    badge: `STATUS • ${params.status}`,
    greeting: `Hi ${params.reporterName},`,
    leadHtml: `<strong>${escapeHtml(
      params.agentName
    )}</strong> (IT Support) posted a new update on your ticket <strong style="font-family:monospace;">${escapeHtml(
      params.ticketRef
    )}</strong> &mdash; <strong>&ldquo;${escapeHtml(params.subject)}&rdquo;</strong>.`,
    messageBox: {
      title: `Reply from ${params.agentName}`,
      body: params.replyBody,
    },
    metaTitle: "Current Ticket Status",
    metaRows: [
      { label: "Ticket ID", value: params.ticketRef, mono: true },
      { label: "Status", value: params.status },
      { label: "Updated By", value: params.agentName },
      { label: "Updated At", value: ts },
    ],
    cta: {
      label: "View Conversation & Reply Online",
      url: params.trackingUrl,
      hint: "Reply directly to this email or open your tracking link above.",
    },
    footerNote: `Flexicom Central IT Helpdesk • Ticket ${params.ticketRef}`,
    textLines: [
      `Hi ${params.reporterName},`,
      "",
      `${params.agentName} replied to ticket ${params.ticketRef} ("${params.subject}"):`,
      "",
      params.replyBody,
      "",
      `Current Status: ${params.status}`,
      `View & Reply Online: ${params.trackingUrl}`,
    ],
  });
}

export function buildRequesterFollowupEmail(params: {
  ticketRef: string;
  sourceAppName: string;
  subject: string;
  reporterName: string;
  reporterEmail: string;
  replyBody: string;
  portalUrl: string;
}): RenderedSupportEmail {
  return renderBrandedTemplate({
    badge: "USER REPLIED",
    greeting: "Hi IT Support Team,",
    leadHtml: `<strong>${escapeHtml(params.reporterName)}</strong> posted a follow-up on ticket <strong style="font-family:monospace;">${escapeHtml(
      params.ticketRef
    )}</strong> (${escapeHtml(params.sourceAppName)}).`,
    messageBox: {
      title: "Requester Follow-Up",
      body: params.replyBody,
    },
    cta: {
      label: `Reply to ${params.ticketRef} in Portal`,
      url: params.portalUrl,
    },
    closingHtml: `Replying directly reaches <strong>${escapeHtml(params.reporterEmail)}</strong>.`,
    footerNote: `Flexicom Central IT Helpdesk • Ticket ${params.ticketRef}`,
    textLines: [
      `${params.reporterName} <${params.reporterEmail}> replied on ${params.ticketRef}:`,
      "",
      params.replyBody,
      "",
      `Open in Portal: ${params.portalUrl}`,
    ],
  });
}

export function buildSmtpDiagnosticEmail(params: {
  host: string;
  port: number;
  secure: boolean;
  senderEmail: string;
}): RenderedSupportEmail {
  return renderBrandedTemplate({
    badge: "SMTP VERIFIED",
    greeting: "Hi Administrator,",
    leadHtml: `Outgoing SMTP credentials for <strong>Flexicom Central IT Support Portal</strong> passed verification cleanly.`,
    metaTitle: "Relay Configuration",
    metaRows: [
      { label: "Server", value: `${params.host}:${params.port}`, mono: true },
      { label: "Encryption", value: params.secure ? "SSL / TLS" : "STARTTLS" },
      { label: "Sender", value: params.senderEmail },
      { label: "Verified At", value: formatIstTimestamp() },
    ],
    footerNote: "Automated diagnostic email from IT Support Portal → Settings → Mail & SMTP.",
    textLines: [
      "Flexicom Central IT Support Portal — SMTP Test Passed",
      `Server: ${params.host}:${params.port}`,
      `Sender: ${params.senderEmail}`,
    ],
  });
}
