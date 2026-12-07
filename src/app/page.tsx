import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { excluirAgendamento, tentarNovamente, sair } from "./actions";

export const dynamic = "force-dynamic";

type Agendamento = {
  id: string;
  produto_nome: string;
  preco: string | null;
  legenda: string;
  publicar_em: string;
  status: "pendente" | "enviando" | "agendado" | "erro";
  erro: string | null;
};

const ROTULO: Record<string, string> = {
  pendente: "Na fila",
  enviando: "Enviando",
  agendado: "Agendado",
  publicado: "Publicado",
  erro: "Erro",
};

function statusVisivel(a: Agendamento) {
  // O Postiz publica no horário; depois disso tratamos como publicado
  if (a.status === "agendado" && new Date(a.publicar_em).getTime() < Date.now()) return "publicado";
  return a.status;
}

function formatar(data: string) {
  return new Date(data).toLocaleString("pt-BR", {
    timeZone: "America/Fortaleza",
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function Home({ searchParams }: { searchParams: { ver?: string } }) {
  const supabase = createClient();
  const verPassados = searchParams.ver === "passados";
  const agora = new Date().toISOString();

  let query = supabase.from("agendamentos").select("*");
  query = verPassados
    ? query.lt("publicar_em", agora).order("publicar_em", { ascending: false }).limit(50)
    : query.gte("publicar_em", agora).order("publicar_em", { ascending: true });

  const { data, error } = await query;
  // Itens com erro aparecem sempre na aba "Próximos", mesmo com horário vencido
  let lista = (data ?? []) as Agendamento[];
  if (!verPassados) {
    const { data: comErro } = await supabase
      .from("agendamentos")
      .select("*")
      .eq("status", "erro")
      .lt("publicar_em", agora);
    lista = [...((comErro ?? []) as Agendamento[]), ...lista];
  }

  return (
    <div className="container">
      <div className="topbar">
        <h1>
          Agenda <span>TikTok</span>{" "}
          <span className="muted" style={{ fontWeight: 400, color: "var(--muted)" }}>
            · {process.env.NEXT_PUBLIC_NOME_LOJA ?? ""}
          </span>
        </h1>
        <div className="row" style={{ flex: "0 0 auto" }}>
          <Link className="btn" href="/novo">+ Novo vídeo</Link>
          <Link className="btn ghost" href="/lote">Vários de uma vez</Link>
          <Link className="btn ghost" href="/horarios">Meus horários</Link>
          <form action={sair}>
            <button className="btn ghost">Sair</button>
          </form>
        </div>
      </div>

      <div className="tabs">
        <Link className={`btn small ${verPassados ? "ghost" : ""}`} href="/">Próximos</Link>
        <Link className={`btn small ${verPassados ? "" : "ghost"}`} href="/?ver=passados">Já publicados</Link>
      </div>

      {error && <p className="error">Erro ao carregar: {error.message}</p>}

      {lista.length === 0 ? (
        <div className="card muted">
          {verPassados ? "Nenhum vídeo publicado ainda." : "Nenhum vídeo agendado. Clique em “+ Novo vídeo”."}
        </div>
      ) : (
        <div className="list">
          {lista.map((a) => {
            const st = statusVisivel(a);
            const podeMexer = a.status === "pendente" || a.status === "erro";
            // "Duplicar" abre Novo vídeo com produto, preço e legenda já preenchidos
            return (
              <div key={a.id} className="card item">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h3>{a.produto_nome}{a.preco ? ` · ${a.preco}` : ""}</h3>
                  <p className="muted">{formatar(a.publicar_em)}</p>
                  <p className="caption">{a.legenda}</p>
                  {a.status === "erro" && a.erro && <p className="error" style={{ fontSize: 13 }}>{a.erro}</p>}
                  <div className="actions">
                    {a.status === "erro" && (
                      <form action={tentarNovamente.bind(null, a.id)}>
                        <button className="btn small">Tentar de novo</button>
                      </form>
                    )}
                    <Link className="btn small ghost" href={`/novo?de=${a.id}`}>Duplicar</Link>
                    {podeMexer && (
                      <form action={excluirAgendamento.bind(null, a.id)}>
                        <button className="btn small ghost">Excluir</button>
                      </form>
                    )}
                  </div>
                </div>
                <span className={`badge b-${st}`}>{ROTULO[st]}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
