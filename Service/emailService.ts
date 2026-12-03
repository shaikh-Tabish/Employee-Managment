import { Resend } from "resend";
import type { Employee } from "@/lib/employee";

export interface EmailStatus {
  sent: boolean;
  id?: string | null;
  error?: string;
}

export type WelcomeEmailEmployee = Pick<
  Employee,
  "employeeId" | "name" | "age" | "email" | "phone"
>;

const DEFAULT_FROM_EMAIL = "Employee Management <onboarding@resend.dev>";

export class EmailConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmailConfigurationError";
  }
}

export class EmailDeliveryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmailDeliveryError";
  }
}

function getResendClient(): Resend {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    throw new EmailConfigurationError(
      "RESEND_API_KEY is not configured in environment variables."
    );
  }
  return new Resend(apiKey);
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Sends a welcome email to a newly registered or selected employee via Resend.
 */
export async function sendWelcomeEmail(
  employee: WelcomeEmailEmployee
): Promise<{ id?: string } | null> {
  const resend = getResendClient();
  const from = process.env.RESEND_FROM_EMAIL?.trim() || DEFAULT_FROM_EMAIL;

  const safeName = escapeHtml(employee.name);
  const safeEmployeeId = escapeHtml(employee.employeeId);
  const safeAge = escapeHtml(employee.age);
  const safeEmail = escapeHtml(employee.email);
  const safePhone = escapeHtml(employee.phone);

  const detailLines = [
    `Employee ID: ${employee.employeeId}`,
    `Name: ${employee.name}`,
  ];
  if (employee.age != null) {
    detailLines.push(`Age: ${employee.age}`);
  }
  detailLines.push(`Email: ${employee.email}`);
  if (employee.phone) {
    detailLines.push(`Phone No: ${employee.phone}`);
  }

  const ageRow = employee.age != null
    ? `<tr>
            <td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: 600;">Age</td>
            <td style="padding: 8px 12px; border: 1px solid #e2e8f0;">${safeAge}</td>
          </tr>`
    : "";
  const phoneRow = safePhone
    ? `<tr>
            <td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: 600;">Phone No</td>
            <td style="padding: 8px 12px; border: 1px solid #e2e8f0;">${safePhone}</td>
          </tr>`
    : "";

  const { data, error } = await resend.emails.send({
    from,
    to: [employee.email],
    subject: `Welcome to the Team, ${employee.name}!`,
    text: [
      `Welcome, ${employee.name}!`,
      "",
      "Your employee registration was successful.",
      ...detailLines,
      "",
      "We are happy to have you on board!",
      "Regards,",
      "HR Team",
    ].join("\n"),
    html: `
      <div style="font-family: Arial, Helvetica, sans-serif; color: #0f172a; line-height: 1.6; max-width: 560px;">
        <h2 style="margin-bottom: 8px; color: #1e293b;">Welcome, ${safeName}!</h2>
        <p style="margin-top: 0;">Your employee registration was successful. Here are your recorded details:</p>
        <table style="border-collapse: collapse; width: 100%; margin: 16px 0; font-size: 14px;">
          <tr>
            <td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: 600;">Employee ID</td>
            <td style="padding: 8px 12px; border: 1px solid #e2e8f0;">${safeEmployeeId}</td>
          </tr>
          <tr>
            <td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: 600;">Name</td>
            <td style="padding: 8px 12px; border: 1px solid #e2e8f0;">${safeName}</td>
          </tr>
          ${ageRow}
          <tr>
            <td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: 600;">Email</td>
            <td style="padding: 8px 12px; border: 1px solid #e2e8f0;">${safeEmail}</td>
          </tr>
          ${phoneRow}
        </table>
        <p>We are happy to have you on board!</p>
        <p style="margin-bottom: 0;">Regards,<br /><strong>HR Team</strong></p>
      </div>
    `,
  });

  if (error) {
    throw new EmailDeliveryError(
      error.message || "Failed to send welcome email."
    );
  }

  return data;
}

/**
 * Best-effort wrapper that never throws so employee registration succeeds even if email delivery fails.
 */
export async function trySendWelcomeEmail(
  employee: WelcomeEmailEmployee
): Promise<EmailStatus> {
  try {
    const data = await sendWelcomeEmail(employee);
    return { sent: true, id: data?.id ?? null };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to send welcome email.";
    console.error("Email error:", message);
    return { sent: false, error: message };
  }
}

export type PasswordResetEmailEmployee = Pick<
  Employee,
  "employeeId" | "name" | "email"
>;

/**
 * Sends a password-reset link to the employee via Resend.
 */
