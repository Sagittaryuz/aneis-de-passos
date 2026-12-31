# Anéis de Passos 1.5.58

Aros completos de 360° com início às 12h, centro livre de textos de metas e quatro atalhos nos cantos. Mantém as margens calibradas pelo Ativos, as pontas dos quatro botões mais arredondadas e as cores aprovadas.

No iOS 27+ com Scripting 3.2.2+, mantenha pressionado o widget → Editar Widget → Atalhos. Configure, nesta ordem: 1) Abrir App Saúde; 2) Abrir App Fitness; 3) seu atalho Sono; 4) seu atalho Metas. Para os atalhos 3 e 4, no app Atalhos crie uma ação Abrir URLs com os endereços de Scripting abaixo, respectivamente (se o nome do script tiver sido alterado, use o seu nome atual codificado):
- `scripting://run_single/An%C3%A9is%20de%20Passos?page=sleep`
- `scripting://run_single/An%C3%A9is%20de%20Passos?page=goals`

As páginas mostram o histórico semanal de sono e as metas/progresso de hoje. A lista de ações pertence à configuração do iOS e não pode ser preenchida pelo script. O centro e o restante do widget abrem o histórico semanal; em hosts antigos, mantém-se o toque de histórico sem os atalhos nativos.

O total da noite soma os blocos de sono separados por um despertar registrado no Saúde, mesmo quando ele dura mais de 90 minutos. O tempo acordado fica fora da soma. Um intervalo longo sem registro de despertar ainda separa sessões.

A volta adicional mantém a cor original de cada aro. O realce na ponta arredondada e a sombra de contato logo à frente separam as voltas. Os valores são lidos no sentido horário, de baixo para cima no lado esquerdo. O ícone fica centralizado na ponta arredondada com a mesma folga na primeira volta e nas seguintes.

Quando o valor cabe inteiro no preenchimento da volta atual, ele vem antes do ícone na ordem de leitura. Se o preenchimento for curto, o valor vem depois do ícone e segue pela faixa vizinha. O contraste acompanha a cor sob o texto em todas as voltas.

Importe ou atualize pelo GitHub no Scripting. Abra o script uma vez e permita a leitura do app Saúde. O widget médio ou maior dá mais espaço para o painel. Também funciona no pequeno.

Na tela inicial, os três anéis de hoje ocupam a maior área que cabe entre as margens medidas no widget dos Ativos. Os valores atuais acompanham a curva; o centro fica livre de textos. As metas continuam definindo o progresso dos aros e podem ser consultadas no atalho Metas. Toque no corpo dos anéis para abrir o histórico da semana no Scripting, do dia atual até domingo, com os valores de passos, calorias ativas e sono.

Os anéis, de fora para dentro, representam Passos (10.000, #F7114E), Calorias ativas (800 kcal, #A4FC00) e Sono (8h, #38E7E4). As metas de progresso são referências editáveis em activity.ts.

O iPhone fornece os valores pelo Saúde: sono, totais diários de passos e calorias estimadas: passos fora dos treinos com energia registrada (0,04 kcal por passo como referência aproximada) mais a energia ativa dos treinos do dia. Sem treinos registrados no Saúde, entram apenas os passos. Quando não há energia disponível para um treino, não inventamos uma medição. O resultado não inclui calorias de repouso e pode diferir do Fitness. O total diário soma as sessões de sono que terminaram na data, incluindo cochilos. Contam apenas os intervalos dormidos, sem duplicar registros sobrepostos nem contar tempo na cama ou acordado. Abra a nova versão uma vez para liberar Energia Ativa, Treinos e Sono no app Saúde. Um traço indica ausência de leitura, não zero. Toque no widget para abrir o script e conferir as permissões. O widget solicita novas leituras ao iOS em 15 minutos (10 se faltar leitura), com pedido adicional na virada do dia. O sistema decide a hora real. A última leitura válida de cada métrica do dia é guardada por até oito dias no Keychain privado, sem sincronizar nem enviar dados. Se o Saúde não responder temporariamente, o widget usa os valores guardados da mesma data. Nunca carrega valores de ontem como se fossem de hoje.

O enquadramento de conteúdo segue as mesmas margens do Ativos, com folga vertical ajustada pela comparação no iPhone e faixa lateral central ajustada ao tamanho. O fundo reutiliza apenas o PNG do widget Ativos (Popular Scripting), sem conexão com fontes financeiras.
