import { afterEach, describe, expect, it, vi } from 'vitest';
import platform from '@/imported/config/platform.json';
import { privateDispatch, publicDispatch } from '@/lib/salon.server';

const testState = vi.hoisted(() => ({ anonymous: {} }));
vi.mock('@supabase/supabase-js', () => ({ createClient: () => testState.anonymous }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: {} }));
vi.mock('@/lib/salon-notifications.server', () => ({ deliverOwnerNotifications: async () => ({}) }));

function mockDb(data: Record<string, Record<string, unknown>[]>, email = 'salon@example.test', isAdmin = true) {
  const write = vi.fn(async (_row: unknown) => ({ error: null }));
  const select = vi.fn();
  const db = {
    auth: { getUser: async () => ({ data: { user: { id: 'mine', email, email_confirmed_at: '2026-12-06' } } }) },
    rpc: async () => ({ data: isAdmin }),
    from: (table: string) => {
      let records = data[table] ?? [];
      const query = {
        select: (columns: string) => { select(table, columns); return query; },
        eq: (key: string, value: unknown) => { records = records.filter(r => r[key] === value); return query; },
        in: (key: string, values: unknown[]) => { records = records.filter(r => values.includes(r[key])); return query; },
        not: () => query, order: () => query,
        limit: () => query,
        maybeSingle: async () => ({ data: table === 'profiles'
          ? { name: 'Pessoa de teste', phone: '16999887766' }
          : records[0] ?? null }),
        then: (resolve: (value: { data: typeof records }) => unknown) => resolve({ data: records }),
        upsert: write,
      };
      return query;
    },
  };
  return { db, write, select, run: (path: string, method = 'GET', body: object = {}) =>
    privateDispatch({ path, method, body }, { supabase: db }) };
}
afterEach(() => vi.unstubAllEnvs());

describe('separation of installation and salon controls', () => {
  it('allows normal notification access, without platform configuration', async () => {
    const { run } = mockDb({});
    expect(await run('/api/admin/notifications')).toMatchObject({ status: 200, body: { items: [], unread: 0 } });
    expect((await run('/api/admin/notifications')).body).not.toHaveProperty('settings');
  });

  it('reserves sample services, email delivery setup and installation license for platform management', async () => {
    const { run, write } = mockDb({});
    expect((await run('/api/admin/services/samples', 'POST', { theme: 'barber' })).status).toBe(403);
    expect((await run('/api/admin/notifications', 'PUT', { to: 'salon@example.test', from: 'sender@example.test' })).status).toBe(403);
    expect((await run('/api/admin/license')).status).toBe(403);
    expect(write).not.toHaveBeenCalled();
  });

  it('allows the verified platform administrator to manage these settings', async () => {
    const { run, write } = mockDb({}, platform.administratorEmail);
    expect((await run('/api/admin/services/samples', 'POST', { theme: 'barber' })).status).toBe(200);
    expect((await run('/api/admin/notifications', 'PUT', { to: 'salon@example.test', from: 'sender@example.test' })).status).toBe(200);
    expect((await run('/api/admin/license')).status).toBe(200);
    expect(write).toHaveBeenCalledTimes(2);
  });

  it('blocks an ordinary customer from administrative calls', async () => {
    const { run } = mockDb({}, 'customer@example.test', false);
    for (const path of ['/api/admin/notifications','/api/admin/plan','/api/admin/services','/api/admin/brand','/api/admin/bookings']) {
      expect((await run(path)).status).toBe(403);
    }
  });
});

describe('customer-facing data boundary', () => {
  it('shows only the signed-in person’s records in customer mode even for a salon admin', async () => {
    const { run } = mockDb({
      settings: [{ key: 'plan', value: JSON.stringify('premium') }],
      bookings: [{ id: 'own-booking', user_sub: 'mine' }, { id: 'other-booking', user_sub: 'someone-else' }],
      product_sales: [{ id: 'own-sale', user_sub: 'mine' }, { id: 'other-sale', user_sub: 'someone-else' }],
      product_sale_items: [{ id: 'own-item', sale_id: 'own-sale' }, { id: 'other-item', sale_id: 'other-sale' }],
    });
    expect((await run('/api/cliente/bookings')).body).toEqual([expect.objectContaining({ id: 'own-booking' })]);
    expect((await run('/api/cliente/orders')).body).toEqual([expect.objectContaining({
      id: 'own-sale', items: [expect.objectContaining({ id: 'own-item' })],
    })]);
    expect((await run('/api/cliente/bookings', 'PATCH', { id: 'other-booking' })).status).toBe(404);
  });

  it('returns product photos and public details without exposing inventory cost', async () => {
    const { db } = mockDb({
      products: [{ id: 'kit', active: 1, name: 'Kit', price_cents: 10000, unit_cost_cents: 5000, minimum_stock: 3, inventory_request_key: 'test' }],
      product_images: [{ product_id: 'kit', image_key: '/__l5e/catalog-kit.webp' }],
    });
    vi.stubEnv('SUPABASE_URL', 'https://example.test');
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_test');
    testState.anonymous = db;
    for (const path of ['/api/store', '/api/site']) {
      const result = await publicDispatch({ path, method: 'GET' });
      expect(result.status).toBe(200);
      const items = path === '/api/site' ? result.body.products : result.body;
      expect(items).toHaveLength(1);
      expect(items[0]).toMatchObject({ id: 'kit', price_cents: 10000, image_url: '/__l5e/catalog-kit.webp' });
      for (const field of ['unit_cost_cents','minimum_stock','inventory_request_key','image_key','image_keys']) {
        expect(items[0]).not.toHaveProperty(field);
      }
    }
  });
});

it('rejects unsupported product photos before writing the product', async () => {
  const { run, write } = mockDb({settings: [{key:'plan', value: JSON.stringify('premium')}]});
  const result = await run('/api/admin/store','POST',{
    name: 'Kit', price_cents: 14000, stock: 1,
    images: [{type:'image/heic', base64:'ZmlsZQ=='}],
  });
  expect(result.status).toBe(400);
  expect(result.body).toMatchObject({error: expect.stringContaining('Formato de foto inválido')});
  expect(write).not.toHaveBeenCalled();
});
