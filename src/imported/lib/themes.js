export const themeIds = ['barber', 'estetica', 'saude', 'petshop', 'geral'];
export const themes = {
    barber: { name: 'Barbearia', description: 'Grafite e cobre · estilo urbano', hero: '/__l5e/assets-v1/e5001b53-ad88-4c85-8014-5d5ad998b333/hero-barber.jpg', samples: [
        { name: 'Corte masculino', description: 'Corte na tesoura ou máquina com acabamento.', duration_min: 30, price_cents: 4500, icon: 'scissors' },
        { name: 'Barba completa', description: 'Modelagem com toalha quente e navalha.', duration_min: 30, price_cents: 3500, icon: 'beard' },
        { name: 'Corte + barba', description: 'Combo completo de corte e barba.', duration_min: 60, price_cents: 7000, icon: 'scissors' },
        { name: 'Pigmentação', description: 'Disfarce de falhas na barba ou cabelo.', duration_min: 30, price_cents: 3000, icon: 'color' },
        { name: 'Sobrancelha', description: 'Limpeza e alinhamento na navalha.', duration_min: 15, price_cents: 1500, icon: 'eyebrow' },
    ] },
    estetica: { name: 'Estética', description: 'Marfim e rosé · tons suaves', hero: '/__l5e/assets-v1/26c76226-72a0-4681-a4b0-d1c354cdfc8f/hero-estetica.jpg', samples: [
        { name: 'Limpeza de pele', description: 'Higienização profunda, extração e hidratação.', duration_min: 60, price_cents: 15000, icon: 'care' },
        { name: 'Design de sobrancelhas', description: 'Mapeamento e modelagem personalizada.', duration_min: 30, price_cents: 5000, icon: 'eyebrow' },
        { name: 'Drenagem linfática', description: 'Massagem para reduzir inchaço e retenção.', duration_min: 60, price_cents: 12000, icon: 'sparkles' },
        { name: 'Micropigmentação', description: 'Técnica fio a fio; valor após avaliação.', duration_min: 120, price_cents: 0, price_variable: true, icon: 'micropigmentation' },
        { name: 'Peeling facial', description: 'Renovação celular para uniformizar a pele.', duration_min: 45, price_cents: 18000, icon: 'care' },
    ] },
    saude: { name: 'Pilates & Saúde', description: 'Verde sálvia · visual natural', hero: '/__l5e/assets-v1/94fb7648-238c-40dd-b60f-539d454380d1/hero-pilates.jpg', samples: [
        { name: 'Consulta inicial', description: 'Avaliação completa e plano de cuidado.', duration_min: 60, price_cents: 20000, icon: 'care' },
        { name: 'Retorno', description: 'Acompanhamento da evolução do tratamento.', duration_min: 30, price_cents: 12000, icon: 'care' },
        { name: 'Pilates individual', description: 'Sessão individual no aparelho com instrutor.', duration_min: 60, price_cents: 12000, icon: 'sparkles' },
        { name: 'Sessão de fisioterapia', description: 'Atendimento individual com exercícios orientados.', duration_min: 45, price_cents: 15000, icon: 'sparkles' },
        { name: 'Avaliação nutricional', description: 'Bioimpedância e orientação alimentar.', duration_min: 60, price_cents: 18000, icon: 'care' },
        { name: 'Teleconsulta', description: 'Atendimento online por vídeo.', duration_min: 30, price_cents: 10000, icon: 'sparkles' },
    ] },
    petshop: { name: 'Banho e tosa', description: 'Azul profundo · visual acolhedor', hero: '/__l5e/assets-v1/68268fb0-ce16-4c10-ba9c-e479b2de8bfc/hero-pet.jpg', samples: [
        { name: 'Banho', description: 'Banho com shampoo neutro, secagem e perfume.', duration_min: 60, price_cents: 6000, icon: 'waves' },
        { name: 'Banho e tosa', description: 'Banho completo com tosa higiênica ou na máquina.', duration_min: 90, price_cents: 9000, icon: 'scissors' },
        { name: 'Tosa na tesoura', description: 'Tosa estilizada conforme a raça; valor após avaliação.', duration_min: 120, price_cents: 0, price_variable: true, icon: 'scissors' },
        { name: 'Hidratação de pelos', description: 'Tratamento para pelos macios e brilhantes.', duration_min: 30, price_cents: 3500, icon: 'care' },
        { name: 'Corte de unhas', description: 'Corte e lixamento das unhas com segurança.', duration_min: 15, price_cents: 2000, icon: 'sparkles' },
        { name: 'Consulta veterinária', description: 'Avaliação clínica do seu pet.', duration_min: 30, price_cents: 15000, icon: 'care' },
    ] },
    geral: { name: 'Geral', description: 'Vibrante e moderno', hero: '/__l5e/assets-v1/26977a49-f57b-45ea-aaa7-343391f79f78/hero-geral.jpg', samples: [
        { name: 'Serviço Básico', description: 'Atendimento essencial e rápido.', duration_min: 30, price_cents: 5000, icon: 'sparkles' },
        { name: 'Atendimento Completo', description: 'Atendimento detalhado com finalização.', duration_min: 60, price_cents: 12000, icon: 'care' },
        { name: 'Consultoria', description: 'Orientação personalizada para o seu caso.', duration_min: 45, price_cents: 9000, icon: 'sparkles' },
        { name: 'Procedimento Especial', description: 'Valor definido após avaliação.', duration_min: 90, price_cents: 0, price_variable: true, icon: 'care' },
    ] },
};
export const isTheme = (value) => themeIds.includes(value);
export const themeFor = (brand) => isTheme(brand?.theme) ? brand.theme : 'barber';
export const heroFor = (brand) => brand?.heroImage || themes[themeFor(brand)].hero;
