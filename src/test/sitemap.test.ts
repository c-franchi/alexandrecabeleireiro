import { describe, expect, it } from 'vitest';
import { createRootRoute, createRoute, createRouter, createMemoryHistory } from '@tanstack/react-router';
import { sitemapStaticPaths, sitemapXML } from '@/lib/sitemap';

describe('Sitemap public inventory', () => {
  it('includes public pages while excluding private subtrees, account flows and parameterized pages', () => {
    const root = createRootRoute({ staticData: { sitemap: false } });
    const publicPages = ['/', '/agendar', '/loja', '/politica-de-privacidade', '/termos-de-servico'].map(path =>
      createRoute({ getParentRoute: () => root, path, staticData: { sitemap: true } }),
    );
    const admin = createRoute({ getParentRoute: () => root, path: '/admin', staticData: { sitemap: 'exclude-subtree' } });
    const child = createRoute({ getParentRoute: () => admin, path: '/agenda', staticData: { sitemap: true } });
    const excluded = ['/cliente', '/auth', '/minha-agenda', '/api/public/manifest'].map(path =>
      createRoute({ getParentRoute: () => root, path, staticData: { sitemap: false } }),
    );
    const dynamic = createRoute({ getParentRoute: () => root, path: '/profissional/$slug', staticData: { sitemap: true } });
    const router = createRouter({
      routeTree: root.addChildren([...publicPages, admin.addChildren([child]), ...excluded, dynamic]),
      history: createMemoryHistory({ initialEntries: ['/'] }),
    });
    expect(sitemapStaticPaths(router)).toEqual(['/', '/agendar', '/loja', '/politica-de-privacidade', '/termos-de-servico']);
  });

  it('uses the production origin, removes duplicate entries and omits invented modification dates', () => {
    const xml = sitemapXML('https://alexandrecabeleireiro.com.br', [{ path: '/' }, { path: '/agendar' }, { path: '/' }]);
    const parsed = new DOMParser().parseFromString(xml, 'application/xml');
    expect([...parsed.querySelectorAll('loc')].map(node => node.textContent)).toEqual([
      'https://alexandrecabeleireiro.com.br/',
      'https://alexandrecabeleireiro.com.br/agendar',
    ]);
    expect(parsed.querySelector('lastmod')).toBeNull();
    expect(parsed.querySelector('parsererror')).toBeNull();
  });

  it.each(['//other.example/path', '/cliente?token=secret', '/a#section', '/%ZZ', '/a\\b'])('rejects unsafe path %s', path => {
    expect(() => sitemapXML('https://alexandrecabeleireiro.com.br', [{ path }])).toThrow('Invalid sitemap path');
  });
});