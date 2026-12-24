import { beforeEach, describe, expect, it, vi } from 'vitest';
import { manageCmsAccountAction } from '../app/admin/actions/users';

const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn(), available: vi.fn(), manager: vi.fn(), confirm: vi.fn(), close: vi.fn(), rpc: vi.fn(), invalidate: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: mocks.invalidate }));
vi.mock('./server/auth', () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock('./server/admin-access', () => ({ isAdminAccountManagementAvailable: mocks.available, isCmsAccountManager: mocks.manager }));
vi.mock('./server/account-password', () => ({ verifyCurrentPassword: mocks.confirm, closeAuthSession: mocks.close }));
vi.mock('../lib/supabase/admin', () => ({ createAdminSupabaseClient: () => ({ rpc: mocks.rpc }) }));

const actorId = '00000000-0000-4000-8000-000000000010';
const targetId = '00000000-0000-4000-8000-000000000011';
const actorEmail = 'admin@example.test';
const idle = { status: 'idle', message: '' } as const;
const fields = (operation: string, extras: Record<string, string> = {}) => {
  const form = new FormData();
  for (const [key, value] of Object.entries({ userId: targetId, operation, ...extras })) form.set(key, value);
  return form;
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.requireAdmin.mockResolvedValue({ userId: actorId, email: actorEmail });
  mocks.available.mockResolvedValue(true);
  mocks.manager.mockResolvedValue(true);
});

describe('CMS account actions', () => {
  it('denies unauthenticated, wrong-origin and self-directed operations before writing', async () => {
    mocks.requireAdmin.mockRejectedValueOnce(new Error('Admin required'));
    await expect(manageCmsAccountAction(idle, fields('revoke'))).rejects.toThrow('Admin required');
    mocks.available.mockResolvedValueOnce(false);
    expect(await manageCmsAccountAction(idle, fields('restore'))).toMatchObject({ status: 'error' });
    expect(await manageCmsAccountAction(idle, fields('delete', { userId: actorId }))).toMatchObject({ status: 'error' });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('keeps the account when revoking or restoring rights and respects the database last-Admin guard', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: 'last-admin', error: null });
    expect(await manageCmsAccountAction(idle, fields('revoke'))).toMatchObject({ status: 'error' });
    mocks.rpc.mockResolvedValueOnce({ data: 'revoked', error: null });
    expect(await manageCmsAccountAction(idle, fields('revoke'))).toMatchObject({ status: 'success' });
    mocks.rpc.mockResolvedValueOnce({ data: 'restored', error: null });
    expect(await manageCmsAccountAction(idle, fields('restore'))).toMatchObject({ status: 'success' });
    expect(mocks.rpc).toHaveBeenLastCalledWith('manage_cms_account', {
      p_actor_id: actorId, p_user_id: targetId, p_operation: 'restore', p_confirm_email: null
    });
  });

  it.each(['revoke', 'restore', 'delete'])('denies %s for an ordinary Admin before using credentials or writing', async (operation) => {
    mocks.manager.mockResolvedValue(false);
    expect(await manageCmsAccountAction(idle, fields(operation, { currentPassword: 'not-sent', confirmEmail: actorEmail }))).toMatchObject({ status: 'error' });
    expect(mocks.manager).toHaveBeenCalledExactlyOnceWith(actorId);
    expect(mocks.confirm).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('requires current credentials to delete, sends no password to the RPC, and reports Storage blocks', async () => {
    const deletion = fields('delete', { confirmEmail: 'target@example.test', currentPassword: 'secret passphrase', actorId: 'untrusted' });
    mocks.confirm.mockResolvedValueOnce(null);
    expect(await manageCmsAccountAction(idle, deletion)).toMatchObject({ status: 'error' });
    expect(mocks.rpc).not.toHaveBeenCalled();
    mocks.confirm.mockResolvedValue({ auth: {} });
    mocks.rpc.mockResolvedValueOnce({ data: 'owns-storage', error: null });
    const blocked = await manageCmsAccountAction(idle, deletion);
    expect(blocked).toMatchObject({ status: 'error', message: expect.stringContaining('Storage') });
    expect(mocks.confirm).toHaveBeenCalledWith(actorId, actorEmail, 'secret passphrase');
    expect(mocks.close).toHaveBeenCalledWith(expect.anything(), 'local');
    expect(mocks.rpc).toHaveBeenLastCalledWith('manage_cms_account', {
      p_actor_id: actorId, p_user_id: targetId, p_operation: 'delete', p_confirm_email: 'target@example.test'
    });
  });
});
