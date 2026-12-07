# Anéis de Passos 1.5.4

Importe ou atualize pelo GitHub no Scripting. Abra o script uma vez e permita a leitura do app Saúde. O widget médio ou maior dá mais espaço para o painel. Também funciona no pequeno.

A faixa superior mostra domingo a sábado da semana atual. Os três anéis grandes têm suas cápsulas abaixo: Sono (8h, #F7114E), Passos (10.000, #A4FC00) e Calorias ativas (800 kcal, #38E7E4), de fora para dentro. Todo o texto visível está em caixa alta. Apenas os títulos em negrito ficam nas cápsulas coloridas. Os valores abaixo usam a cor correspondente. As metas são referências visuais editáveis em activity.ts, não orientação médica.

O iPhone fornece os valores pelo Saúde: sono, totais diários de passos e calorias estimadas: passos fora dos treinos com energia registrada (0,04 kcal por passo como referência aproximada) mais a energia ativa dos treinos do dia. Sem treinos registrados no Saúde, entram apenas os passos. Quando não há energia disponível para um treino, não inventamos uma medição. O resultado não inclui calorias de repouso e pode diferir do Fitness. A sessão principal de sono aparece na data em que terminou. Contam apenas os intervalos dormidos, sem duplicar registros sobrepostos nem contar tempo na cama ou acordado. Abra a nova versão uma vez para liberar Energia Ativa, Treinos e Sono no app Saúde. Um traço indica ausência de leitura, não zero. Toque no widget para abrir o script e conferir as permissões. Os dados não são guardados nem enviados.

O enquadramento de conteúdo segue as mesmas margens do Ativos, com 8 pt na vertical e faixa central ajustada ao tamanho. O fundo reutiliza apenas o PNG do widget Ativos (Popular Scripting), sem conexão com fontes financeiras.
