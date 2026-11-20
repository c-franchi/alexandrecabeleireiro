import { demoServices } from './demo-theme';

export const demoAdminSections = ['dashboard', 'agenda', 'agendar', 'servicos', 'financeiro', 'estoque', 'loja'];
/** @type {Record<string,string>} */
export const demoNames = { barber: 'Barbearia Demo', estetica: 'Estética Demo', saude: 'Pilates & Saúde Demo', petshop: 'Pet Shop Demo', geral: 'Studio Demo' };
const products = {
  barber: ['Pomada modeladora', 'Óleo para barba', 'Shampoo profissional'],
  estetica: ['Protetor solar', 'Sérum facial', 'Gel de limpeza'],
  saude: ['Faixa elástica', 'Bola de pilates', 'Tapete de exercícios'],
  petshop: ['Shampoo pet', 'Escova para pelos', 'Petisco natural'],
  geral: ['Kit de cuidados', 'Produto de manutenção', 'Kit profissional'],
};
export const demoToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const addDays = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
/** Day offsets from today and times: 4 today, 2 tomorrow, then spread over the month. */
function demoBookingPlan() {
  return [[0,'09:00'],[0,'10:00'],[0,'11:30'],[0,'14:00'],[1,'09:30'],[1,'15:00'],[2,'10:00'],[3,'09:00'],[3,'11:00'],[3,'16:00'],[5,'14:30'],[6,'10:30'],[8,'09:00'],[8,'15:30'],[10,'11:00'],[-1,'10:00'],[-1,'16:00'],[-2,'09:30'],[-4,'14:00'],[-4,'15:00'],[-6,'11:30']];
}
export function createDemoAdmin(theme) {
  const services = demoServices(theme);
  return {
    services,
    bookings: demoBookingPlan().map(([offset, time], i) => {
      const name = ['Ana Souza', 'Bruno Lima', 'Carla Santos', 'Diego Alves', 'Elisa Costa', 'Felipe Rocha', 'Gabriela Reis', 'Henrique Dias', 'Isabela Nunes', 'João Pereira'][i % 10];
      const svc = services[i % services.length];
      return {
        id: `booking-${i}`, name: theme === 'petshop' ? `${name} · ${['Thor', 'Mel', 'Luna', 'Bob', 'Nina', 'Max', 'Pipoca', 'Toby', 'Lola', 'Fred'][i % 10]}` : name,
        service: svc?.name || 'Atendimento', price_cents: svc?.price_cents || 9000,
        date: addDays(demoToday(), offset), time, status: offset < 0 || i === 0 ? 'Concluído' : 'Confirmado',
      };
    }),
    products: (products[theme] || products.geral).map((name, i) => ({ id: `product-${i}`, name, stock: [18, 4, 12][i], price_cents: [4500, 6500, 3500][i] })),
    orders: [{ id: 'order-1', name: 'Marina Oliveira', product: (products[theme] || products.geral)[0], total: 4500, status: 'Aguardando pagamento' }, { id: 'order-2', name: 'Pedro Martins', product: (products[theme] || products.geral)[1], total: 6500, status: 'Pago' }],
  };
}
export function demoAdminReducer(state, action) {
  switch (action.type) {
    case 'booking-status': return { ...state, bookings: state.bookings.map(b => b.id === action.id ? { ...b, status: action.status } : b) };
    case 'booking-add': return { ...state, bookings: [...state.bookings, action.booking] };
    case 'service-update': return { ...state, services: state.services.map(s => s.id === action.id ? { ...s, ...action.values } : s) };
    case 'service-remove': return { ...state, services: state.services.filter(s => s.id !== action.id) };
    case 'stock': return { ...state, products: state.products.map(p => p.id === action.id ? { ...p, stock: Math.max(0, p.stock + action.delta) } : p) };
    case 'order-status': return { ...state, orders: state.orders.map(o => o.id === action.id ? { ...o, status: action.status } : o) };
    default: return state;
  }
}