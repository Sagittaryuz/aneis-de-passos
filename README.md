# Anéis de Passos 1.5.46

O total da noite soma os blocos de sono separados por um despertar registrado no Saúde, mesmo quando ele dura mais de 90 minutos. O tempo acordado fica fora da soma. Um intervalo longo sem registro de despertar ainda separa sessões.

A volta adicional mantém a cor original de cada aro. O realce na ponta arredondada e a sombra de contato logo à frente separam as voltas. Em todos os anéis, o ícone fica no centro da ponta arredondada e vem antes do valor no sentido de leitura. A folga é a mesma na primeira volta e nas seguintes, com o ícone e o valor dentro da faixa do aro.

Em todos os anéis, o valor fica no trecho preenchido da volta atual sempre que couber por inteiro. Quando o preenchimento é curto, o valor ocupa a faixa vizinha. O ícone permanece na ponta e vem primeiro na leitura. O contraste segue a cor sob o texto em todas as voltas.

Importe ou atualize pelo GitHub no Scripting. Abra o script uma vez e permita a leitura do app Saúde. O widget médio ou maior dá mais espaço para o painel. Também funciona no pequeno.

Na tela inicial, o widget mostra os três anéis de hoje e usa o maior diâmetro que cabe entre as margens. Os valores acompanham a curva e as metas aparecem na abertura inferior. Toque em qualquer ponto do widget para abrir o histórico da semana no Scripting, do dia atual até domingo, com os valores de passos, calorias ativas e sono.

Os anéis, de fora para dentro, representam Passos (10.000, #F7114E), Calorias ativas (800 kcal, #A4FC00) e Sono (8h, #38E7E4). As metas são referências visuais editáveis em activity.ts.

O iPhone fornece os valores pelo Saúde: sono, totais diários de passos e calorias estimadas: passos fora dos treinos com energia registrada (0,04 kcal por passo como referência aproximada) mais a energia ativa dos treinos do dia. Sem treinos registrados no Saúde, entram apenas os passos. Quando não há energia disponível para um treino, não inventamos uma medição. O resultado não inclui calorias de repouso e pode diferir do Fitness. O total diário soma as sessões de sono que terminaram na data, incluindo cochilos. Contam apenas os intervalos dormidos, sem duplicar registros sobrepostos nem contar tempo na cama ou acordado. Abra a nova versão uma vez para liberar Energia Ativa, Treinos e Sono no app Saúde. Um traço indica ausência de leitura, não zero. Toque no widget para abrir o script e conferir as permissões. O widget solicita novas leituras ao iOS em 15 minutos (10 se faltar leitura), com pedido adicional na virada do dia. O sistema decide a hora real. A última leitura válida de cada métrica do dia é guardada por até oito dias no Keychain privado, sem sincronizar nem enviar dados. Se o Saúde não responder temporariamente, o widget usa os valores guardados da mesma data. Nunca carrega valores de ontem como se fossem de hoje.

O enquadramento de conteúdo segue as mesmas margens do Ativos, com folga vertical ajustada pela comparação no iPhone e faixa lateral central ajustada ao tamanho. O fundo reutiliza apenas o PNG do widget Ativos (Popular Scripting), sem conexão com fontes financeiras.
