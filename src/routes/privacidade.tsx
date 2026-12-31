import { createFileRoute, Link } from "@tanstack/react-router";

import { PageShell } from "@/components/PageShell";
import { linkWhatsApp, STUDIO } from "@/lib/studio";

export const Route = createFileRoute("/privacidade")({
  head: () => ({
    meta: [
      { title: "Privacidade e proteção de dados (LGPD) | Ruthe Cristina — Lash Design" },
      {
        name: "description",
        content:
          "Como Ruthe Cristina — Lash Design coleta, usa e protege os seus dados pessoais e de saúde, conforme a LGPD.",
      },
      {
        property: "og:title",
        content: "Privacidade e proteção de dados | Ruthe Cristina — Lash Design",
      },
      {
        property: "og:description",
        content: "Como seus dados são coletados, usados e protegidos, conforme a LGPD.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Privacidade,
});

function Privacidade() {
  return (
    <PageShell>
      <article className="mx-auto max-w-3xl space-y-8 px-4 py-12 text-sm leading-relaxed text-foreground/85 sm:px-6 sm:text-base">
        <header>
          <h1 className="text-4xl font-medium text-primary sm:text-5xl">
            Privacidade e proteção de dados
          </h1>
          <div className="mt-4 h-px w-24 bg-gold" />
          <p className="mt-4">
            Este site pertence a {STUDIO.marca}, em {STUDIO.bairro}. Aqui explicamos quais dados
            coletamos, para que servem e quem tem acesso a eles.
          </p>
        </header>

        <Secao titulo="Dados que você nos informa">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Conta: nome, e-mail e, se você escolher, o login com Google.</li>
            <li>
              Ficha de anamnese: nome completo, data de nascimento, telefone, e-mail, CPF,
              profissão, endereço e respostas sobre a sua saúde ocular.
            </li>
            <li>
              Agendamentos: procedimento, cor dos fios, data, horário, valores e observações que
              você escrever.
            </li>
          </ul>
        </Secao>

        <Secao titulo="Para que usamos">
          <p>
            Usamos esses dados apenas para reservar e realizar o seu atendimento com segurança,
            entrar em contato sobre o seu horário e manter o histórico dos seus procedimentos. Não
            vendemos nem compartilhamos seus dados para publicidade.
          </p>
        </Secao>

        <Secao titulo="Dados de saúde e quem tem acesso">
          <p>
            As respostas da ficha de anamnese (alergias, gestação, tratamento oncológico, problemas
            oculares e demais itens) são dados sensíveis. Somente você e a Ruthe Cristina, pela
            conta administradora, podem vê-las. Nenhuma outra cliente consegue visualizar seus
            dados, agendamentos ou ficha.
          </p>
        </Secao>

        <Secao titulo="Consentimentos independentes">
          <p>
            Na ficha há duas autorizações separadas: a do procedimento, que é obrigatória para o
            atendimento, e a de registro fotográfico e divulgação no Instagram @{STUDIO.instagram},
            que é opcional. Você pode agendar normalmente sem autorizar o uso da sua imagem e pode
            mudar essa escolha a qualquer momento em{" "}
            <Link to="/minha-conta" className="underline underline-offset-4">
              Minha conta
            </Link>
            .
          </p>
        </Secao>

        <Secao titulo="Histórico e cancelamentos">
          <p>
            Cancelamentos não apagam o registro: o agendamento passa a constar como cancelado, para
            preservar o histórico de atendimento e as regras do sinal.
          </p>
        </Secao>

        <Secao titulo="Pagamento do sinal">
          <p>
            O sinal é pago por Pix diretamente à Ruthe Cristina, fora do site. O site não recebe nem
            guarda dados bancários ou de cartão. O comprovante é enviado por você pelo WhatsApp.
          </p>
        </Secao>

        <Secao titulo="Serviços de terceiros">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              Login, banco de dados e fotos: ficam no Supabase, em servidores nos Estados Unidos.
              Ele guarda seu e-mail, a senha embaralhada (ninguém consegue lê-la) e as informações
              desta página. Se você entrar com Google, o Google informa seu nome, e-mail e foto de
              perfil.
            </li>
            <li>
              Hospedagem: o site funciona na Cloudflare, que recebe o endereço IP do seu navegador
              para entregar as páginas e proteger o site contra ataques.
            </li>
            <li>
              Telegram: quando você marca, cancela ou deixa vencer um horário, a Ruthe recebe um
              aviso pelo Telegram com seu nome, o procedimento, a data, o horário e o valor do
              sinal. Nenhuma resposta da ficha é enviada; o aviso só indica se há algo a revisar no
              painel.
            </li>
            <li>
              Fontes: as letras do site são carregadas do Google Fonts, que recebe o endereço IP do
              seu navegador ao entregar os arquivos.
            </li>
            <li>
              WhatsApp e Instagram: os botões apenas abrem esses aplicativos; a partir daí valem as
              políticas da Meta.
            </li>
          </ul>
        </Secao>

        <Secao titulo="Cookies e estatísticas">
          <p>
            O site não usa cookies de propaganda nem estatísticas de visita. Quando você entra na
            sua conta, o navegador guarda a sua sessão neste aparelho para você continuar conectada.
            Ela é apagada quando você toca em Sair.
          </p>
        </Secao>

        <Secao titulo="Seus direitos">
          <p>
            Você pode pedir acesso, correção ou exclusão dos seus dados, ou retirar um
            consentimento, a qualquer momento. A ficha pode ser atualizada por você em Minha conta.
            Para os demais pedidos, fale com a Ruthe pelo{" "}
            <a
              href={linkWhatsApp(
                "Olá, Ruthe! Gostaria de falar sobre os meus dados pessoais (LGPD).",
              )}
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-4"
            >
              WhatsApp {STUDIO.whatsappExibicao}
            </a>
            .
          </p>
        </Secao>
      </article>
    </PageShell>
  );
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-3xl font-medium text-primary">{titulo}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}
