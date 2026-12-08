# Extras e consumo no atendimento

Em **Gestão → Agenda → Atendimento → Registrar valor final ou extra**:

- **Produto do estoque:** selecione o produto e a quantidade. O preço vem do cadastro. Ao salvar, sai do estoque e entra no total do atendimento.
- **Insumo extra:** selecione a quantidade na unidade cadastrada, como ml, g ou un. É uma baixa adicional à receita do serviço e não acrescenta cobrança por si só. Não repita material já previsto na receita.
- **Serviço avulso:** informe o nome e o valor. Fica lançado no atendimento, sem aparecer no catálogo público.

O sistema guarda o preço original. Salvar não cobra. Depois de receber, use **Marcar pago**: o caixa registra o total do atendimento, sem lançar os extras uma segunda vez. Não repita uma venda feita na Loja.

Para corrigir uma quantidade, ajuste o atendimento ainda não pago nem concluído. Remover um item de estoque devolve o saldo; só devolva fisicamente o que não foi usado. Se houve perda, registre-a no estoque. A agenda não cancela ou remarca uma reserva que ainda tenha consumo registrado, até o profissional conferir e corrigir a baixa.

Em **Financeiro → Extras e consumo**, escolha o mês para ver o consumo por item, o valor extra e os serviços avulsos por cliente. O recorte é a data do atendimento, não a data da entrada no caixa. Os extras antigos continuam identificados como registros sem baixa.

## Banco e publicação

Antes de publicar, aplique [ativar-extras-com-estoque.sql](sql/ativar-extras-com-estoque.sql) no projeto pelo fluxo de banco do Lovable. O código usa a coluna existente `bookings.attendance_pricing` e as rotinas de estoque e insumos já instaladas. A ativação cria uma rotina restrita ao servidor; não modifica registros anteriores. Sem ela, o painel avisa que a baixa integrada ainda não está ativa.

Faça uma validação em uma cópia com dados fictícios: produto sem saldo deve ser recusado sem alterar preço nem outros saldos; produto com saldo e serviço avulso devem subir o total; o insumo extra reduz apenas o estoque; a confirmação de pagamento deve lançar somente o total; o relatório mensal deve identificar o atendimento e cada item. Ao corrigir uma quantidade, verifique o estorno da diferença no estoque.
