import Link from "next/link";
import Cabecalho from "@/components/Cabecalho";

// Moldura das páginas públicas (termos e privacidade). Abrem sem login:
// o TikTok exige esses links no cadastro do app e na auditoria.

export const CONTATO = process.env.NEXT_PUBLIC_CONTATO_EMAIL || "";
export const ATUALIZADO_EM = "7 de dezembro de 2026";

export default function PaginaLegal({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="container">
      <Cabecalho direita={<Link className="btn ghost small" href="/">Entrar</Link>} />
      <article className="card legal">
        <h1>{titulo}</h1>
        <p className="muted">Fortech Agenda · última atualização: {ATUALIZADO_EM}</p>
        {children}
        <hr />
        <p className="muted">
          Veja também: <Link href="/termos">Termos de Uso</Link> · <Link href="/privacidade">Política de Privacidade</Link>
        </p>
      </article>
    </div>
  );
}

export function Contato() {
  return CONTATO ? (
    <>
      pelo e-mail <a href={`mailto:${CONTATO}`}>{CONTATO}</a>
    </>
  ) : (
    <>pelo canal de atendimento informado na contratação do serviço</>
  );
}
