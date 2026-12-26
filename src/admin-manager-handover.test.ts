import { beforeEach, describe, expect, it, vi } from 'vitest';
import { manageManagerHandoverAction } from '../app/admin/actions/manager-handover';

const mocks = vi.hoisted(() => ({ admin: vi.fn(), available: vi.fn(), manager: vi.fn(), load: vi.fn(), verify: vi.fn(), close: vi.fn(), rpc: vi.fn(), invalidate: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: mocks.invalidate }));
vi.mock('./server/auth', () => ({ requireAdmin: mocks.admin }));
vi.mock('./server/admin-access', () => ({ isManagerHandoverAvailable: mocks.available, isCmsAccountManager: mocks.manager, loadManagerHandover: mocks.load }));
vi.mock('./server/account-password', () => ({ verifyCurrentPassword: mocks.verify, closeAuthSession: mocks.close }));
vi.mock('../lib/supabase/admin', () => ({ createAdminSupabaseClient: () => ({ rpc: mocks.rpc }) }));

const senderId = '00000000-0000-4000-8000-000000000101';
const recipientId = '00000000-0000-4000-8000-000000000102';
const offerId = '00000000-0000-4000-8000-000000000103';
const email = 'admin@example.test';
const password = 'not-a-real-password';
const request = (values: Record<string, string>) => {
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) form.set(key, value);
  return manageManagerHandoverAction({ status: 'idle', message: '' }, form);
};
const offer = { operation: 'offer', recipientId, currentPassword: password };
const accept = { operation: 'accept', offerId, currentPassword: password };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.admin.mockResolvedValue({ userId: senderId, email });
  mocks.available.mockResolvedValue(true);
  mocks.manager.mockResolvedValue(true);
  mocks.load.mockResolvedValue({ id: offerId, senderId, recipientId });
  mocks.verify.mockResolvedValue({ auth: {} });
});

describe('two-party handover actions', () => {
  it('denies the wrong origin, ordinary Admin offers, and self offers before reauthentication', async () => {
    mocks.available.mockResolvedValueOnce(false);
    expect(await request(offer)).toMatchObject({ status: 'error' });
    expect(mocks.available).toHaveBeenCalledWith(true);
    mocks.manager.mockResolvedValueOnce(false);
    expect(await request(offer)).toMatchObject({ status: 'error' });
    expect(await request({ ...offer, recipientId: senderId })).toMatchObject({ status: 'error' });
    expect(mocks.verify).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('requires the sender password, uses the session actor, and never passes credentials to the RPC', async () => {
    mocks.verify.mockResolvedValueOnce(null);
    expect(await request(offer)).toMatchObject({ status: 'error' });
    expect(mocks.rpc).not.toHaveBeenCalled();
    mocks.rpc.mockResolvedValue({ data: 'offered', error: null });
    expect(await request({ ...offer, actorId: recipientId })).toMatchObject({ status: 'success' });
    expect(mocks.verify).toHaveBeenLastCalledWith(senderId, email, password);
    expect(mocks.close).toHaveBeenCalledWith(expect.anything(), 'local');
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith('manage_cms_manager_handover', { p_actor_id: senderId, p_operation: 'offer', p_recipient_id: recipientId, p_offer_id: null });
  });

  it('only accepts the particular offer as the intended recipient after reauthentication', async () => {
    expect(await request(accept)).toMatchObject({ status: 'error' });
    mocks.admin.mockResolvedValue({ userId: recipientId, email });
    expect(await request({ ...accept, offerId: senderId })).toMatchObject({ status: 'error' });
    expect(mocks.verify).not.toHaveBeenCalled();
    mocks.verify.mockResolvedValueOnce(null);
    expect(await request(accept)).toMatchObject({ status: 'error' });
    expect(mocks.rpc).not.toHaveBeenCalled();
    mocks.rpc.mockResolvedValue({ data: 'transferred', error: null });
    expect(await request(accept)).toMatchObject({ status: 'success' });
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith('manage_cms_manager_handover', { p_actor_id: recipientId, p_operation: 'accept', p_recipient_id: null, p_offer_id: offerId });
    expect(mocks.invalidate).toHaveBeenCalledWith('/admin/users');
    expect(mocks.invalidate).toHaveBeenCalledWith('/admin/audit');
  });

  it('lets the sender cancel and the intended recipient decline without another password', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: 'cancelled', error: null });
    expect(await request({ operation: 'cancel', offerId })).toMatchObject({ status: 'success' });
    mocks.admin.mockResolvedValue({ userId: recipientId, email });
    mocks.rpc.mockResolvedValueOnce({ data: 'declined', error: null });
    expect(await request({ operation: 'decline', offerId })).toMatchObject({ status: 'success' });
    expect(mocks.verify).not.toHaveBeenCalled();
  });
});
