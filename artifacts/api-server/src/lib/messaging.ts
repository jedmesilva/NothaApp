import crypto from "node:crypto";
import { logger } from "./logger.js";

export interface PasswordResetEmailPayload {
  to: string;
  name: string;
  resetUrl: string;
  appDeepLink: string;
  expiresInMinutes: number;
}

export interface PasswordResetSmsPayload {
  to: string;
  code: string;
  expiresInMinutes: number;
}

export interface DeliveryResult {
  delivered: boolean;
  provider: string;
}

/**
 * Contrato para plugar provedores de e-mail (Resend, SendGrid, AWS SES, etc.).
 * Para integrar, implemente uma classe/objeto com `sendPasswordResetEmail` e
 * selecione via `EMAIL_PROVIDER` + `EMAIL_API_KEY` + `EMAIL_FROM`.
 */
export interface EmailProviderAdapter {
  name: string;
  sendPasswordResetEmail(payload: PasswordResetEmailPayload): Promise<DeliveryResult>;
}

/**
 * Contrato para plugar provedores de SMS (Twilio, Zenvia, AWS SNS, etc.).
 * Para integrar, implemente uma classe/objeto com `sendPasswordResetSms` e
 * selecione via `SMS_PROVIDER` + `SMS_API_KEY` + `SMS_FROM`.
 */
export interface SmsProviderAdapter {
  name: string;
  sendPasswordResetSms(payload: PasswordResetSmsPayload): Promise<DeliveryResult>;
}

export function normalizePhoneBR(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) {
    return digits.slice(2);
  }
  return digits;
}

export function isValidPhoneBR(raw: string): boolean {
  const digits = normalizePhoneBR(raw);
  if (digits.length !== 10 && digits.length !== 11) return false;
  if (/^(\d)\1+$/.test(digits)) return false;
  const ddd = Number(digits.slice(0, 2));
  if (!Number.isInteger(ddd) || ddd < 11 || ddd > 99) return false;
  // Celulares brasileiros (11 dígitos) começam com 9 após o DDD
  if (digits.length === 11 && digits[2] !== "9") return false;
  // Telefones fixos (10 dígitos) não começam com 0 ou 1
  if (digits.length === 10 && (digits[2] === "0" || digits[2] === "1")) return false;
  return true;
}

export function formatPhoneBR(raw: string): string {
  const digits = normalizePhoneBR(raw).slice(0, 11);
  if (digits.length === 0) return "";
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

export function maskPhone(digits: string): string {
  const clean = normalizePhoneBR(digits);
  if (clean.length < 6) return "***";
  const ddd = clean.slice(0, 2);
  const tail = clean.slice(-4);
  return `(${ddd}) *****-${tail}`;
}

export function hashSecret(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function safeEqualHash(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function generateResetToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function generateSmsOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function buildPasswordResetLinks(token: string, requestBaseUrl: string) {
  const configuredBase = process.env.APP_PUBLIC_URL?.trim();
  const baseUrl = (configuredBase || requestBaseUrl).replace(/\/+$/, "");
  const encoded = encodeURIComponent(token);
  return {
    resetUrl: `${baseUrl}/reset-password?token=${encoded}`,
    appDeepLink: `mobile://reset-password?token=${encoded}`,
  };
}

const isProduction = () => process.env.NODE_ENV === "production";

const consoleEmailAdapter: EmailProviderAdapter = {
  name: "noop-console",
  async sendPasswordResetEmail(payload) {
    logger.info(
      {
        channel: "email",
        provider: "noop-console",
        to: maskEmail(payload.to),
        expiresInMinutes: payload.expiresInMinutes,
        ...(!isProduction()
          ? { devResetUrl: payload.resetUrl, devAppDeepLink: payload.appDeepLink }
          : {}),
      },
      "Password reset email prepared (provider not configured yet)",
    );
    return { delivered: false, provider: "noop-console" };
  },
};

const consoleSmsAdapter: SmsProviderAdapter = {
  name: "noop-console",
  async sendPasswordResetSms(payload) {
    logger.info(
      {
        channel: "sms",
        provider: "noop-console",
        to: maskPhone(payload.to),
        expiresInMinutes: payload.expiresInMinutes,
        ...(!isProduction() ? { devOtpCode: payload.code } : {}),
      },
      "Password reset SMS prepared (provider not configured yet)",
    );
    return { delivered: false, provider: "noop-console" };
  },
};

function resolveEmailProvider(): EmailProviderAdapter {
  const provider = process.env.EMAIL_PROVIDER?.trim().toLowerCase();
  const apiKey = process.env.EMAIL_API_KEY?.trim();
  if (provider && apiKey) {
    // Ponto de extensão: conecte aqui o SDK/HTTP do provedor escolhido (Resend, SendGrid, SES).
    logger.warn(
      { provider },
      "EMAIL_PROVIDER configurado, mas adaptador HTTP ainda não foi conectado — usando modo log",
    );
  }
  return consoleEmailAdapter;
}

function resolveSmsProvider(): SmsProviderAdapter {
  const provider = process.env.SMS_PROVIDER?.trim().toLowerCase();
  const apiKey = process.env.SMS_API_KEY?.trim();
  if (provider && apiKey) {
    // Ponto de extensão: conecte aqui o SDK/HTTP do provedor escolhido (Twilio, Zenvia, SNS).
    logger.warn(
      { provider },
      "SMS_PROVIDER configurado, mas adaptador HTTP ainda não foi conectado — usando modo log",
    );
  }
  return consoleSmsAdapter;
}

export async function sendPasswordResetEmail(
  payload: PasswordResetEmailPayload,
): Promise<DeliveryResult> {
  return resolveEmailProvider().sendPasswordResetEmail(payload);
}

export async function sendPasswordResetSms(
  payload: PasswordResetSmsPayload,
): Promise<DeliveryResult> {
  return resolveSmsProvider().sendPasswordResetSms(payload);
}
