/** Backend: `PhoneSetPasswordView` / `PhoneChangePasswordView` — trim qilingan, kamida 8 belgi. */
export const PASSWORD_MIN_LENGTH = 8;

export type PasswordFormErrors = { current?: string; next?: string; confirm?: string };

export function validatePasswordForm(input: {
  requireCurrent: boolean;
  current: string;
  next: string;
  confirm: string;
}): PasswordFormErrors {
  const errors: PasswordFormErrors = {};
  if (input.requireCurrent && !input.current) errors.current = "Joriy parolni kiriting.";
  if (input.next.trim().length < PASSWORD_MIN_LENGTH) {
    errors.next = `Parol kamida ${PASSWORD_MIN_LENGTH} belgidan iborat bo'lishi kerak.`;
  }
  if (!input.confirm) errors.confirm = "Yangi parolni qayta kiriting.";
  else if (input.next.trim() !== input.confirm.trim()) errors.confirm = "Parollar mos kelmadi.";
  return errors;
}
