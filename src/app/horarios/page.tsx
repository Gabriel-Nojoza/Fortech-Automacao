"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  HORARIOS_PADRAO,
  MAX_HORARIOS_FIXOS,
  formatarExtenso,
  normalizarHorarios,
  pad,
  proximosHorariosLivres,
} from "@/lib/horarios";
import { carregarHorariosFixos, carregarOcupados } from "@/lib/agenda-dados";
import Cabecalho from "@/components/Cabecalho";

// Horários fixos de postagem da loja. Cada vídeo novo vai sozinho para o próximo horário livre.

const MODELOS = [
  { nome: "2 por dia", horarios: ["12:00", "19:00"] },
  { nome: "3 por dia", horarios: ["12:00", "18:00", "21:00"] },
  { nome: "5 por dia", horarios: ["09:00", "12:00", "15:00", "18:00", "21:00"] },
];
const HORAS = Array.from({ length: 24 }, (_, i) => i);
const MINUTOS = Array.from({ length: 60 }, (_, i) => i); // 00 a 59

export default function HorariosPage() {
  const [horarios, setHorarios] = useState<string[]>(HORARIOS_PADRAO);
  const [ocupados, setOcupados] = useState<Date[]>([]);
  const [hora, setHora] = useState(12);
  const [minuto, setMinuto] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [tabelaOk, setTabelaOk] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [msg, setMsg] = useState("");
  const [erro, setErro] = useState("");
  const [proximos, setProximos] = useState<Date[]>([]);

  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const [h, oc] = await Promise.all([carregarHorariosFixos(supabase), carregarOcupados(supabase)]);
      setHorarios(h.horarios);
      setTabelaOk(h.tabelaOk);
      setOcupados(oc);
      setCarregando(false);
    })();
  }, []);

  // prévia: para onde iriam os próximos 5 vídeos (calculada só no navegador)
  useEffect(() => {
    if (!carregando) setProximos(proximosHorariosLivres(horarios, ocupados, 5));
  }, [horarios, ocupados, carregando]);

  function mudar(lista: string[]) {
    setMsg("");
    setErro("");
    setHorarios(normalizarHorarios(lista));
  }

  function adicionar() {
    const h = `${pad(hora)}:${pad(minuto)}`;
    if (horarios.includes(h)) return setErro(`${h} já está na lista.`);
    if (horarios.length >= MAX_HORARIOS_FIXOS) return setErro(`No máximo ${MAX_HORARIOS_FIXOS} horários por dia.`);
    mudar([...horarios, h]);
  }

  async function salvar() {
    setMsg("");
    setErro("");
    if (horarios.length === 0) return setErro("Deixe pelo menos um horário.");
    setSalvando(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      window.location.href = "/login";
      return;
    }
    const { error } = await supabase
      .from("preferencias")
      .upsert({ user_id: user.id, horarios_fixos: horarios, updated_at: new Date().toISOString() });
    setSalvando(false);
    if (error) {
      setTabelaOk(false);
      return setErro(`Não consegui salvar: ${error.message}`);
    }
    setTabelaOk(true);
    setMsg("Horários salvos! Os próximos vídeos já vão usar esses horários.");
  }

  return (
    <div className="container">
      <Cabecalho direita={<Link className="btn ghost small" href="/">Voltar</Link>} />
      <div className="pagina-titulo">
        <h1>Meus horários</h1>
      </div>

      {!tabelaOk && (
        <div className="card aviso-card" style={{ marginBottom: 14 }}>
          <strong>Falta configurar o banco</strong>
          <span className="muted">
            Rode o arquivo <code>supabase/002_varios_por_dia.sql</code> no SQL Editor do Supabase e recarregue a página.
          </span>
        </div>
      )}

      <div className="stack">
        <div className="card stack">
          <div>
            <strong>Horários de postagem do dia</strong>
            <p className="muted" style={{ margin: "4px 0 0", fontSize: 14 }}>
              Cada vídeo novo vai sozinho para o próximo horário livre desta lista. Você ainda pode mudar o horário de
              qualquer vídeo na hora de agendar.
            </p>
          </div>

          {carregando ? (
            <div className="agenda-carregando" style={{ height: 44 }} />
          ) : (
            <div className="horarios-lista">
              {horarios.map((h) => (
                <span key={h} className="horario-tag">
                  {h}
                  <button type="button" onClick={() => mudar(horarios.filter((x) => x !== h))} aria-label={`Remover ${h}`}>
                    ×
                  </button>
                </span>
              ))}
              {horarios.length === 0 && <span className="muted">Nenhum horário. Adicione abaixo.</span>}
            </div>
          )}

          <div>
            <label>Adicionar horário</label>
            <div className="agenda-manual">
              <select aria-label="Hora" value={hora} onChange={(e) => setHora(Number(e.target.value))}>
                {HORAS.map((h) => (
                  <option key={h} value={h}>{pad(h)}</option>
                ))}
              </select>
              <span>:</span>
              <select aria-label="Minuto" value={minuto} onChange={(e) => setMinuto(Number(e.target.value))}>
                {MINUTOS.map((m) => (
                  <option key={m} value={m}>{pad(m)}</option>
                ))}
              </select>
              <button type="button" className="btn small" onClick={adicionar}>+ Adicionar</button>
            </div>
          </div>

          <div>
            <label>Ou use um modelo pronto</label>
            <div className="row" style={{ gap: 8 }}>
              {MODELOS.map((m) => (
                <button type="button" key={m.nome} className="btn small ghost" style={{ flex: "0 0 auto" }} onClick={() => mudar(m.horarios)}>
                  {m.nome} <span className="muted">({m.horarios.join(", ")})</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="card stack">
          <strong>Com esses horários, seus próximos vídeos vão para:</strong>
          {proximos.length === 0 ? (
            <span className="muted">—</span>
          ) : (
            <ol className="horarios-previa">
              {proximos.map((d) => (
                <li key={d.getTime()}>{formatarExtenso(d)}</li>
              ))}
            </ol>
          )}
          <span className="muted" style={{ fontSize: 13 }}>
            Horários que já têm vídeo e dias cheios (15 vídeos) são pulados.
          </span>
        </div>

        {erro && <p className="error" style={{ margin: 0 }}>{erro}</p>}
        {msg && <p style={{ margin: 0, color: "var(--ok)" }}>{msg}</p>}
        <button className="btn" onClick={salvar} disabled={salvando || carregando}>
          {salvando ? "Salvando..." : "Salvar horários"}
        </button>
      </div>
    </div>
  );
}
