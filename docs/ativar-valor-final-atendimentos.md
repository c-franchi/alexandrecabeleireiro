# Valor final e extras dos atendimentos

A gestão exibe **Agenda → dia → atendimento → Registrar valor final ou extra** para
reservas de pagamento no salão ainda pendentes. Salvar o valor não cobra nem confirma
pagamento. Combine o valor antes de executar o serviço ou acrescentar um extra.
Depois de receber, use **Marcar pago**. O preço original fica visível junto ao valor final.

Serviços de preço variável ficam com **A combinar** quando não há valor inicial e
**A partir de** quando há um valor inicial. Nos dois casos, não há Pix adiantado.
O extra lançado na agenda é um valor do atendimento, não uma baixa de estoque.
Se fizer uma venda separada na Loja, não lance o mesmo valor na agenda.

## Ativação do banco no Lovable

Em uma alteração de schema gerenciada pelo Lovable, adicione a coluna abaixo à
tabela existente, sem preencher registros antigos, mudar permissões ou alterar
regras de pagamento. A coluna é nula para reservas que ainda não têm valor final
registrado. A origem dos valores de reservas antigas que já foram editadas não pode
ser reconstruída. Sem a coluna, a agenda mantém o antigo fluxo de valor combinado,
sem habilitar o novo formulário de extras.

```sql
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS attendance_pricing jsonb;
```

Sincronize a revisão do Git na prévia. Teste com dados fictícios em ambiente de
teste: corte de R$ 45 + extra de R$ 20 deve mostrar reserva de R$ 45, total de R$ 65
e status pendente até a confirmação. Teste também um serviço a combinar e outro
com preço inicial, e confira que Pix e pagamentos confirmados não são editáveis.
Confirme com o titular antes de publicar. Não execute pagamentos ou marcações de
teste na instalação de produção.
