import defaults from '@/imported/config/brand.json';

export function communicationBrand(settings = {}) {
  return {...defaults, ...settings.installation_brand, ...settings.barber_profile};
}
export function siteOrigin(brand) {
  try {
    const url = new URL(brand.siteUrl || 'https://alexandrecabeleireiro.com.br');
    if (url.protocol === 'https:') return url.origin;
  } catch {}
  return 'https://alexandrecabeleireiro.com.br';
}
export function reminderStage(date, time, now = Date.now()) {
  const timestamp = Date.parse(`${date}T${time.slice(0,5)}:00-03:00`);
  const hours = (timestamp - now) / 3600000;
  return hours > 23.5 && hours <= 24 ? '24h' : hours > 1.5 && hours <= 2 ? '2h' : null;
}
export function bookingNotice(kind, booking, brand, stage) {
  const date = booking.date?.split('-').reverse().join('/');
  const service = booking.services?.name || booking.service_name || 'Atendimento';
  const time = booking.time?.slice(0,5);
  const headings = {
    confirmed: booking.payment_status === 'AWAITING_PAYMENT' ? 'Reserva recebida — aguardando pagamento' : 'Agendamento confirmado',
    cancelled: 'Agendamento cancelado',
    rescheduled: 'Agendamento remarcado',
    paid: 'Pagamento confirmado',
    rejected: 'Comprovante precisa de revisão',
    reminder: `Lembrete: seu horário ${stage === '24h' ? 'é amanhã' : 'está chegando'}`,
  };
  const heading = headings[kind] || 'Atualização do agendamento';
  const detail = `${service} · ${date} às ${time}`;
  const descriptions = {
    confirmed: booking.payment_status === 'AWAITING_PAYMENT' ? 'Sua reserva foi recebida. Conclua o pagamento Pix e acompanhe a confirmação na sua conta.' : 'Seu horário está reservado. Esperamos você no salão!',
    cancelled: 'Este horário foi cancelado. Se desejar, escolha um novo horário na sua conta.',
    rescheduled: 'Confira abaixo a nova data e o novo horário do seu atendimento.',
    paid: 'O pagamento do seu atendimento foi confirmado pelo profissional.',
    rejected: 'Confira o comprovante na sua conta e fale com o profissional pelo chat.',
    reminder: 'Estamos esperando você. Se precisar falar com o profissional, use o chat ou o WhatsApp.',
  };
  return {heading, subject: `${heading} | ${brand.name}`, description: descriptions[kind] || '', detail,
    name: booking.name || '', url: siteOrigin(brand) + '/cliente',
    // Lock-screen notifications deliberately omit names, services and payment details.
    pushBody: 'Há uma atualização do seu horário. Abra sua conta para conferir.'};
}