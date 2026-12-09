import type { Metadata } from "next";
import Link from "next/link";
import Cabecalho from "@/components/Cabecalho";
import { CONTATO } from "@/components/PaginaLegal";

// Página inicial pública (quem abre o site sem login vê esta página no endereço "/").
// O TikTok confere, na revisão do app, se o site explica o que o app faz e tem os links de Termos e Privacidade.

export const metadata: Metadata = {
  title: "Fortech Agenda — agende os vídeos dos seus produtos no TikTok",
  description:
    "Painel para lojas e afiliados agendarem vídeos de produtos no TikTok: legenda com IA, horários fixos e publicação automática na própria conta, pela API oficial.",
};

const PASSOS = [
  { n: "1", t: "Conecte a sua conta TikTok", d: "Pelo login oficial do TikTok. Sua senha nunca passa pelo painel." },
  { n: "2", t: "Suba o vídeo do produto", d: "Nome, preço e onde comprar. A IA sugere a legenda com hashtags." },
  { n: "3", t: "Escolha as opções e o horário", d: "Quem pode ver, comentários, dueto, costura e divulgação comercial: você decide." },
  { n: "4", t: "O painel publica na hora certa", d: "Acompanhe na lista: Na fila → Publicando → Publicado." },
];

export default function BemVindo() {
  return (
    <div className="container">
      <Cabecalho direita={<Link className="btn small" href="/login">Entrar</Link>} />

      <section className="bv-hero">
        <h1>Os vídeos dos seus produtos no TikTok, no horário certo, sem você precisar estar online.</h1>
        <p className="muted">
          O Fortech Agenda é um painel para <b>lojas e afiliados</b> agendarem vídeos de produtos na <b>própria conta
          TikTok</b>. Você prepara a semana inteira de uma vez e o painel publica sozinho, pela API oficial do TikTok.
        </p>
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <Link className="btn" href="/login">Entrar no painel</Link>
          <a className="btn ghost" href="#como-funciona">Como funciona</a>
        </div>
      </section>

      <section id="como-funciona" className="bv-passos">
        {PASSOS.map((p) => (
          <div key={p.n} className="card bv-passo">
            <span className="bv-num">{p.n}</span>
            <strong>{p.t}</strong>
            <span className="muted">{p.d}</span>
          </div>
        ))}
      </section>

      <section className="card stack">
        <strong style={{ fontSize: 18 }}>O que o painel faz</strong>
        <ul className="tt-lista">
          <li>Agenda um vídeo ou vários de uma vez, nos horários fixos da loja.</li>
          <li>Gera legenda e hashtags com inteligência artificial (você revisa antes de agendar).</li>
          <li>Publica na conta TikTok que <b>você</b> conectou, com as opções que <b>você</b> escolheu em cada vídeo.</li>
          <li>Mostra a situação de cada vídeo e deixa tentar de novo se o TikTok recusar.</li>
          <li>Para afiliados: a legenda chama o público para a vitrine do TikTok Shop no seu perfil.</li>
        </ul>
      </section>

      <section className="card stack">
        <strong style={{ fontSize: 18 }}>Seus dados</strong>
        <span className="muted">
          O painel só publica o que você agendar. Não lê mensagens, não segue ninguém, não curte nem comenta. Você pode
          desconectar a conta TikTok a qualquer momento. Detalhes na <Link href="/privacidade">Política de Privacidade</Link>{" "}
          e nos <Link href="/termos">Termos de Uso</Link>.
        </span>
      </section>

      <section id="en" className="card stack" lang="en">
        <strong style={{ fontSize: 18 }}>In English</strong>
        <span>
          <b>Fortech Agenda</b> is a scheduling dashboard for Brazilian sellers and affiliate creators. Each user connects
          their <b>own</b> TikTok account through TikTok&apos;s official Login Kit, uploads a product video, writes or
          generates (with AI) the caption, chooses the privacy, interaction and commercial-content disclosure options, and
          picks a time. At that time, the dashboard publishes the video to the user&apos;s account through the official
          Content Posting API (Direct Post), then shows the post status.
        </span>
        <span className="muted">
          <Link href="/en/terms">Terms of Service</Link> · <Link href="/en/privacy">Privacy Policy</Link>
        </span>
      </section>

      <footer className="bv-rodape muted">
        <span>© {new Date().getFullYear()} Fortech · Brasil</span>
        <span>
          <Link href="/termos">Termos de Uso</Link> · <Link href="/privacidade">Privacidade</Link> ·{" "}
          <Link href="/en/terms">Terms</Link> · <Link href="/en/privacy">Privacy</Link>
          {CONTATO && (
            <>
              {" "}· <a href={`mailto:${CONTATO}`}>{CONTATO}</a>
            </>
          )}
        </span>
      </footer>
    </div>
  );
}
