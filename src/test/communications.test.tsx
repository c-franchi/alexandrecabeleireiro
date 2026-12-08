import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {bookingNotice, communicationBrand, reminderStage, siteOrigin} from '@/lib/communication-content';
import {renderCommunication} from '@/lib/communication-email';

const mocks = vi.hoisted(() => ({from: vi.fn(), rpc: vi.fn(), payload: vi.fn()}));
vi.mock('@/integrations/supabase/client.server', () => ({supabaseAdmin: mocks}));
vi.mock('@block65/webcrypto-web-push', () => ({buildPushPayload: mocks.payload}));
import {notifyBooking, notifyChat, sendEmail, sendPush, reminderJob} from '@/lib/salon-notifications.server';

// This suite uses in-memory rows and intercepted fetch only: no real account, device or email is touched.
const booking = {id:'test-booking',user_sub:'test-customer',name:'Pessoa Fictícia',date:'2026-12-01',time:'10:00',services:{name:'Corte Masculino'},payment_status:'PENDING'};
function query(data: unknown, error: unknown = null) {
  const q: Record<string, unknown> = {};
  for (const name of ['select','eq','in','lt','gte','lte','is','order','limit','not','like','insert','upsert','update','delete']) q[name] = vi.fn(() => q);
  q['maybeSingle'] = vi.fn(async () => ({data,error}));
  q['then'] = (resolve: (r: unknown) => unknown) => Promise.resolve({data,error}).then(resolve);
  return q;
}
const settings = [
  {key:'owner_notifications',value:JSON.stringify({from:'Agenda <agenda@example.test>',to:'profissional@example.test'})},
  {key:'installation_brand',value:JSON.stringify({name:'Alexandre Cabeleireiro',siteUrl:'https://alexandrecabeleireiro.com.br'})},
];

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('RESEND_API_KEY','test-only-key');
  vi.stubEnv('VAPID_PRIVATE_KEY','');
  vi.stubEnv('VAPID_PUBLIC_KEY','');
  vi.stubEnv('VAPID_SUBJECT','');
  mocks.from.mockImplementation((table: string) => query(table==='settings'?settings:table==='profiles'?{email:'cliente@example.test'}:[]));
  mocks.rpc.mockResolvedValue({data:null,error:null});
  vi.stubGlobal('fetch',vi.fn(async () => new Response(JSON.stringify({id:'test-email'}),{status:200})));
});
afterEach(() => {vi.unstubAllGlobals();vi.unstubAllEnvs();vi.useRealTimers();});

