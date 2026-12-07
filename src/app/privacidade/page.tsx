import type { Metadata } from "next";
import PaginaLegal, { Contato } from "@/components/PaginaLegal";

export const metadata: Metadata = { title: "Política de Privacidade — Fortech Agenda" };

export default function Privacidade() {
  return (
    <PaginaLegal titulo="Política de Privacidade">
      <p>
        Esta política explica quais dados o Fortech Agenda coleta, para que usa e como você pode controlá-los, conforme a
        Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018).
      </p>

      <h2>1. Dados que coletamos</h2>
      <ul>
        <li><b>Conta no painel:</b> e-mail e senha (a senha é guardada de forma criptografada pelo provedor de login).</li>
        <li><b>Conteúdo que você envia:</b> vídeos, nome, descrição, preço e link dos produtos, legendas e horários de publicação.</li>
        <li>
          <b>Dados da sua conta TikTok</b>, somente depois que você autoriza pelo login oficial do TikTok:
          identificador da conta (open_id), nome de exibição, nome de usuário, foto do perfil, as opções de privacidade e
          interação disponíveis na conta e os códigos de acesso (tokens) que permitem publicar em seu nome.
        </li>
        <li><b>Resultado das publicações:</b> situação de cada vídeo (na fila, publicado, erro) e o identificador do vídeo publicado.</li>
      </ul>
      <p>
        <b>Não acessamos</b> suas mensagens, seguidores, curtidas, comentários, dados de pagamento ou a sua senha do
        TikTok.
      </p>

      <h2>2. Para que usamos</h2>
      <ul>
        <li>Mostrar em qual conta TikTok o vídeo será publicado e quais opções de privacidade ela permite.</li>
        <li>Publicar no TikTok os vídeos que você agendou, no horário e com as opções que você escolheu.</li>
        <li>Mostrar a você a situação de cada publicação.</li>
        <li>Gerar sugestões de legenda, quando você pede.</li>
      </ul>
      <p>Não vendemos seus dados e não os usamos para publicidade.</p>

      <h2>3. Com quem compartilhamos</h2>
      <ul>
        <li><b>TikTok:</b> o vídeo, a legenda e as opções de publicação, para fazer a postagem que você pediu.</li>
        <li><b>Supabase</b> (banco de dados, login e armazenamento de arquivos), onde os dados ficam guardados.</li>
        <li>
          <b>Google (Gemini)</b>: quando você clica em gerar legenda, o nome, a descrição, o preço e o link do produto
          são enviados para criar a sugestão. Vídeos e dados do TikTok não são enviados.
        </li>
      </ul>

      <h2>4. Segurança</h2>
      <ul>
        <li>Conexões sempre criptografadas (HTTPS).</li>
        <li>
          Os códigos de acesso do TikTok ficam somente no servidor, em uma tabela sem acesso pelo navegador, e nunca
          são exibidos.
        </li>
        <li>Cada loja só enxerga os próprios vídeos e dados.</li>
      </ul>

      <h2>5. Por quanto tempo guardamos</h2>
      <ul>
        <li>
          <b>Dados do TikTok:</b> enquanto a conta estiver conectada. Ao clicar em "Desconectar", revogamos a
          autorização no TikTok e apagamos os códigos de acesso e os dados do perfil.
        </li>
        <li><b>Vídeos e agendamentos:</b> enquanto você usar o serviço ou até você excluí-los.</li>
        <li>Ao encerrar o contrato, todos os dados da loja são apagados em até 30 dias, salvo obrigação legal.</li>
      </ul>

      <h2>6. Seus direitos</h2>
      <p>
        Você pode pedir acesso, correção, cópia ou exclusão dos seus dados, e revogar a autorização do TikTok a qualquer
        momento, no painel (tela "Conta TikTok") ou no aplicativo do TikTok (Configurações → Segurança → Apps e
        serviços). Para outros pedidos, fale com a Fortech <Contato />.
      </p>

      <h2>7. Alterações</h2>
      <p>Se esta política mudar, a data no topo será atualizada.</p>
    </PaginaLegal>
  );
}
