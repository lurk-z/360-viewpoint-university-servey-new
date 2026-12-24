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
const changeProof = { ...proof, intent: 'change', currentPassword: 'old passphrase', email: 'untrusted@example.test' };
const requested = { email: user.email };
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

  it('sends change codes only to the confirmed address of the signed-in account', async () => {
    mocks.reset.mockResolvedValue({ error: null });
    const request = fields({ intent: 'request', email: 'untrusted@example.test' });
    mocks.getUser.mockResolvedValueOnce({ data: { user: null }, error: null });
    expect(await changeAdminPasswordAction({}, request)).toMatchObject({ error: true });
    expect(mocks.reset).not.toHaveBeenCalled();
    expect(await changeAdminPasswordAction({}, request)).toMatchObject(requested);
    expect(mocks.reset).toHaveBeenCalledExactlyOnceWith(user.email);
    mocks.reset.mockResolvedValueOnce({ error: { code: 'over_email_send_rate_limit' } });
    expect(await changeAdminPasswordAction(requested, request)).toMatchObject({ ...requested, error: true });
  });

  it('requires exactly six digits for both password forms', async () => {
    for (const code of ['12345', '1234567', '12345A']) {
      expect(await recoverAdminPasswordAction(requested, fields({ ...proof, code }))).toMatchObject({ error: true });
      expect(await changeAdminPasswordAction(requested, fields({ ...changeProof, code }))).toMatchObject({ error: true });
    }
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
    expect(mocks.verifyCurrent).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('requires both the current password and a valid code for the signed-in identity', async () => {
    const change = fields(changeProof);
    expect(await changeAdminPasswordAction({}, change)).toMatchObject({ error: true });
    mocks.verifyCurrent.mockResolvedValueOnce(null);
    expect(await changeAdminPasswordAction(requested, change)).toMatchObject({ error: true });
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
    mocks.verifyCurrent.mockResolvedValue({ auth: {} });
    mocks.verifyOtp.mockResolvedValueOnce({ data: { session: null }, error: { code: 'otp_expired' } });
    expect(await changeAdminPasswordAction(requested, change)).toMatchObject({ error: true });
    mocks.verifyOtp.mockResolvedValueOnce({ data: { user: { ...user, id: 'different-user' }, session: {} }, error: null });
    expect(await changeAdminPasswordAction(requested, change)).toMatchObject({ error: true });
    expect(mocks.update).not.toHaveBeenCalled();
    mocks.verifyOtp.mockResolvedValueOnce({ data: { user, session: {} }, error: null });
    await expect(changeAdminPasswordAction(requested, change)).rejects.toThrow('/admin/login?notice=password-updated');
    expect(mocks.verifyCurrent).toHaveBeenLastCalledWith(user.id, user.email, 'old passphrase');
    expect(mocks.verifyOtp).toHaveBeenLastCalledWith({ email: user.email, token: proof.code, type: 'recovery' });
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith({ password: proof.newPassword });
  });
});