export async function sendPasswordResetEmail(
  employee: PasswordResetEmailEmployee,
  resetUrl: string
): Promise<{ id?: string } | null> {
  const resend = getResendClient();
  const from = process.env.RESEND_FROM_EMAIL?.trim() || DEFAULT_FROM_EMAIL;

  const safeName = escapeHtml(employee.name);
  const safeEmployeeId = escapeHtml(employee.employeeId);
  const safeUrl = escapeHtml(resetUrl);

  const { data, error } = await resend.emails.send({
    from,
    to: [employee.email],
    subject: "Reset your employee account password",
    text: [
      `Hi ${employee.name},`,
      "",
      "We received a request to reset the password for your employee account.",
      `Employee ID: ${employee.employeeId}`,
      "",
      "Reset your password using this link (valid for 1 hour):",
      resetUrl,
      "",
      "If you did not request a password reset, you can safely ignore this email.",
      "Regards,",
      "HR Team",
    ].join("\n"),
    html: `
      <div style="font-family: Arial, Helvetica, sans-serif; color: #0f172a; line-height: 1.6; max-width: 560px;">
        <h2 style="margin-bottom: 8px; color: #1e293b;">Reset your password</h2>
        <p style="margin-top: 0;">Hi ${safeName}, we received a request to reset the password for your employee account${safeEmployeeId ? ` (${safeEmployeeId})` : ""}.</p>
        <p style="margin: 24px 0;">
          <a href="${safeUrl}" style="display: inline-block; background: #4f46e5; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 10px; font-weight: 600;">Reset Password</a>
        </p>
        <p>This link is valid for 1 hour and can only be used once.</p>
        <p>If the button does not work, copy and paste this URL into your browser:</p>
        <p style="word-break: break-all; color: #4f46e5;">${safeUrl}</p>
        <p>If you did not request a password reset, you can safely ignore this email.</p>
        <p style="margin-bottom: 0;">Regards,<br /><strong>HR Team</strong></p>
      </div>
    `,
  });

  if (error) {
    throw new EmailDeliveryError(
      error.message || "Failed to send password reset email."
    );
  }

  return data;
}

/**
 * Best-effort wrapper that never throws so the reset request response does not leak delivery details.
 */
export async function trySendPasswordResetEmail(
  employee: PasswordResetEmailEmployee,
  resetUrl: string
): Promise<EmailStatus> {
  try {
    const data = await sendPasswordResetEmail(employee, resetUrl);
    return { sent: true, id: data?.id ?? null };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Failed to send password reset email.";
    console.error("Password reset email error:", message);
    return { sent: false, error: message };
  }
}

export type EmailOtpEmailEmployee = Pick<
  Employee,
  "employeeId" | "name" | "email"
>;

/**
 * Sends a 6-digit account verification code to the employee via Resend.
 */
export async function sendOtpEmail(
  employee: EmailOtpEmailEmployee,
  code: string
): Promise<{ id?: string } | null> {
  const resend = getResendClient();
  const from = process.env.RESEND_FROM_EMAIL?.trim() || DEFAULT_FROM_EMAIL;

  const safeName = escapeHtml(employee.name);
  const safeCode = escapeHtml(code);

  const { data, error } = await resend.emails.send({
    from,
    to: [employee.email],
    subject: `${code} is your employee account verification code`,
    text: [
      `Hi ${employee.name},`,
      "",
      "Your employee account is registered but not active yet.",
      `Your verification code is: ${code}`,
      "",
      "This code expires in 10 minutes and can only be used once.",
      "If you did not create this account, you can ignore this email.",
      "Regards,",
      "HR Team",
    ].join("\n"),
    html: `
      <div style="font-family: Arial, Helvetica, sans-serif; color: #0f172a; line-height: 1.6; max-width: 560px;">
        <h2 style="margin-bottom: 8px; color: #1e293b;">Verify your email</h2>
        <p style="margin-top: 0;">Hi ${safeName}, your employee account is registered but not active yet.</p>
        <p style="margin: 20px 0 8px;">Your verification code is:</p>
        <p style="margin: 0 0 20px; font-size: 34px; font-weight: 700; letter-spacing: 8px; color: #4f46e5;">${safeCode}</p>
        <p>Enter this code on the verification page to activate your account. It expires in 10 minutes and can only be used once.</p>
        <p>If you did not create this account, you can ignore this email.</p>
        <p style="margin-bottom: 0;">Regards,<br /><strong>HR Team</strong></p>
      </div>
    `,
  });

  if (error) {
    throw new EmailDeliveryError(
      error.message || "Failed to send verification email."
    );
  }

  return data;
}

/**
 * Best-effort wrapper for OTP delivery; the code stays valid if sending fails.
 */
export async function trySendOtpEmail(
  employee: EmailOtpEmailEmployee,
  code: string
): Promise<EmailStatus> {
  try {
    const data = await sendOtpEmail(employee, code);
    return { sent: true, id: data?.id ?? null };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to send verification email.";
    console.error("Verification email error:", message);
    return { sent: false, error: message };
  }
}

export default sendWelcomeEmail;
