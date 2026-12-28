# Ruthe Cristina - Lash Design

Criar o site "Ruthe Cristina — Lash Design" usando como base o documento mestre anexado (A1 mestre Ruthe.pdf): escopo, regras de negócio RN01–RN08, LGPD, banco de dados, identidade visual (creme e dourado) e rotas (/, /agendar, /minha-conta, /admin). O logo anexado (Ruthe Cristina Studio — Lash Designer, dourado) é a marca oficial. Os cards anexados dos serviços podem ser usados como imagens no catálogo/galeria.

Catálogo de serviços (preços, tempos e descrições devem ser editáveis no /admin para mudar os preços se necessário). Na agenda, usar o tempo maior quando houver divergência:
- Capping Egípcio 6D (preto/marrom): aplicação R$ 200, agenda 3h30 (exibir 2h30 a 3h30), retenção até 40 dias, sem manutenção.
- Brasileiro 6D: aplicação R$ 160 / 2h; manutenção R$ 120 / 1h30; retenção até 28 dias.
- Volume Brasileiro (preto/marrom): aplicação R$ 140 / 2h; manutenção R$ 100 / 1h30; retenção até 28 dias.
- Efeito Egípcio (preto/marrom): aplicação R$ 140 / 2h; manutenção R$ 100 / 1h30; retenção até 28 dias. Usar a descrição do card (alongamento com efeito arqueado, olhar sensual, elegante e marcante).
- Efeito Sirena (preto/marrom): aplicação R$ 140 / 2h; manutenção R$ 100 / 1h30; retenção até 28 dias.
- Efeito Fox: aplicação R$ 160 / 2h; manutenção R$ 110 / 1h30 (editável no /admin).
- Lash Lifting: R$ 140 / 2h; sem manutenção, duração de 40 a 60 dias. Spa Labial de brinde: entra automaticamente no agendamento como brinde incluso, sem somar tempo extra (já contemplado dentro das 2h do Lash Lifting).
- Spa dos Lábios: R$ 30 / 30 min; sempre que houver necessidade (lábios ressecados).
- Remoção Química: R$ 40 / 30 min.

Horário de atendimento: de terça a sábado das 8 horas até 21 horas. Fuso America/Sao_Paulo. Impedir agendamentos sobrepostos.

Sinal de 25% para confirmar o horário (taxa para cobrir faltas e desistências):
- Pagamento por Pix manual. Ao finalizar o agendamento, exibir o valor exato do sinal (25%), a chave Pix CNPJ 60.650.486/0001-35 (com botão "Copiar chave", editável no /admin) e o botão para enviar o comprovante no WhatsApp (62) 98113-5815.
- O agendamento fica como pendente até a Ruthe clicar em "Confirmar" no /admin.
- Prazo para pagar: 2 horas. Se passar de 2 horas sem confirmação no painel, o horário volta a ficar disponível automaticamente.
- O valor do sinal é descontado do total no dia do atendimento (a cliente paga os 75% restantes no estúdio).
- Se cancelar ou reagendar com mais de 24h de antecedência, o sinal não é estornado, mas pode ser usado como crédito para remarcar 1 única vez (em até 30 dias). Com menos de 24h ou falta, o sinal não é reembolsado.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/e660c696-6a6e-4bb3-a589-add116f0a278).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
