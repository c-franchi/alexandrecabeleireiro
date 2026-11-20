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
export function createDemoAdmin(theme) {
  const services = demoServices(theme);
  return {
    services,
    bookings: ['Ana Souza', 'Bruno Lima', 'Carla Santos', 'Diego Alves', 'Elisa Costa', 'Felipe Rocha'].map((name, i) => ({
      id: `booking-${i}`, name: theme === 'petshop' ? `${name} · ${['Thor', 'Mel', 'Luna', 'Bob', 'Nina', 'Max'][i]}` : name,
      service: services[i % services.length]?.name || 'Atendimento', price_cents: services[i % services.length]?.price_cents || 9000,
      date: i < 4 ? 'Hoje' : 'Amanhã', time: ['09:00', '10:00', '11:30', '14:00', '09:30', '15:00'][i], status: i === 0 ? 'Concluído' : 'Confirmado',
    })),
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