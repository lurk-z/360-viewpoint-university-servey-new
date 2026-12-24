import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  allowed: vi.fn(), submit: vi.fn(), signUp: vi.fn(), signOut: vi.fn(), verify: vi.fn(),
  user: vi.fn(), resend: vi.fn(), rpc: vi.fn(), requireAdmin: vi.fn(), revalidate: vi.fn(), manage: vi.fn(), manager: vi.fn()
}));
vi.mock('./server/admin-access', () => ({
  isAdminRegistrationAvailable: mocks.allowed, isAdminAccountManagementAvailable: mocks.manage,
  isCmsAccountManager: mocks.manager, submitAdminAccessRequest: mocks.submit
}));
vi.mock('./server/account-password', () => ({}));
vi.mock('../lib/supabase/server', () => ({ createServerSupabaseClient: () => ({ auth: {
  signUp: mocks.signUp, signOut: mocks.signOut, verifyOtp: mocks.verify, getUser: mocks.user, resend: mocks.resend
} }) }));
vi.mock('../lib/supabase/admin', () => ({ createAdminSupabaseClient: () => ({ rpc: mocks.rpc }) }));
vi.mock('./server/auth', () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock('next/navigation', () => ({ redirect: (path: string): never => { throw new Error('Redirect: ' + path); } }));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidate }));

import { registerAdminAction, requestAdminAccessAction } from '../app/admin/actions/registration';
import { decideAdminAccessAction } from '../app/admin/actions/users';

const id = '00000000-0000-4000-8000-000000000023';
const idle = { status: 'idle', message: '' } as const;
const email = 'tester@gmail.com';
const password = 'example-passphrase';
const signup = { intent: 'register', email, password, confirmPassword: password, displayName: 'Applicant' };
const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.allowed.mockResolvedValue(true);
  mocks.manage.mockResolvedValue(true);
  mocks.manager.mockResolvedValue(true);
  mocks.submit.mockResolvedValue('pending');
});

describe('Admin access workflow actions', () => {
  it('keeps registration closed by default or when the deployment is not ready', async () => {
    mocks.allowed.mockResolvedValue(false);
    expect(await registerAdminAction({}, form(signup))).toMatchObject({ error: true });
    expect(mocks.signUp).not.toHaveBeenCalled();
    expect(mocks.submit).not.toHaveBeenCalled();
  });

  it('requests an email code without granting access or storing credentials in the response', async () => {
    mocks.signUp.mockResolvedValue({ data: { session: null }, error: null });
    const result = await registerAdminAction({}, form(signup));
    expect(result.email).toBe(email);
    expect(JSON.stringify(result)).not.toContain(password);
    expect(mocks.signUp).toHaveBeenCalledWith({
      email, password, options: { data: { admin_request_name: 'Applicant' } }
    });
    expect(mocks.submit).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('refuses to proceed if Supabase was configured to skip confirmation', async () => {
    mocks.signUp.mockResolvedValue({ data: { session: { id: 'test-session' } }, error: null });
    expect(await registerAdminAction({}, form(signup))).toMatchObject({ error: true });
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(mocks.submit).not.toHaveBeenCalled();
  });

  it('only submits a pending request for the verified Auth user, never the posted user ID', async () => {
    const fields = form({ intent: 'verify', email, code: '123456', userId: 'untrusted' });
    mocks.verify.mockResolvedValueOnce({ data: { user: null, session: null }, error: { code: 'otp_expired' } });
    expect(await registerAdminAction({ email }, fields)).toMatchObject({ error: true });
    expect(mocks.submit).not.toHaveBeenCalled();
    mocks.verify.mockResolvedValueOnce({ data: {
      session: { id: 'test-session' },
      user: { id, email_confirmed_at: '2026-12-23', user_metadata: { admin_request_name: 'Applicant' } }
    }, error: null });
    await expect(registerAdminAction({ email }, fields)).rejects.toThrow('Redirect: /admin/account');
    expect(mocks.submit).toHaveBeenCalledOnce();
    expect(mocks.submit).toHaveBeenCalledWith(id, 'Applicant');
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('requires a verified identity for an existing account and never overwrites a rejection in the app', async () => {
    mocks.user.mockResolvedValueOnce({ data: { user: { id } }, error: null });
    expect(await requestAdminAccessAction(idle, form({ displayName: 'Existing user' }))).toMatchObject({ status: 'error' });
    expect(mocks.submit).not.toHaveBeenCalled();
    mocks.user.mockResolvedValueOnce({ data: { user: { id, email_confirmed_at: '2026-12-23' } }, error: null });
    mocks.submit.mockResolvedValueOnce('rejected');
    await expect(requestAdminAccessAction(idle, form({ displayName: 'Existing user' }))).rejects.toThrow('Redirect: /admin/account');
    expect(mocks.submit).toHaveBeenCalledWith(id, 'Existing user');
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('only the account manager can approve/reject, passing the server-checked actor to the transaction', async () => {
    const fields = form({ userId: id, decision: 'approve', actorId: 'untrusted' });
    mocks.requireAdmin.mockRejectedValueOnce(new Error('Admin only'));
    await expect(decideAdminAccessAction(idle, fields)).rejects.toThrow('Admin only');
    expect(mocks.rpc).not.toHaveBeenCalled();
    mocks.requireAdmin.mockResolvedValue({ userId: 'server-admin' });
    mocks.manager.mockResolvedValueOnce(false);
    expect(await decideAdminAccessAction(idle, fields)).toMatchObject({ status: 'error' });
    mocks.manager.mockResolvedValueOnce(false);
    expect(await decideAdminAccessAction(idle, form({ userId: id, decision: 'reject' }))).toMatchObject({ status: 'error' });
    expect(mocks.rpc).not.toHaveBeenCalled();
    mocks.allowed.mockResolvedValue(false);
    mocks.rpc.mockResolvedValueOnce({ data: 'approved', error: null });
    expect(await decideAdminAccessAction(idle, fields)).toMatchObject({ status: 'success' });
    expect(mocks.rpc).toHaveBeenCalledWith('decide_admin_access_request', {
      p_actor_id: 'server-admin', p_user_id: id, p_approve: true
    });
    mocks.rpc.mockResolvedValueOnce({ data: 'rejected', error: null });
    expect(await decideAdminAccessAction(idle, form({ userId: id, decision: 'reject' }))).toMatchObject({ status: 'success' });
    expect(mocks.rpc).toHaveBeenLastCalledWith('decide_admin_access_request', {
      p_actor_id: 'server-admin', p_user_id: id, p_approve: false
    });
  });
});
