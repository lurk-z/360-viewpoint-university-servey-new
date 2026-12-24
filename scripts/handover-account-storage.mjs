import { createHash } from 'node:crypto';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { isDeepStrictEqual } from 'node:util';
import { createClient } from '@supabase/supabase-js';

const production = 'https://emjdgsxsvyzokqqkdyxe.supabase.co';
const productionManager = 's6706021410401@email.kmutnb.ac.th';
const productionSources = ['supakorniti@gmail.com', 'supakornit01@gmail.com'];
const allowedMime = {
  'content-media': ['image/jpeg', 'image/png', 'image/webp'],
  'tour-panoramas': ['image/jpeg', 'image/webp']
};
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const sessionOpts = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const fail = (message) => { throw new Error(message); };

function checked(result, message) {
  if (result.error || result.data === null || result.data === undefined) fail(message);
  return result.data;
}

function configuration() {
  const env = process.env;
  const origin = new URL(env.NEXT_PUBLIC_SUPABASE_URL ?? '');
  const managerId = env.HANDOVER_MANAGER_ID;
  const sourceIds = (env.HANDOVER_SOURCE_IDS ?? '').split(',').map((id) => id.trim());
  const kind = env.HANDOVER_ENVIRONMENT;
  if (origin.origin !== env.HANDOVER_EXPECTED_ORIGIN || origin.protocol !== 'https:' || origin.href !== `${origin.origin}/`
    || !['staging', 'production'].includes(kind) || (origin.origin === production) !== (kind === 'production')
    || !managerId || !uuid.test(managerId) || sourceIds.length !== 2 || !sourceIds.every((id) => uuid.test(id))
    || new Set([managerId, ...sourceIds]).size !== 3 || !env.SUPABASE_SERVICE_ROLE_KEY || !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    fail('Set the explicit project origin, environment, one manager UUID, two distinct source UUIDs and Supabase keys.');
  }
  return { origin: origin.origin, kind, managerId, sourceIds,
    admin: createClient(origin.origin, env.SUPABASE_SERVICE_ROLE_KEY, sessionOpts),
    receiver: createClient(origin.origin, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, sessionOpts) };
}

async function assertAccounts(plan) {
  if (checked(await plan.admin.rpc('is_cms_account_manager', { p_user_id: plan.managerId }), 'Cannot verify the account manager.') !== true) {
    fail('Receiver is not the configured account manager.');
  }
  const emails = [];
  for (const id of [plan.managerId, ...plan.sourceIds]) {
    const { user } = checked(await plan.admin.auth.admin.getUserById(id), 'Cannot verify one of the three Auth identities.');
    if (user?.id !== id || !user.email || !user.email_confirmed_at) fail('Incorrect or unconfirmed Auth identity.');
    emails.push(user.email.toLowerCase());
  }
  if (plan.kind === 'production' && (emails[0] !== productionManager || !productionSources.every((email) => emails.slice(1).includes(email)))) {
    fail('Production identities do not match the requested accounts.');
  }
  return emails[0];
}

async function inventory(plan) {
  const files = [];
  const keys = new Set();
  for (const from of plan.sourceIds) {
    let total;
    for (let page = 0; page < 100; page++) {
      const result = checked(await plan.admin.rpc('inspect_cms_account_storage', { p_actor_id: plan.managerId, p_user_id: from, p_page: page }), 'Cannot read source ownership.');
      if (result.totalBuckets !== 0) fail('A source owns a bucket; stop and use a provider-supported procedure.');
      if (!Number.isSafeInteger(result.totalFiles) || result.totalFiles < 0 || result.totalFiles > 2500 ||
        (total !== undefined && total !== result.totalFiles) || !Array.isArray(result.files)) fail('Incomplete or changing ownership inventory.');
      total = result.totalFiles;
      if (result.files.length !== Math.min(total - page * 25, 25)) fail('Incomplete ownership page.');
      for (const item of result.files) {
        if (!uuid.test(item.id) || !Object.hasOwn(allowedMime, item.bucket) || !item.path || keys.has(`${item.bucket}/${item.path}`)) {
          fail('An unexpected, duplicate or versioned Storage object needs separate review.');
        }
        keys.add(`${item.bucket}/${item.path}`);
        files.push({ id: item.id, bucket: item.bucket, path: item.path, from });
      }
      if ((page + 1) * 25 >= total) break;
    }
  }
  return files;
}

