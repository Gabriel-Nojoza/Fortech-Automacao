"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Cabecalho from "@/components/Cabecalho";
import { useCriadorTikTok } from "@/components/PublicacaoTikTok";

// Conta TikTok da loja: conectar (login oficial do TikTok), ver qual conta está ligada e desconectar.

export default function ContaPage() {
  const criador = useCriadorTikTok();
  const [msg, setMsg] = useState("");
  const [erro, setErro] = useState("");
  const [saindo, setSaindo] = useState(false);

  // mensagens que voltam do login do TikTok (?conectado=1 ou ?erro=...)
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("conectado")) setMsg("Conta TikTok conectada com sucesso!");
    if (p.get("erro")) setErro(p.get("erro") || "");
    if (p.toString()) window.history.replaceState(null, "", "/conta");
  }, []);

  async function desconectar() {
    if (!confirm("Desconectar a conta TikTok? Os vídeos que ainda estão na fila não serão publicados até você conectar de novo.")) return;
    setSaindo(true);
    const r = await fetch("/api/tiktok/desconectar", { method: "POST" });
    if (r.ok) window.location.reload();
    else {
      setSaindo(false);
      setErro("Não consegui desconectar. Tente de novo.");
    }
  }

  return (
    <div className="container">
      <Cabecalho direita={<Link className="btn ghost small" href="/">Voltar</Link>} />
      <div className="pagina-titulo">
        <h1>Conta TikTok</h1>
      </div>

      <div className="stack">
        {msg && <p style={{ margin: 0, color: "var(--ok)" }}>{msg}</p>}
        {erro && <p className="error" style={{ margin: 0 }}>{erro}</p>}

        <div className="card stack">
          {criador.carregando ? (
            <div className="agenda-carregando" style={{ height: 64 }} />
          ) : criador.conectado ? (
            <>
              <div className="tt-conta">
                {criador.avatar ? <img src={criador.avatar} alt="" className="tt-avatar grande" /> : <span className="tt-avatar grande" />}
                <div>
                  <span className="muted">Conta conectada</span>
                  <strong style={{ fontSize: 17 }}>
                    {criador.nome}
                    {criador.usuario && <span className="muted"> @{criador.usuario}</span>}
                  </strong>
                </div>
              </div>
              {criador.podePostar === false && <p className="error" style={{ margin: 0 }}>{criador.erro}</p>}
              <div className="row" style={{ gap: 8 }}>
                <a className="btn ghost" href="/api/tiktok/conectar" style={{ flex: "0 0 auto" }}>Trocar de conta</a>
                <button className="btn ghost" onClick={desconectar} disabled={saindo} style={{ flex: "0 0 auto" }}>
                  {saindo ? "Desconectando..." : "Desconectar"}
                </button>
              </div>
            </>
          ) : (
            <>
              <div>
                <strong style={{ fontSize: 17 }}>Conecte a conta TikTok da sua loja</strong>
                <p className="muted" style={{ margin: "6px 0 0" }}>
                  Você vai para o site oficial do TikTok, entra com a conta da loja e autoriza o painel. Sua senha do TikTok
                  nunca passa pelo painel.
                </p>
              </div>
              {criador.erro && <p className="error" style={{ margin: 0 }}>{criador.erro}</p>}
              <a className="btn tt-btn-conectar" href="/api/tiktok/conectar">Conectar com o TikTok</a>
            </>
          )}
        </div>

        <div className="card stack">
          <strong>O que o painel pode fazer na sua conta</strong>
          <ul className="tt-lista">
            <li>Ver o nome e a foto do perfil, para mostrar em qual conta o vídeo vai ser publicado.</li>
            <li>Publicar os vídeos que <b>você</b> agendar, no horário e com as opções que <b>você</b> escolher.</li>
          </ul>
          <span className="muted" style={{ fontSize: 13 }}>
            O painel não lê suas mensagens, não segue ninguém, não curte nem comenta. Você pode desconectar a qualquer
            momento aqui ou no app do TikTok (Configurações → Segurança → Apps e serviços).
          </span>
        </div>
      </div>
    </div>
  );
}
