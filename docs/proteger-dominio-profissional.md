# Bloqueio do domínio próprio no banco

A aplicação permite registrar pedidos em **Equipes e administradores** e no perfil do profissional. Somente a conta verificada do desenvolvedor tem a opção de salvar o domínio. A solicitação não altera o endereço, o DNS ou a publicação.

**Antes de publicar**, aplique a proteção abaixo no editor SQL do projeto de produção no Lovable/Supabase. As permissões legadas da tabela permitem atualizar seu próprio cadastro; esta proteção garante que a coluna de domínio também não possa ser alterada por uma conta comum diretamente no banco. Ela não muda valores existentes nem impede alterações em outros campos. O servidor continua podendo gravar o domínio após verificar a conta do desenvolvedor.

```sql
BEGIN;

CREATE OR REPLACE FUNCTION public.require_server_for_professional_domain()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.custom_domain IS NOT NULL THEN
        RAISE EXCEPTION 'Domínio próprio exige configuração pelo desenvolvedor.'
          USING ERRCODE = '42501';
      END IF;
    ELSIF NEW.custom_domain IS DISTINCT FROM OLD.custom_domain THEN
      RAISE EXCEPTION 'Domínio próprio exige configuração pelo desenvolvedor.'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS require_server_for_professional_domain ON public.professionals;
CREATE TRIGGER require_server_for_professional_domain
BEFORE INSERT OR UPDATE OF custom_domain ON public.professionals
FOR EACH ROW EXECUTE FUNCTION public.require_server_for_professional_domain();

COMMIT;
```

Consulta somente de leitura para confirmar que o gatilho está ativo:

```sql
SELECT tgname, tgenabled
FROM pg_catalog.pg_trigger
WHERE tgrelid = 'public.professionals'::regclass
  AND tgname = 'require_server_for_professional_domain';
```

O resultado esperado é uma linha com `tgenabled = 'O'`. Teste o pedido com um profissional de homologação, sem alterar a configuração de um domínio real. O pedido fica em **Equipes e administradores** mesmo quando o envio de e-mail estiver indisponível. Quando o remetente do Resend estiver configurado, a aplicação também envia o aviso para a conta do desenvolvedor.
