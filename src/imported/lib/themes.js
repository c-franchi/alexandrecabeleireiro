export const themeIds = ['barber', 'estetica', 'saude', 'petshop', 'geral'];
export const themes = {
    barber: { name: 'Barbearia', description: 'Grafite e cobre · estilo urbano', hero: '/assets/template/hero-barber-v2.webp', samples: [
        { name: 'Corte masculino', description: 'Corte na tesoura ou máquina com acabamento.', duration_min: 30, price_cents: 4500, icon: 'scissors' },
        { name: 'Barba completa', description: 'Modelagem com toalha quente e navalha.', duration_min: 30, price_cents: 3500, icon: 'beard' },
        { name: 'Corte + barba', description: 'Combo completo de corte e barba.', duration_min: 60, price_cents: 7000, icon: 'scissors' },
        { name: 'Pigmentação', description: 'Disfarce de falhas na barba ou cabelo.', duration_min: 30, price_cents: 3000, icon: 'color' },
        { name: 'Sobrancelha', description: 'Limpeza e alinhamento na navalha.', duration_min: 15, price_cents: 1500, icon: 'eyebrow' },
    ] },
    estetica: { name: 'Estética', description: 'Marfim e rosé · tons suaves', hero: '/assets/template/hero-estetica.webp', samples: [
        { name: 'Limpeza de pele', description: 'Higienização profunda, extração e hidratação.', duration_min: 60, price_cents: 15000, icon: 'care' },
        { name: 'Design de sobrancelhas', description: 'Mapeamento e modelagem personalizada.', duration_min: 30, price_cents: 5000, icon: 'eyebrow' },
        { name: 'Drenagem linfática', description: 'Massagem para reduzir inchaço e retenção.', duration_min: 60, price_cents: 12000, icon: 'sparkles' },
        { name: 'Micropigmentação', description: 'Técnica fio a fio; valor após avaliação.', duration_min: 120, price_cents: 0, price_variable: true, icon: 'micropigmentation' },
        { name: 'Peeling facial', description: 'Renovação celular para uniformizar a pele.', duration_min: 45, price_cents: 18000, icon: 'care' },
    ] },
    saude: { name: 'Pilates & Saúde', description: 'Verde sálvia · visual natural', hero: '/assets/template/hero-pilates-v2.webp', samples: [
        { name: 'Consulta inicial', description: 'Avaliação completa e plano de cuidado.', duration_min: 60, price_cents: 20000, icon: 'care' },
        { name: 'Retorno', description: 'Acompanhamento da evolução do tratamento.', duration_min: 30, price_cents: 12000, icon: 'care' },
        { name: 'Pilates individual', description: 'Sessão individual no aparelho com instrutor.', duration_min: 60, price_cents: 12000, icon: 'sparkles' },
        { name: 'Sessão de fisioterapia', description: 'Atendimento individual com exercícios orientados.', duration_min: 45, price_cents: 15000, icon: 'sparkles' },
        { name: 'Avaliação nutricional', description: 'Bioimpedância e orientação alimentar.', duration_min: 60, price_cents: 18000, icon: 'care' },
        { name: 'Teleconsulta', description: 'Atendimento online por vídeo.', duration_min: 30, price_cents: 10000, icon: 'sparkles' },
    ] },
    petshop: { name: 'Banho e tosa', description: 'Azul profundo · visual acolhedor', hero: '/assets/template/hero-pet-v2.webp', samples: [
        { name: 'Banho', description: 'Banho com shampoo neutro, secagem e perfume.', duration_min: 60, price_cents: 6000, icon: 'waves' },
        { name: 'Banho e tosa', description: 'Banho completo com tosa higiênica ou na máquina.', duration_min: 90, price_cents: 9000, icon: 'scissors' },
        { name: 'Tosa na tesoura', description: 'Tosa estilizada conforme a raça; valor após avaliação.', duration_min: 120, price_cents: 0, price_variable: true, icon: 'scissors' },
        { name: 'Hidratação de pelos', description: 'Tratamento para pelos macios e brilhantes.', duration_min: 30, price_cents: 3500, icon: 'care' },
        { name: 'Corte de unhas', description: 'Corte e lixamento das unhas com segurança.', duration_min: 15, price_cents: 2000, icon: 'sparkles' },
        { name: 'Consulta veterinária', description: 'Avaliação clínica do seu pet.', duration_min: 30, price_cents: 15000, icon: 'care' },
    ] },
    geral: { name: 'Geral', description: 'Vibrante e moderno', hero: '/assets/template/hero-geral.webp', samples: [
        { name: 'Serviço Básico', description: 'Atendimento essencial e rápido.', duration_min: 30, price_cents: 5000, icon: 'sparkles' },
        { name: 'Atendimento Completo', description: 'Atendimento detalhado com finalização.', duration_min: 60, price_cents: 12000, icon: 'care' },
        { name: 'Consultoria', description: 'Orientação personalizada para o seu caso.', duration_min: 45, price_cents: 9000, icon: 'sparkles' },
        { name: 'Procedimento Especial', description: 'Valor definido após avaliação.', duration_min: 90, price_cents: 0, price_variable: true, icon: 'care' },
    ] },
};
export const isTheme = (value) => themeIds.includes(value);
export const themeFor = (brand) => isTheme(brand?.theme) ? brand.theme : 'barber';
export const heroFor = (brand) => brand?.heroImage || themes[themeFor(brand)].hero;
