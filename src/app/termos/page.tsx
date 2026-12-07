import type { Metadata } from "next";
import PaginaLegal, { Contato } from "@/components/PaginaLegal";

export const metadata: Metadata = { title: "Termos de Uso — Fortech Agenda" };

export default function Termos() {
  return (
    <PaginaLegal titulo="Termos de Uso">
      <h2>1. O que é o serviço</h2>
      <p>
        O Fortech Agenda é um painel on-line, oferecido pela Fortech, em que lojas cadastram vídeos dos seus produtos,
        escrevem (ou geram com ajuda de inteligência artificial) a legenda, escolhem as opções de publicação e o
        horário, e o painel publica o vídeo na conta TikTok da própria loja, pela API oficial do TikTok.
      </p>

      <h2>2. Conta e acesso</h2>
      <ul>
        <li>O acesso ao painel é feito com e-mail e senha fornecidos à loja contratante. Você é responsável por manter a senha em segredo.</li>
        <li>
          Para publicar, você conecta a sua conta TikTok pelo login oficial do TikTok e autoriza o Fortech Agenda. Você pode
          desconectar a qualquer momento no próprio painel (tela "Conta TikTok") ou no aplicativo do TikTok.
        </li>
        <li>Você só pode conectar contas TikTok que pertencem a você ou à sua empresa.</li>
      </ul>

      <h2>3. Como a publicação funciona</h2>
      <ul>
        <li>Nenhum vídeo é publicado sem que você o tenha enviado, escolhido as opções e confirmado o agendamento.</li>
        <li>
          Em cada vídeo você escolhe quem pode ver, se permite comentários, dueto e costura e se o conteúdo é
          promocional. O painel envia exatamente essas escolhas ao TikTok.
        </li>
        <li>
          O TikTok pode levar alguns minutos para processar o vídeo e pode recusá-lo ou limitá-lo conforme as regras
          dele. O horário de publicação depende também da disponibilidade do TikTok.
        </li>
        <li>Enquanto o vídeo estiver na fila, você pode excluí-lo do painel.</li>
      </ul>

      <h2>4. Suas responsabilidades sobre o conteúdo</h2>
      <ul>
        <li>
          Você é o único responsável pelos vídeos, legendas, preços e links que publicar, e garante ter os direitos
          sobre eles (imagens, músicas, marcas).
        </li>
        <li>
          Você deve seguir as{" "}
          <a href="https://www.tiktok.com/community-guidelines" target="_blank" rel="noreferrer">Diretrizes da Comunidade</a>, os{" "}
          <a href="https://www.tiktok.com/legal/terms-of-service" target="_blank" rel="noreferrer">Termos de Serviço</a>, a{" "}
          <a href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en" target="_blank" rel="noreferrer">Confirmação de Uso de Música</a>{" "}
          e, quando for o caso, a{" "}
          <a href="https://www.tiktok.com/legal/page/global/bc-policy/en" target="_blank" rel="noreferrer">Política de Conteúdo de Marca</a> do TikTok,
          além do Código de Defesa do Consumidor.
        </li>
        <li>É proibido usar o painel para spam, produtos ilegais ou proibidos pelo TikTok, conteúdo enganoso ou que viole direitos de terceiros.</li>
        <li>As legendas geradas por inteligência artificial são sugestões: revise antes de agendar.</li>
      </ul>

      <h2>5. Limites</h2>
      <p>
        Para proteger a sua conta, o painel limita a quantidade de vídeos por dia e respeita os limites do TikTok. Podemos
        suspender o acesso de quem usar o serviço em desacordo com estes termos.
      </p>

      <h2>6. Disponibilidade e responsabilidade</h2>
      <p>
        Trabalhamos para que o serviço funcione sem interrupções, mas ele depende de serviços de terceiros (TikTok,
        hospedagem, banco de dados). Não nos responsabilizamos por perdas causadas por indisponibilidade desses serviços,
        por decisões do TikTok sobre o seu conteúdo ou a sua conta, nem pelo conteúdo que você publicar.
      </p>

      <h2>7. Privacidade</h2>
      <p>
        O tratamento dos seus dados, incluindo os dados da sua conta TikTok, está descrito na{" "}
        <a href="/privacidade">Política de Privacidade</a>.
      </p>

      <h2>8. Encerramento</h2>
      <p>
        Você pode parar de usar o serviço a qualquer momento. Ao desconectar a conta TikTok, as permissões são revogadas e
        os vídeos que ainda estão na fila não serão publicados.
      </p>

      <h2>9. Alterações e contato</h2>
      <p>
        Podemos atualizar estes termos; a data no topo indica a última versão. Dúvidas: fale com a Fortech <Contato />.
        Estes termos seguem as leis do Brasil.
      </p>
    </PaginaLegal>
  );
}
