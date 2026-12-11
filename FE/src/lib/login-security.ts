export interface LoginSecurity {
  requiresMfa?: boolean;
  requiresPasswordChange?: boolean;
  setupToken?: string | null;
  sharedKey?: string | null;
  recoveryCodes?: string[] | null;
}

export function securityFields(form: FormData, challenge: LoginSecurity | null) {
  const code = String(form.get('twoFactorCode') ?? '').replace(/\s/g, '');
  const recovery = String(form.get('recoveryCode') ?? '').trim();
  const newPassword = String(form.get('newPassword') ?? '');
  return {
    ...(code ? { twoFactorCode: code } : {}),
    ...(recovery ? { recoveryCode: recovery } : {}),
    ...(newPassword ? { newPassword } : {}),
    ...(challenge?.setupToken ? { setupToken: challenge.setupToken } : {}),
  };
}

// Browser authentication is cookie-only. Keep JWTs at the direct API boundary.
export function browserLoginResponse(value: Record<string, unknown>) {
  const result = { ...value };
  if (result.data && typeof result.data === 'object' && !Array.isArray(result.data)) {
    const data = { ...result.data } as Record<string, unknown>;
    delete data.token;
    result.data = data;
  }
  delete result.token;
  return result;
}
