export const adminItems = [
    { slug: 'inicio', label: 'Configuração inicial' },
    { slug: 'agendar', label: 'Agendar cliente' },
    { slug: 'dashboard', label: 'Dashboard' },
    { slug: 'agenda', label: 'Agenda' },
    { slug: 'chat', label: 'Chat' },
    { slug: 'servicos', label: 'Serviços' },
    { slug: 'portfolio', label: 'Portfólio' },
    { slug: 'financeiro', label: 'Financeiro' },
    { slug: 'configuracoes', label: 'Configurações' },
    { slug: 'perfil', label: 'Meu perfil' },
    { slug: 'usuarios', label: 'Equipe e administradores' },
    { slug: 'loja', label: 'Loja e produtos' },
    { slug: 'estoque', label: 'Estoque' },
    { slug: 'insumos', label: 'Insumos e serviços' },
    { slug: 'identidade', label: 'Apresentação' },
    { slug: 'assinatura', label: 'Meu plano' },
];
export const adminSections = new Set(adminItems.map(item => item.slug));
export const sectionTitle = (slug) => adminItems.find(item => item.slug === slug)?.label || 'Agendar cliente';
