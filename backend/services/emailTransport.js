// Sends one email through whichever provider the environment selects.
//
// EMAIL_PROVIDER=smtp      any SMTP server (SMTP_HOST/PORT/USER/PASS, or EMAIL_SERVICE like "gmail")
// EMAIL_PROVIDER=resend    Resend API      (EMAIL_API_KEY)
// EMAIL_PROVIDER=sendgrid  SendGrid API    (EMAIL_API_KEY)
// EMAIL_PROVIDER=postmark  Postmark API    (EMAIL_API_KEY = server token)
// EMAIL_PROVIDER=log       print to the console instead of sending (development)
//
// Without EMAIL_PROVIDER: smtp if SMTP or the older EMAIL_USER settings exist, otherwise log.
// API providers are called with fetch, so they need no extra packages.
const nodemailer = require("nodemailer");

const PROVIDERS = ["smtp", "resend", "sendgrid", "postmark", "log"];

const smtpUser = (env) => env.SMTP_USER || env.EMAIL_USER;
const smtpPass = (env) => env.SMTP_PASS || env.EMAIL_PASS;

const providerName = (env = process.env) => {
  const set = String(env.EMAIL_PROVIDER || "").trim().toLowerCase();
  if (set) return set;
  return env.SMTP_HOST || env.EMAIL_USER ? "smtp" : "log";
};

// The from address: EMAIL_FROM, else the SMTP login (older setups used EMAIL_USER).
const fromAddress = (env = process.env) => (env.EMAIL_FROM || smtpUser(env) || "").trim();

// Problems with the email settings. In production these stop the API from starting.
const checkEmailEnv = (env = process.env) => {
  const errors = [];
  const provider = providerName(env);
  if (!PROVIDERS.includes(provider)) {
    errors.push(`EMAIL_PROVIDER must be one of ${PROVIDERS.join(", ")}`);
    return errors;
  }
  if (provider === "log") return errors;
  if (!fromAddress(env)) errors.push("EMAIL_FROM is not set");
  if (provider === "smtp") {
    if (!env.SMTP_HOST && !env.EMAIL_SERVICE) errors.push("SMTP_HOST (or EMAIL_SERVICE) is not set");
    if (!smtpUser(env) || !smtpPass(env)) errors.push("SMTP_USER and SMTP_PASS are not set");
  } else if (!env.EMAIL_API_KEY) {
    errors.push(`EMAIL_API_KEY is required for ${provider}`);
  }
  return errors;
};

// "Name <a@b.c>" or "a@b.c" → { name, email }
const parseAddress = (value) => {
  const m = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/.exec(value || "");
  return m ? { name: m[1].trim(), email: m[2].trim() } : { name: "", email: String(value || "").trim() };
};
const formatAddress = ({ name, email }) => (name ? `"${name.replace(/["\r\n<>]/g, "")}" <${email}>` : email);

const postJson = async (url, headers, body, fetchImpl) => {
  const res = await fetchImpl(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", ...headers },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`${new URL(url).host} answered ${res.status}: ${detail.slice(0, 300)}`);
  }
};

let smtpTransport;
const getSmtp = (env) => {
  if (!smtpTransport) {
    const auth = { user: smtpUser(env), pass: smtpPass(env) };
    smtpTransport = env.SMTP_HOST
      ? nodemailer.createTransport({
          host: env.SMTP_HOST,
          port: Number(env.SMTP_PORT) || 587,
          secure: env.SMTP_SECURE ? env.SMTP_SECURE === "true" : Number(env.SMTP_PORT) === 465,
          auth,
        })
      : nodemailer.createTransport({ service: env.EMAIL_SERVICE, auth });
  }
  return smtpTransport;
};

/**
 * Send one message. Throws on failure.
 * @param {{ from: {name,email}, replyTo?: string, to: string, subject: string, html: string, text: string }} msg
 */
const deliver = async (msg, { env = process.env, fetchImpl = globalThis.fetch } = {}) => {
  const provider = providerName(env);
  const from = formatAddress(msg.from);
  switch (provider) {
    case "smtp":
      await getSmtp(env).sendMail({ from, to: msg.to, replyTo: msg.replyTo || undefined, subject: msg.subject, html: msg.html, text: msg.text });
      return;
    case "resend":
      await postJson(
        "https://api.resend.com/emails",
        { Authorization: `Bearer ${env.EMAIL_API_KEY}` },
        { from, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text, ...(msg.replyTo && { reply_to: msg.replyTo }) },
        fetchImpl
      );
      return;
    case "sendgrid":
      await postJson(
        "https://api.sendgrid.com/v3/mail/send",
        { Authorization: `Bearer ${env.EMAIL_API_KEY}` },
        {
          personalizations: [{ to: [{ email: msg.to }] }],
          from: { email: msg.from.email, ...(msg.from.name && { name: msg.from.name }) },
          ...(msg.replyTo && { reply_to: { email: msg.replyTo } }),
          subject: msg.subject,
          // SendGrid wants text/plain before text/html.
          content: [
            { type: "text/plain", value: msg.text },
            { type: "text/html", value: msg.html },
          ],
        },
        fetchImpl
      );
      return;
    case "postmark":
      await postJson(
        "https://api.postmarkapp.com/email",
        { "X-Postmark-Server-Token": env.EMAIL_API_KEY },
        {
          From: from,
          To: msg.to,
          Subject: msg.subject,
          HtmlBody: msg.html,
          TextBody: msg.text,
          ...(msg.replyTo && { ReplyTo: msg.replyTo }),
          MessageStream: env.POSTMARK_STREAM || "outbound",
        },
        fetchImpl
      );
      return;
    case "log":
      console.log(`[email] (not sent, EMAIL_PROVIDER=log) to=${msg.to} subject=${JSON.stringify(msg.subject)}\n${msg.text}`);
      return;
    default:
      throw new Error(`Unknown EMAIL_PROVIDER "${provider}"`);
  }
};

module.exports = { PROVIDERS, providerName, fromAddress, checkEmailEnv, parseAddress, formatAddress, deliver };
