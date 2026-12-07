# Anéis de Passos 1.1.4

Importe ou atualize pelo GitHub no Scripting. Abra o script uma vez e permita a leitura do app Saúde. O widget médio ou maior dá mais espaço para o painel. Também funciona no pequeno.

A faixa superior mostra domingo a sábado da semana atual, com o dia de hoje em destaque. Arcos: movimento (530 kcal ativas), exercício (90 min) e horas em pé (6 h). A contagem de passos do dia aparece à parte. As metas vêm da referência de design e não representam orientação médica; ajuste em activity.ts.

Os valores são lidos do iPhone, nunca fixados na imagem de referência. O resumo diário do Fitness fornece energia ativa, exercício e horas em pé. Quando o resumo não está disponível, energia e exercício tentam as respectivas estatísticas do Saúde, inclusive para dias anteriores da semana; as horas em pé tentam também os registros horários do Apple Watch, sem contar duplicatas. O widget não pode abrir a autorização do iOS em segundo plano: toque no widget para executar o script em primeiro plano. Um traço representa ausência de leitura, e um zero significa que a fonte devolveu zero. O código busca somente a semana civil e os totais de hoje, sem guardar ou enviar os dados. Atualizações são solicitadas ao iOS; o sistema pode atrasá-las.

O fundo reutiliza apenas o PNG do widget Ativos (Popular Scripting), sem conexão com fontes financeiras.