describe('reminder timing in Araraquara', () => {
  it('selects 24h only in the preceding half-hour window', () => {
    expect(reminderStage('2026-12-01','10:00',Date.parse('2026-11-30T13:00:00Z'))).toBe('24h');
    expect(reminderStage('2026-12-01','10:00',Date.parse('2026-11-30T13:29:00Z'))).toBe('24h');
    expect(reminderStage('2026-12-01','10:00',Date.parse('2026-11-30T13:30:00Z'))).toBeNull();
  });
  it('selects 2h only in the preceding half-hour window', () => {
    expect(reminderStage('2026-12-01','10:00',Date.parse('2026-12-01T11:00:00Z'))).toBe('2h');
    expect(reminderStage('2026-12-01','10:00',Date.parse('2026-12-01T11:29:00Z'))).toBe('2h');
    expect(reminderStage('2026-12-01','10:00',Date.parse('2026-12-01T11:30:00Z'))).toBeNull();
  });
  it('never reminds past appointments or times outside both windows', () => {
    expect(reminderStage('2026-12-01','10:00',Date.parse('2026-12-01T13:01:00Z'))).toBeNull();
    expect(reminderStage('2026-12-01','10:00',Date.parse('2026-12-01T10:00:00Z'))).toBeNull();
  });
});
describe('operational delivery', () => {
  it('resolves the business identity from installation settings', () => {
    expect(communicationBrand({installation_brand:{name:'Salão Fictício'}}).name).toBe('Salão Fictício');
  });
  it('rejects non-HTTPS account links', () => {
    expect(siteOrigin({siteUrl:'javascript:alert(1)'})).toBe('https://alexandrecabeleireiro.com.br');
  });
  it('uses a fixed account destination, not an arbitrary recipient-controlled link', () => {
    const notice=bookingNotice('confirmed',booking,communicationBrand());
    expect(new URL(notice.url).pathname).toBe('/cliente');
  });
  it('escapes untrusted customer data in email rendering', async () => {
    const notice=bookingNotice('confirmed',{...booking,name:'<script>alert(1)</script>'},communicationBrand());
    const {html}=await renderCommunication(communicationBrand(),notice);
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
  });
  for (const kind of ['confirmed','cancelled','rescheduled','paid','rejected','reminder']) {
    it(`sends ${kind} to the booking owner's verified profile email`, async () => {
      const result=await notifyBooking(booking,kind,`booking:test:${kind}`,'2h');
      expect(result.sent).toBe(true);
      const [url,options]=vi.mocked(fetch).mock.calls[0] || [];
      expect(url).toBe('https://api.resend.com/emails');
      const payload=JSON.parse(String(options?.body));
      expect(payload.to).toEqual(['cliente@example.test']);
      expect(payload.reply_to).toBe('profissional@example.test');
      expect(new Headers(options?.headers).get('Idempotency-Key')).toBe(`booking:test:${kind}:email`);
    });
  }
  it('does not send a customer email for an appointment without a linked account', async () => {
    expect((await notifyBooking({...booking,user_sub:null},'confirmed','test')).sent).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('does not send from an unconfigured sender', async () => {
    mocks.from.mockImplementation(() => query([]));
    expect((await sendEmail('cliente@example.test','test','test','test')).reason).toBe('sender_not_configured');
    expect(fetch).not.toHaveBeenCalled();
  });
  it('reports provider rejection without marking delivery as successful', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response('{"message":"test refusal"}',{status:403}));
    const log=vi.spyOn(console,'error').mockImplementation(()=>{});
    expect(await sendEmail('cliente@example.test','test','test','test')).toEqual({sent:false,reason:'provider_rejected_403'});
    log.mockRestore();
  });
  it('pushes a new client message directly to the salon administrator, without depending on the recent inbox or email', async () => {
    vi.stubEnv('VAPID_PUBLIC_KEY','public-test');vi.stubEnv('VAPID_PRIVATE_KEY','private-test');
    vi.stubEnv('VAPID_SUBJECT','mailto:teste@example.test');vi.stubEnv('RESEND_API_KEY','');
    const roleQuery=query([{user_id:'salon-admin'}]), inbox=query(null);
    const endpoint='https://fcm.googleapis.com/fcm/send/synthetic';
    const subscriptions=query([{endpoint,p256dh:'synthetic',auth:'synthetic'}]);
    mocks.from.mockImplementation((table:string)=>({
      settings:query(settings),user_roles:roleQuery,push_subscriptions:subscriptions,owner_notifications:inbox,
    })[table]||query(null));
    mocks.payload.mockResolvedValue({method:'POST',body:'encrypted'});
    await notifyChat('test-customer','test-message','CLIENT');
    expect(inbox['upsert']).toHaveBeenCalledWith(expect.objectContaining({id:'chat:test-message',kind:'CHAT'}),expect.anything());
    expect(inbox['select']).not.toHaveBeenCalled();
    expect(roleQuery['eq']).toHaveBeenCalledWith('role','admin');
    expect(subscriptions['eq']).toHaveBeenCalledWith('user_sub','salon-admin');
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(endpoint,expect.objectContaining({method:'POST',body:'encrypted'}));
    const event=JSON.parse(mocks.payload.mock.calls[0]?.[0].data);
    expect(event).toMatchObject({tag:'owner:chat:test-message',url:'/admin/chat?sub=test-customer'});
    expect(event.body).not.toContain('test-customer');
  });
  it('does not push the same notice twice to the same device and releases a failed delivery for retry', async () => {
    vi.stubEnv('VAPID_PUBLIC_KEY','public-test');vi.stubEnv('VAPID_PRIVATE_KEY','private-test');vi.stubEnv('VAPID_SUBJECT','mailto:teste@example.test');
    const deliveries=query(null,{code:'23505'}), retry=query(null);
    const subscriptions=query([{endpoint:'https://fcm.googleapis.com/fcm/send/test',p256dh:'synthetic',auth:'synthetic'}]);
    let claim=deliveries;
    mocks.from.mockImplementation((table:string)=>table==='push_deliveries'?claim:table==='push_subscriptions'?subscriptions:query(settings));
    expect((await sendPush('owner','notice','title','body','/admin/chat')).sent).toBe(0);
    expect(fetch).not.toHaveBeenCalled();
    claim=retry;
    mocks.payload.mockResolvedValue({method:'POST',body:'encrypted'});
    vi.mocked(fetch).mockResolvedValueOnce(new Response(null,{status:503}));
    const log=vi.spyOn(console,'error').mockImplementation(()=>{});
    try{expect((await sendPush('owner','notice','title','body','/admin/chat')).sent).toBe(0);}finally{log.mockRestore();}
    expect(retry['delete']).toHaveBeenCalled();
    expect(retry['eq']).toHaveBeenCalledWith('id',expect.stringMatching(/^notice:/));
  });
  it('sends a professional chat reply only to that conversation customer', async () => {
    await notifyChat('test-customer','test-message','OWNER');
    const [,options]=vi.mocked(fetch).mock.calls[0] || [];
    expect(JSON.parse(String(options?.body)).to).toEqual(['cliente@example.test']);
    expect(new Headers(options?.headers).get('Idempotency-Key')).toBe('chat:test-message:email');
  });
  it('sends reminders only for eligible confirmed bookings returned by the job query', async () => {
    vi.useFakeTimers();vi.setSystemTime(new Date('2026-12-01T11:00:00Z'));
    const bookingQuery=query([booking]);
    mocks.from.mockImplementation((table:string)=>table==='bookings'?bookingQuery:query(table==='settings'?settings:table==='profiles'?{email:'cliente@example.test'}:[]));
    const result=await reminderJob();
    expect(result.clientEmailsSent).toBe(1);
    expect(bookingQuery['eq']).toHaveBeenCalledWith('status','CONFIRMED');
    expect(new Headers(vi.mocked(fetch).mock.calls[0]?.[1]?.headers).get('Idempotency-Key')).toBe('reminder:test-booking:2h:email');
  });
  it('does not attempt push delivery without VAPID configuration', async () => {
    expect(await sendPush('test-customer','test','test','test','/cliente')).toEqual({sent:0,configured:false});
    expect(fetch).not.toHaveBeenCalled();
  });
});