async function object(plan, file) {
  const state = checked(await plan.admin.rpc('read_cms_handover_object', {
    p_actor_id: plan.managerId, p_bucket: file.bucket, p_path: file.path
  }), `Cannot read a single nonversioned object: ${file.id}.`);
  if (state.id !== file.id) fail(`Object ID changed: ${file.id}.`);
  return state;
}

function options(state, file) {
  const meta = state.metadata;
  const cache = /^(?:max-age=)(\d+)$/i.exec(meta?.cacheControl ?? '');
  if (!cache || !allowedMime[file.bucket]?.includes(meta.mimetype) || !Number.isSafeInteger(meta.size) || meta.size < 1 || meta.size > 20 * 1024 * 1024
    || Object.keys(meta).some((key) => !['eTag', 'size', 'mimetype', 'cacheControl', 'lastModified', 'contentLength', 'httpStatusCode'].includes(key))) {
    fail(`Unsupported MIME, size, cache policy or storage metadata for ${file.id}; no overwrite.`);
  }
  return { contentType: meta.mimetype, cacheControl: cache[1], ...(state.userMetadata ? { metadata: state.userMetadata } : {}) };
}

async function download(plan, file) {
  const response = await plan.admin.storage.from(file.bucket).download(file.path, {}, { cache: 'no-store' });
  return Buffer.from(await checked(response, `Cannot download ${file.id}.`).arrayBuffer());
}

function publicUrl(plan, file) {
  return plan.admin.storage.from(file.bucket).getPublicUrl(file.path).data.publicUrl;
}

async function backup(plan, parent) {
  const files = await inventory(plan);
  const root = await mkdtemp(path.join(parent, 'fitm-handover-'));
  console.log(`Backup directory: ${root}`);
  const entries = [];
  for (const file of files) {
    const state = await object(plan, file);
    options(state, file);
    if ((state.ownerId !== file.from && state.legacyOwner !== file.from) ||
      [state.ownerId, state.legacyOwner].some((owner) => owner !== null && owner !== file.from)) fail(`Conflicting owner fields: ${file.id}.`);
    const bytes = await download(plan, file);
    if (bytes.length !== state.metadata.size || !isDeepStrictEqual(state, await object(plan, file))) fail(`Object changed during backup: ${file.id}.`);
    await writeFile(path.join(root, `${file.id}.bin`), bytes, { flag: 'wx', mode: 0o600 });
    entries.push({ ...file, state, url: publicUrl(plan, file), hash: sha256(bytes) });
  }
  if (!isDeepStrictEqual(files, await inventory(plan))) fail('Source inventory changed; restart backup.');
  const manifest = path.join(root, 'manifest.json');
  await writeFile(manifest, JSON.stringify({ origin: plan.origin, managerId: plan.managerId, sourceIds: plan.sourceIds, entries }, null, 2), { flag: 'wx', mode: 0o600 });
  console.log(`Backed up ${entries.length} object(s). No remote data changed. Manifest: ${manifest}`);
}

async function loadManifest(plan, filename) {
  if (path.basename(filename) !== 'manifest.json') fail('Provide the original backup manifest.json.');
  const manifest = JSON.parse(await readFile(filename, 'utf8'));
  if (manifest.origin !== plan.origin || manifest.managerId !== plan.managerId || !isDeepStrictEqual(manifest.sourceIds, plan.sourceIds)
    || !Array.isArray(manifest.entries)) fail('Manifest does not match this project and account set.');
  for (const file of manifest.entries) {
    if (!uuid.test(file.id) || !Object.hasOwn(allowedMime, file.bucket) || !plan.sourceIds.includes(file.from)) fail('Invalid manifest entry.');
  }
  return manifest.entries;
}

