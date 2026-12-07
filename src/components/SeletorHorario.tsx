"use client";

import { useEffect, useState } from "react";

// Escolha de dia e hora da publicação, no tema escuro do painel
// (substitui o calendário branco padrão do navegador).

const DIAS_SEMANA = ["D", "S", "T", "Q", "Q", "S", "S"];
const SUGESTOES = ["09:00", "12:00", "15:00", "18:00", "19:00", "20:00", "21:00"];
const HORAS = Array.from({ length: 24 }, (_, i) => i);
const MINUTOS = Array.from({ length: 12 }, (_, i) => i * 5); // 00, 05, 10 ... 55
export const MARGEM_MINUTOS = 5; // precisa ser pelo menos 5 min no futuro

const pad = (n: number) => String(n).padStart(2, "0");
const inicioDoDia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const mesmoDia = (a: Date, b: Date) => inicioDoDia(a).getTime() === inicioDoDia(b).getTime();
const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type Props = { value: Date; onChange: (d: Date) => void };

export default function SeletorHorario({ value, onChange }: Props) {
  // "agora" é atualizado a cada minuto para os horários que já passaram ficarem desativados
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  // mês que o calendário está mostrando (começa no mês do dia escolhido)
  const [mes, setMes] = useState(() => new Date(value.getFullYear(), value.getMonth(), 1));

  const hoje = inicioDoDia(agora);
  const amanha = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1);
  const limite = new Date(agora.getTime() + MARGEM_MINUTOS * 60_000);
  const hora = value.getHours();
  const minuto = value.getMinutes();

  function definir(dia: Date, h: number, m: number) {
    onChange(new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), h, m));
  }

  function escolherDia(dia: Date) {
    let h = hora;
    let m = minuto;
    // se o horário escolhido já passou nesse dia (ex.: hoje), pula para a próxima hora cheia
    if (new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), h, m) < limite) {
      const proxima = new Date(limite);
      proxima.setHours(proxima.getHours() + 1, 0, 0, 0);
      if (mesmoDia(proxima, dia)) {
        h = proxima.getHours();
        m = 0;
      }
    }
    definir(dia, h, m);
    setMes(new Date(dia.getFullYear(), dia.getMonth(), 1));
  }

  // ----- calendário -----
  const ano = mes.getFullYear();
  const mesIdx = mes.getMonth();
  const vazios = new Date(ano, mesIdx, 1).getDay(); // em que dia da semana o mês começa
  const diasNoMes = new Date(ano, mesIdx + 1, 0).getDate();
  const podeVoltarMes = new Date(ano, mesIdx, 1) > new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  const nomeMes = maiuscula(mes.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }));

  // ----- resumo -----
  const valido = value >= limite;
  const dataTexto = maiuscula(value.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }));
  const relativo = textoRelativo(value, agora);

  return (
    <div className="agenda">
      <div className="agenda-cal">
        <div className="agenda-atalhos">
          <button type="button" className={`agenda-chip ${mesmoDia(value, hoje) ? "on" : ""}`} onClick={() => escolherDia(hoje)}>
            Hoje
          </button>
          <button type="button" className={`agenda-chip ${mesmoDia(value, amanha) ? "on" : ""}`} onClick={() => escolherDia(amanha)}>
            Amanhã
          </button>
        </div>

        <div className="agenda-mes">
          <button
            type="button"
            className="agenda-seta"
            onClick={() => setMes(new Date(ano, mesIdx - 1, 1))}
            disabled={!podeVoltarMes}
            aria-label="Mês anterior"
          >
            ‹
          </button>
          <strong>{nomeMes}</strong>
          <button type="button" className="agenda-seta" onClick={() => setMes(new Date(ano, mesIdx + 1, 1))} aria-label="Próximo mês">
            ›
          </button>
        </div>

        <div className="agenda-grade">
          {DIAS_SEMANA.map((d, i) => (
            <span key={i} className="agenda-sem">{d}</span>
          ))}
          {Array.from({ length: vazios }, (_, i) => (
            <span key={`v${i}`} />
          ))}
          {Array.from({ length: diasNoMes }, (_, i) => {
            const dia = new Date(ano, mesIdx, i + 1);
            const passado = dia < hoje;
            const classes = [
              "agenda-dia",
              mesmoDia(dia, value) ? "on" : "",
              mesmoDia(dia, hoje) ? "hoje" : "",
            ].join(" ");
            return (
              <button type="button" key={i} className={classes} disabled={passado} onClick={() => escolherDia(dia)}>
                {i + 1}
              </button>
            );
          })}
        </div>
      </div>

      <div className="agenda-horas">
        <span className="agenda-rotulo">Sugestões de horário</span>
        <div className="agenda-sugestoes">
          {SUGESTOES.map((s) => {
            const [h, m] = s.split(":").map(Number);
            const passou = new Date(value.getFullYear(), value.getMonth(), value.getDate(), h, m) < limite;
            return (
              <button
                type="button"
                key={s}
                className={`agenda-chip ${hora === h && minuto === m ? "on" : ""}`}
                disabled={passou}
                onClick={() => definir(value, h, m)}
              >
                {s}
              </button>
            );
          })}
        </div>

        <span className="agenda-rotulo">Outro horário</span>
        <div className="agenda-manual">
          <select aria-label="Hora" value={hora} onChange={(e) => definir(value, Number(e.target.value), minuto)}>
            {HORAS.map((h) => (
              <option key={h} value={h}>{pad(h)}</option>
            ))}
          </select>
          <span>:</span>
          <select aria-label="Minuto" value={minuto} onChange={(e) => definir(value, hora, Number(e.target.value))}>
            {/* garante que o minuto atual apareça mesmo se não for múltiplo de 5 */}
            {(MINUTOS.includes(minuto) ? MINUTOS : [...MINUTOS, minuto].sort((a, b) => a - b)).map((m) => (
              <option key={m} value={m}>{pad(m)}</option>
            ))}
          </select>
        </div>

        <div className={`agenda-resumo ${valido ? "" : "erro"}`}>
          {valido ? (
            <>
              <span className="agenda-resumo-ic" aria-hidden>📅</span>
              <div>
                <strong>{dataTexto} às {pad(hora)}:{pad(minuto)}</strong>
                <span>{relativo}</span>
              </div>
            </>
          ) : (
            <div>
              <strong>Esse horário já passou</strong>
              <span>Escolha pelo menos {MARGEM_MINUTOS} minutos à frente.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function textoRelativo(alvo: Date, agora: Date) {
  const min = Math.round((alvo.getTime() - agora.getTime()) / 60_000);
  if (min < 60) return `daqui a ${min} min`;
  const dias = Math.round((inicioDoDia(alvo).getTime() - inicioDoDia(agora).getTime()) / 86_400_000);
  if (dias === 0) {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return `hoje, daqui a ${h}h${m ? ` ${pad(m)}min` : ""}`;
  }
  if (dias === 1) return "amanhã";
  return `daqui a ${dias} dias`;
}
