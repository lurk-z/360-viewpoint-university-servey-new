import { beforeEach, describe, expect, it, vi } from 'vitest';
import { changeAdminPasswordAction, recoverAdminPasswordAction } from '../app/admin/actions/password';

const mocks = vi.hoisted(() => ({
  allowed: vi.fn(), reset: vi.fn(), verifyOtp: vi.fn(), update: vi.fn(), close: vi.fn(), verifyCurrent: vi.fn(),
  getUser: vi.fn(), getClaims: vi.fn(), signOut: vi.fn()
}));
vi.mock('next/navigation', () => ({ redirect: (path: string): never => { throw new Error(path); } }));
vi.mock('./server/admin-access', () => ({ isAdminAuthOriginAllowed: mocks.allowed }));
vi.mock('./server/account-password', () => ({
  createIsolatedAuthClient: () => ({ auth: { resetPasswordForEmail: mocks.reset, verifyOtp: mocks.verifyOtp, updateUser: mocks.update } }),
  verifyCurrentPassword: mocks.verifyCurrent, closeAuthSession: mocks.close,
  isValidNewPassword: (password: string, confirmation: unknown) => password.length >= 8 && password === confirmation
}));
vi.mock('../lib/supabase/server', () => ({ createServerSupabaseClient: async () => ({ auth: {
  getUser: mocks.getUser, getClaims: mocks.getClaims, signOut: mocks.signOut
} }) }));

const user = { id: 'verified-user', email: 'example@example.test', email_confirmed_at: '2026-12-24' };
const proof = { intent: 'reset', email: user.email, code: '123456', newPassword: 'new passphrase', confirmPassword: 'new passphrase' };
const fields = (values: Record<string, string>) => {
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) form.set(key, value);
  return form;
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.allowed.mockResolvedValue(true);
  mocks.close.mockResolvedValue(true);
  mocks.update.mockResolvedValue({ error: null });
  mocks.getUser.mockResolvedValue({ data: { user }, error: null });
  mocks.getClaims.mockResolvedValue({ data: { claims: { sub: user.id } } });
  mocks.signOut.mockResolvedValue({ error: null });
});

describe('Admin password flows', () => {
  it('uses the same recovery-request response regardless of Supabase outcome', async () => {
    const request = fields({ email: user.email, intent: 'request' });
    mocks.reset.mockResolvedValueOnce({ error: null });
    mocks.reset.mockResolvedValueOnce({ error: { code: 'user_not_found' } });
    const existing = await recoverAdminPasswordAction({}, request);
    expect(await recoverAdminPasswordAction({}, request)).toEqual(existing);
    expect(existing).toMatchObject({ email: user.email });
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
  });

  it('checks request origin and rejects expired or reused recovery codes before writing', async () => {
    mocks.allowed.mockResolvedValueOnce(false);
    expect(await recoverAdminPasswordAction({ email: user.email }, fields(proof))).toMatchObject({ error: true });
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
    mocks.verifyOtp.mockResolvedValue({ data: { session: null }, error: { code: 'otp_expired' } });
    expect(await recoverAdminPasswordAction({ email: user.email }, fields(proof))).toMatchObject({ error: true });
    expect(mocks.verifyOtp).toHaveBeenCalledWith({ email: user.email, token: proof.code, type: 'recovery' });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('updates only after verifying a recovery OTP and redirects to login after revoking sessions', async () => {
    mocks.verifyOtp.mockResolvedValue({ data: { user, session: {} }, error: null });
    await expect(recoverAdminPasswordAction({ email: user.email }, fields(proof))).rejects.toThrow('/admin/login?notice=password-updated');
    expect(mocks.update).toHaveBeenCalledWith({ password: proof.newPassword });
    expect(mocks.close).toHaveBeenCalledWith(expect.anything(), 'global');
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('requires the password of the verified session identity before allowing a change', async () => {
    const change = fields({ ...proof, currentPassword: 'old passphrase', email: 'untrusted@example.test' });
    mocks.verifyCurrent.mockResolvedValueOnce(null);
    expect(await changeAdminPasswordAction({}, change)).toMatchObject({ error: true });
    expect(mocks.update).not.toHaveBeenCalled();
    mocks.verifyCurrent.mockResolvedValue({ auth: { updateUser: mocks.update } });
    await expect(changeAdminPasswordAction({}, change)).rejects.toThrow('/admin/login?notice=password-updated');
    expect(mocks.verifyCurrent).toHaveBeenLastCalledWith(user.id, user.email, 'old passphrase');
    expect(mocks.update).toHaveBeenCalledWith({ password: proof.newPassword, current_password: 'old passphrase' });
  });
});
