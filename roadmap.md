# Repository import
- [x] Update portfolio categories to service selection with an optional custom category; verified both choices in signed-in controls with a temporary account, without saving photos.
- [x] Replace the main photo with the supplied portrait and improve footer layout/social icons on desktop and mobile; only WhatsApp is visible because Instagram/Facebook links are not available yet.
- [x] Inspect service processing intervals: supported in Serviços → Editar → Períodos de espera, but all nine active services currently have no free intervals; booking rules unchanged and five existing tests passed.
- [x] Move the square logo to the footer, restore coloring service illustrations and verify plan request behavior.
- [x] Configure Alexandre Cabeleireiro identity, supplied logos, nine services and opening hours.
- [x] Restrict plan changes to the verified platform account and verify client denial through the signed-in UI, API and direct data writes.
- [x] Grant platform manager access and provision the client account by secure invitation.
- [ ] Client completes the invitation and chooses a password — awaiting alexmouramark03@gmail.com; management activates only after email confirmation.
- [x] Add isolated interactive management demos with niche data and verify local-only edits.
- [x] Personalize home-screen installation identity and icons by demo theme and client brand; verify manifests and assets (device installation requires publication).
- [x] Reposition the demo notice and improve mobile theme contrast; verify the simulated booking on phones.
- [x] Preserve original public pages, branding, images and navigation.
- [x] Move booking, customer and management data connections to Lovable Cloud.
- [x] Preserve production services and document external setup blockers.
- [x] Make `agenda` the initial plan for every fresh installation; verify code, database default and out-of-plan write rejection.
- [x] Verify desktop, phone, login and a signed-in booking create/read flow and manager service/schedule writes.
- [x] Prepare branded confirmations, booking changes, chat alerts and reminders by email and push; verify 46 tests, signed-in booking/create/read/reschedule/cancel, email layouts and preview push guard with fictitious data, then remove test rows.
- [x] Configure the authenticated reminder callback every 15 minutes; its updated handler becomes live on publication.
- [x] Configure contato@alexandrecabeleireiro.com.br as the operational sender and Alexandrecabeleireirosite@gmail.com for professional alerts and replies; confirm saved settings.
- [x] Verify real email delivery after domain verification — the alert job sent through Resend with status SENT (provider id 01a223ec) to Alexandrecabeleireirosite@gmail.com, no provider error; test entry deleted and all test data back to zero. Push still needs each device to allow notifications on the published site.
- [x] Confirm this client's contracted plan — the platform owner chose to keep Premium for Alexandre Cabeleireiro on 2026-11-28 (all modules open); the fresh-installation default stays agenda.
- [ ] Publish so the live site carries the latest changes — the live build still lacks the 26-years text and the branded email/reminder handler.
- [ ] Customize account-verification and password-reset emails — no Lovable email domain is configured yet, so these still come from the default sender; the project's own domain is available if the client wants branded account emails.
- [x] Independent professionals: own page (subdomain or own domain), services, hours, agenda and clients, managed from Equipe; none active yet. Verified public page and per-professional availability with a temporary test record (removed).
- [ ] Connect each new professional's subdomain in the project's domain settings when one is activated — waits on the first real professional.

- [x] Correct approved missing sitemap finding: router-derived inventory of five public pages, preserved crawler rules and sitemap reference; XML and all included pages returned HTTP 200, eight focused tests passed; no publication.

- [x] Adjust mobile photo/text placement and dark overlay; replace favicon and installation icons; verify 360/393px and desktop, manifest/icon dimensions and 1200×630 WhatsApp thumbnail (78 KB); 23 tests passed, no publication.

- [x] Replace generic examples with generated high-quality haircut/blowout/highlights photos and match beard/waves/care/beauty thumbnails to existing white illustrations; all seven assets inspected, public examples verified on phone/desktop, 17 existing tests passed; service data unchanged, no publication.

- [x] Exemplos de serviços viram carrossel com cinco fotos (corte masculino, corte e escova, luzes, escova, progressiva); verificado no celular, no computador e na demonstração; 64 testes passaram, sem publicação.
- [x] Calendário mais rápido, Sair confiável no celular, cartão de avaliação Google após atendimento (link real pendente).
- [x] Exigir nome e telefone com DDD no primeiro acesso real; bloquear operações até salvar, preservar demonstrações e recuperação de senha; testado no celular com conta fictícia, perfil de teste removido e 69 testes aprovados; sem publicação.
- [x] Ajustar logo dos emails operacionais para PNG com fundo uniforme, maior e centralizada; confirmar destinatário original do convite administrativo.