function metadataMatches(file, state) {
  const keys = ['mimetype', 'cacheControl', 'size', 'contentLength'];
  return keys.every((key) => file.state.metadata[key] === state.metadata[key]) &&
    isDeepStrictEqual(file.state.userMetadata ?? {}, state.userMetadata ?? {}) && isDeepStrictEqual(file.state.names, state.names);
}

async function verifyObject(plan, file) {
  const state = await object(plan, file);
  if (state.ownerId !== plan.managerId || (state.legacyOwner !== null && state.legacyOwner !== plan.managerId)
    || !metadataMatches(file, state) || publicUrl(plan, file) !== file.url || sha256(await download(plan, file)) !== file.hash) {
    fail(`Verification failed for ${file.id}; stop and keep both accounts. Backup was preserved.`);
  }
}

async function readPassword() {
  if (!process.stdin.isTTY || !process.stderr.isTTY) fail('An interactive terminal is required to authenticate the receiver.');
  const output = new Writable({ write(_chunk, _encoding, callback) { callback(); } });
  output.isTTY = true;
  process.stderr.write('Receiver password (hidden): ');
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  try { return await rl.question(''); } finally { rl.close(); process.stderr.write('\n'); }
}

async function transfer(plan, email, manifest, file) {
  if (plan.kind === 'production' && process.env.HANDOVER_STAGING_VERIFIED !== 'yes') fail('Verify both image types on a separate staging project before any production transfer.');
  const state = await object(plan, file);
  if (state.ownerId === plan.managerId) { await verifyObject(plan, file); console.log(`Already verified: ${file.id}`); return; }
  if (!isDeepStrictEqual(state, file.state) || (state.ownerId !== file.from && state.legacyOwner !== file.from)) fail(`Snapshot mismatch: ${file.id}.`);
  const bytes = await readFile(path.join(path.dirname(manifest), `${file.id}.bin`));
  if (sha256(bytes) !== file.hash || sha256(await download(plan, file)) !== file.hash) fail(`Backup or remote checksum mismatch: ${file.id}.`);
  const password = await readPassword();
  const result = await plan.receiver.auth.signInWithPassword({ email, password });
  try {
    if (result.error || !result.data.session || result.data.user?.id !== plan.managerId) fail('Could not authenticate the receiver account.');
    if (!isDeepStrictEqual(state, await object(plan, file))) fail(`Object changed before replacement: ${file.id}.`);
    checked(await plan.receiver.storage.from(file.bucket).update(file.path, bytes, options(state, file)), `Storage rejected ${file.id}; stop and check the backup, RLS and the current asset before retrying.`);
    await verifyObject(plan, file);
    console.log(`Transferred and verified: ${file.id}. No account was deleted.`);
  } finally {
    if (result.data.session) await plan.receiver.auth.signOut({ scope: 'local' }).catch(() => {});
  }
}

async function main() {
  const [command, filename, id, ...extra] = process.argv.slice(2);
  if (!['backup', 'transfer', 'verify'].includes(command) || !filename || !path.isAbsolute(filename) || extra.length
    || (command === 'transfer' ? !uuid.test(id ?? '') : id !== undefined)) {
    fail('Usage: node scripts/handover-account-storage.mjs backup <absolute-private-dir> | transfer <absolute-manifest.json> <object-uuid> | verify <absolute-manifest.json>');
  }
  const plan = configuration();
  const email = await assertAccounts(plan);
  if (command === 'backup') return backup(plan, filename);
  const entries = await loadManifest(plan, filename);
  if (command === 'transfer') {
    const file = entries.find((entry) => entry.id === id) ?? fail('That object is not in the manifest.');
    return transfer(plan, email, filename, file);
  }
  for (const file of entries) await verifyObject(plan, file);
  if ((await inventory(plan)).length > 0) fail('Source ownership remains. Do not delete either account.');
  console.log(`Verified ${entries.length} object(s) and zero remaining source files or buckets. Verify Draft, Published and Revision playback before any account deletion.`);
}

main().catch((error) => { console.error(error instanceof Error ? error.message : 'Handover failed.'); process.exitCode = 1; });
