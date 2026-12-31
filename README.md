# Anéis de Passos 1.5.55

Margens verticais recalibradas pela captura real do iPhone: +4 px no topo e +2 px na base, proporcionais ao tamanho do widget. Geometria, cores e atalhos preservados.

Dois atalhos de sistema (iOS 27+ e Scripting 3.2.2+): Saúde no canto esquerdo em vermelho e Fitness no direito em verde, ambos com preenchimento sólido, arestas curvas e pontas arredondadas. O corpo do widget mantém o histórico semanal. Na tela inicial, mantenha pressionado o widget → Editar Widget → Atalhos; adicione Abrir App Saúde como primeiro item e Abrir App Fitness como segundo item. A lista pertence à configuração do iOS e não pode ser preenchida pelo script. Em versões anteriores do Scripting, o layout e o toque no histórico permanecem como antes.

As pontas inferiores de cada aro acompanham a base da meta correspondente, com a folga do texto ajustada à abertura.

O total da noite soma os blocos de sono separados por um despertar registrado no Saúde, mesmo quando ele dura mais de 90 minutos. O tempo acordado fica fora da soma. Um intervalo longo sem registro de despertar ainda separa sessões.

A volta adicional mantém a cor original de cada aro. O realce na ponta arredondada e a sombra de contato logo à frente separam as voltas. Os valores são lidos no sentido horário, de baixo para cima no lado esquerdo. O ícone fica centralizado na ponta arredondada com a mesma folga na primeira volta e nas seguintes.

Quando o valor cabe inteiro no preenchimento da volta atual, ele vem antes do ícone na ordem de leitura. Se o preenchimento for curto, o valor vem depois do ícone e segue pela faixa vizinha. O contraste acompanha a cor sob o texto em todas as voltas.

Importe ou atualize pelo GitHub no Scripting. Abra o script uma vez e permita a leitura do app Saúde. O widget médio ou maior dá mais espaço para o painel. Também funciona no pequeno.

Na tela inicial, os três anéis de hoje ocupam a maior área que cabe entre as margens medidas no widget dos Ativos. Os valores acompanham a curva e as metas aparecem na abertura inferior. Toque no corpo dos anéis para abrir o histórico da semana no Scripting, do dia atual até domingo, com os valores de passos, calorias ativas e sono.

Os anéis, de fora para dentro, representam Passos (10.000, #F7114E), Calorias ativas (800 kcal, #A4FC00) e Sono (8h, #38E7E4). As metas são referências visuais editáveis em activity.ts.

O iPhone fornece os valores pelo Saúde: sono, totais diários de passos e calorias estimadas: passos fora dos treinos com energia registrada (0,04 kcal por passo como referência aproximada) mais a energia ativa dos treinos do dia. Sem treinos registrados no Saúde, entram apenas os passos. Quando não há energia disponível para um treino, não inventamos uma medição. O resultado não inclui calorias de repouso e pode diferir do Fitness. O total diário soma as sessões de sono que terminaram na data, incluindo cochilos. Contam apenas os intervalos dormidos, sem duplicar registros sobrepostos nem contar tempo na cama ou acordado. Abra a nova versão uma vez para liberar Energia Ativa, Treinos e Sono no app Saúde. Um traço indica ausência de leitura, não zero. Toque no widget para abrir o script e conferir as permissões. O widget solicita novas leituras ao iOS em 15 minutos (10 se faltar leitura), com pedido adicional na virada do dia. O sistema decide a hora real. A última leitura válida de cada métrica do dia é guardada por até oito dias no Keychain privado, sem sincronizar nem enviar dados. Se o Saúde não responder temporariamente, o widget usa os valores guardados da mesma data. Nunca carrega valores de ontem como se fossem de hoje.

O enquadramento de conteúdo segue as mesmas margens do Ativos, com folga vertical ajustada pela comparação no iPhone e faixa lateral central ajustada ao tamanho. O fundo reutiliza apenas o PNG do widget Ativos (Popular Scripting), sem conexão com fontes financeiras.
