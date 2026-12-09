import Link from "next/link";
import Cabecalho from "@/components/Cabecalho";

// Moldura das páginas públicas (termos e privacidade, em português e em inglês). Abrem sem login:
// o TikTok exige esses links no cadastro do app e na auditoria.

export const CONTATO = process.env.NEXT_PUBLIC_CONTATO_EMAIL || "";
export const ATUALIZADO_EM = "8 de dezembro de 2026";
export const ATUALIZADO_EM_EN = "December 8, 2026";

export default function PaginaLegal({
  titulo,
  children,
  lang = "pt",
}: {
  titulo: string;
  children: React.ReactNode;
  lang?: "pt" | "en";
}) {
  const en = lang === "en";
  return (
    <div className="container">
      <Cabecalho direita={<Link className="btn ghost small" href="/login">{en ? "Sign in" : "Entrar"}</Link>} />
      <article className="card legal" lang={en ? "en" : "pt-BR"}>
        <h1>{titulo}</h1>
        <p className="muted">
          Fortech Agenda · {en ? `last updated: ${ATUALIZADO_EM_EN}` : `última atualização: ${ATUALIZADO_EM}`}
        </p>
        {children}
        <hr />
        {en ? (
          <p className="muted">
            See also: <Link href="/en/terms">Terms of Service</Link> · <Link href="/en/privacy">Privacy Policy</Link> ·{" "}
            <Link href="/bem-vindo#en">About</Link> · Versão em português: <Link href="/termos">Termos</Link> ·{" "}
            <Link href="/privacidade">Privacidade</Link>
          </p>
        ) : (
          <p className="muted">
            Veja também: <Link href="/termos">Termos de Uso</Link> · <Link href="/privacidade">Política de Privacidade</Link> ·{" "}
            <Link href="/bem-vindo">Sobre o Fortech Agenda</Link> · English: <Link href="/en/terms">Terms</Link> ·{" "}
            <Link href="/en/privacy">Privacy</Link>
          </p>
        )}
      </article>
    </div>
  );
}

export function Contato({ en = false }: { en?: boolean }) {
  if (CONTATO) {
    return (
      <>
        {en ? "by e-mail at" : "pelo e-mail"} <a href={`mailto:${CONTATO}`}>{CONTATO}</a>
      </>
    );
  }
  return <>{en ? "through the support channel provided when you signed up" : "pelo canal de atendimento informado na contratação do serviço"}</>;
}
