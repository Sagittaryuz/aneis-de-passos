# Anéis de Passos 1.0.0

Importe o projeto pelo GitHub no Scripting. Execute uma vez no app e permita a leitura no iOS de Passos, Energia Ativa e Minutos de Exercício. Adicione o widget pequeno ou médio do Scripting e selecione Anéis de Passos.

Passos no anel externo, calorias ativas no intermediário e exercício no interno. As metas iniciais, apenas visuais, são 8.000 passos, 360 kcal ativas e 30 minutos. Ajuste em activity.ts, em goal. As calorias são de movimento e não incluem metabolismo basal nem consumo alimentar.

O script consulta somente os totais de hoje no Saúde, em horário local, sem salvar ou transmitir os dados. Um traço distingue leitura indisponível de zero confirmado. A atualização é solicitada ao iOS (20 min, ou 15 min se faltar leitura, e na mudança de data); o sistema decide quando executá-la. Compatibilidade do HealthKit, Scripting Pro e permissões dependem do aparelho. Não promete atualização em tempo real.
