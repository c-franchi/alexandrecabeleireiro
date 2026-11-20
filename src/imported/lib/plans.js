export const moduleLabels = { agenda: 'Agenda e clientes', chat: 'Conversas', portfolio: 'Portfólio', financeiro: 'Gestão financeira', loja: 'Loja e vendas', estoque: 'Estoque de produtos', insumos: 'Insumos e custos por serviço' };
export const planIds = ['agenda', 'gestao', 'premium'];
export const plans = {
    agenda: { name: 'Agenda', modules: ['agenda', 'chat', 'portfolio'] },
    gestao: { name: 'Gestão e Vendas', modules: ['agenda', 'chat', 'portfolio', 'financeiro', 'loja', 'estoque'] },
    premium: { name: 'Premium', modules: ['agenda', 'chat', 'portfolio', 'financeiro', 'loja', 'estoque', 'insumos'] },
};
export function isPlan(value) { return planIds.includes(value); }
export const sectionModules = { agendar: 'agenda', dashboard: 'agenda', agenda: 'agenda', servicos: 'agenda', chat: 'chat', portfolio: 'portfolio', financeiro: 'financeiro', loja: 'loja', estoque: 'estoque', insumos: 'insumos' };
export function canUse(plan, module) { return plans[plan].modules.includes(module); }
export function canOpenSection(plan, section) { return !sectionModules[section] || canUse(plan, sectionModules[section]); }
export function apiModule(path) {
    if (/^\/api\/admin\/supplies(?:\/|$)/.test(path))
        return 'insumos';
    if (/^\/api\/admin\/inventory(?:\/|$)/.test(path))
        return 'estoque';
    if (/^\/api\/admin\/finance(?:\/|$)/.test(path))
        return 'financeiro';
    if (/^\/api\/(?:admin\/store|store|products|cliente\/orders)(?:\/|$)/.test(path))
        return 'loja';
    if (/^\/api\/(?:admin\/chat|chat)(?:\/|$)/.test(path))
        return 'chat';
    if (/^\/api\/(?:admin\/portfolio|portfolio)(?:\/|$)/.test(path))
        return 'portfolio';
    return null;
}
