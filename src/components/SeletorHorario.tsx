"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  HORARIOS_PADRAO,
  LIMITE_POR_DIA,
  avaliarHorario,
  chaveDia,
  contarPorDia,
  formatarExtenso,
  inicioDoDia,
  mesmoDia,
  pad,
  proximosHorariosLivres,
  textoRelativo,
} from "@/lib/horarios";

// Escolha de dia e hora da publicação, no tema escuro do painel.
// Mostra quantos vídeos já existem em cada dia e bloqueia dias cheios.

const DIAS_SEMANA = ["D", "S", "T", "Q", "Q", "S", "S"];
const HORAS = Array.from({ length: 24 }, (_, i) => i);
const MINUTOS = Array.from({ length: 12 }, (_, i) => i * 5); // 00, 05, 10 ... 55

type Props = {
  value: Date;
  onChange: (d: Date) => void;
  /** horários que já têm vídeo (sem contar este) */
  ocupados?: Date[];
  /** horários fixos da loja, viram os botões de horário */
  horarios?: string[];
  /** mostra o link "editar" para a tela Meus horários */
  mostrarEditar?: boolean;
};

export default function SeletorHorario({ value, onChange, ocupados = [], horarios = HORARIOS_PADRAO, mostrarEditar = true }: Props) {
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
  const hora = value.getHours();
  const minuto = value.getMinutes();
  const porDia = contarPorDia(ocupados);
  const proximoLivre = proximosHorariosLivres(horarios, ocupados, 1, agora)[0];
  const ocupadosMinuto = new Set(ocupados.map((d) => Math.floor(d.getTime() / 60_000)));

  function definir(dia: Date, h: number, m: number) {
    onChange(new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), h, m));
  }

  function irPara(d: Date) {
    onChange(d);
    setMes(new Date(d.getFullYear(), d.getMonth(), 1));
  }

  function escolherDia(dia: Date) {
    // usa o primeiro horário fixo livre desse dia; se não houver, mantém o horário atual
    const livre = proximosHorariosLivres(horarios, ocupados, 50, agora).find((d) => mesmoDia(d, dia));
    if (livre) return irPara(livre);
    irPara(new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), hora, minuto));
  }

  // ----- calendário -----
  const ano = mes.getFullYear();
  const mesIdx = mes.getMonth();
  const vazios = new Date(ano, mesIdx, 1).getDay(); // em que dia da semana o mês começa
  const diasNoMes = new Date(ano, mesIdx + 1, 0).getDate();
  const podeVoltarMes = new Date(ano, mesIdx, 1) > new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  const nomeMes = mes.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  // ----- resumo -----
  const av = avaliarHorario(value, ocupados, agora);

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
          {proximoLivre && (
            <button
              type="button"
              className="agenda-chip agenda-livre"
              onClick={() => irPara(proximoLivre)}
              title={`Próximo horário livre: ${formatarExtenso(proximoLivre)}`}
            >
              ⚡ Próximo livre
            </button>
          )}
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
          <strong>{nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1)}</strong>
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
            const qtd = porDia.get(chaveDia(dia)) ?? 0;
            const cheio = qtd >= LIMITE_POR_DIA;
            const classes = [
              "agenda-dia",
              mesmoDia(dia, value) ? "on" : "",
              mesmoDia(dia, hoje) ? "hoje" : "",
              cheio ? "cheio" : "",
            ].join(" ");
            return (
              <button
                type="button"
                key={i}
                className={classes}
                disabled={dia < hoje || (cheio && !mesmoDia(dia, value))}
                onClick={() => escolherDia(dia)}
                title={qtd ? `${qtd} vídeo${qtd > 1 ? "s" : ""} nesse dia${cheio ? " (dia cheio)" : ""}` : undefined}
              >
                {i + 1}
                {qtd > 0 && dia >= hoje && <span className="agenda-qtd">{qtd}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="agenda-horas">
        <div className="agenda-rotulo-linha">
          <span className="agenda-rotulo">Meus horários</span>
          {mostrarEditar && <Link href="/horarios" className="agenda-editar">editar</Link>}
        </div>
        <div className="agenda-sugestoes">
          {horarios.map((s) => {
            const [h, m] = s.split(":").map(Number);
            const alvo = new Date(value.getFullYear(), value.getMonth(), value.getDate(), h, m);
            const passou = alvo.getTime() < agora.getTime() + 5 * 60_000;
            const ocupado = ocupadosMinuto.has(Math.floor(alvo.getTime() / 60_000));
            return (
              <button
                type="button"
                key={s}
                className={`agenda-chip ${hora === h && minuto === m ? "on" : ""} ${ocupado ? "ocupado" : ""}`}
                disabled={passou}
                onClick={() => definir(value, h, m)}
                title={ocupado ? "Já tem vídeo nesse horário" : undefined}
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

        <div className={`agenda-resumo ${!av.ok ? "erro" : av.mesmoHorario ? "aviso" : ""}`}>
          {av.ok ? (
            <>
              <span className="agenda-resumo-ic" aria-hidden>📅</span>
              <div>
                <strong>{formatarExtenso(value)}</strong>
                <span>
                  {textoRelativo(value, agora)}
                  {av.noDia > 0 && ` · ${av.noDia + 1}º vídeo do dia (máx. ${LIMITE_POR_DIA})`}
                </span>
                {av.mesmoHorario && <span className="agenda-alerta">Já existe um vídeo exatamente nesse horário.</span>}
              </div>
            </>
          ) : (
            <div>
              <strong>{av.titulo}</strong>
              <span>{av.detalhe}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
