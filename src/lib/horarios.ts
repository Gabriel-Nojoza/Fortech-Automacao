// Regras de horário compartilhadas pelas telas (sem acesso ao banco, só cálculo).

export const LIMITE_POR_DIA = 15; // o TikTok aceita cerca de 15 posts por dia por conta
export const MARGEM_MINUTOS = 5; // o horário precisa estar pelo menos 5 min no futuro
export const HORARIOS_PADRAO = ["12:00", "18:00", "21:00"];
export const MAX_HORARIOS_FIXOS = 12;

export const pad = (n: number) => String(n).padStart(2, "0");
export const inicioDoDia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const mesmoDia = (a: Date, b: Date) => inicioDoDia(a).getTime() === inicioDoDia(b).getTime();
export const chaveDia = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const chaveMinuto = (d: Date) => Math.floor(d.getTime() / 60_000);
const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function proximaHoraCheia() {
  const d = new Date();
  d.setHours(d.getHours() + 1, 0, 0, 0);
  return d;
}

/** Quantos vídeos há em cada dia. Chave: "2026-12-09". */
export function contarPorDia(datas: Date[]) {
  const m = new Map<string, number>();
  for (const d of datas) m.set(chaveDia(d), (m.get(chaveDia(d)) ?? 0) + 1);
  return m;
}

/** Deixa só horários válidos ("HH:MM"), sem repetir e em ordem. */
export function normalizarHorarios(lista: unknown): string[] {
  if (!Array.isArray(lista)) return [];
  const validos = lista.filter((h): h is string => typeof h === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(h));
  return Array.from(new Set(validos)).sort();
}

/**
 * Próximos horários livres seguindo os horários fixos da loja.
 * Pula horários que já passaram, que já têm vídeo, e dias que chegaram no limite.
 */
export function proximosHorariosLivres(fixos: string[], ocupados: Date[], qtd: number, agora = new Date()): Date[] {
  const horarios = normalizarHorarios(fixos).length ? normalizarHorarios(fixos) : HORARIOS_PADRAO;
  const limite = agora.getTime() + MARGEM_MINUTOS * 60_000;
  const usados = new Set(ocupados.map(chaveMinuto));
  const porDia = contarPorDia(ocupados);
  const resultado: Date[] = [];

  for (let i = 0; i < 366 && resultado.length < qtd; i++) {
    for (const h of horarios) {
      if (resultado.length >= qtd) break;
      const [hh, mm] = h.split(":").map(Number);
      const c = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + i, hh, mm);
      if (c.getTime() < limite || usados.has(chaveMinuto(c))) continue;
      const dia = chaveDia(c);
      if ((porDia.get(dia) ?? 0) >= LIMITE_POR_DIA) continue;
      resultado.push(c);
      usados.add(chaveMinuto(c));
      porDia.set(dia, (porDia.get(dia) ?? 0) + 1);
    }
  }
  return resultado;
}

export type Avaliacao = {
  ok: boolean;
  titulo?: string;
  detalhe?: string;
  noDia: number; // quantos OUTROS vídeos já estão nesse dia
  mesmoHorario: boolean; // já existe vídeo exatamente nesse minuto
};

/** Confere se dá para agendar nesse horário. */
export function avaliarHorario(alvo: Date, ocupados: Date[], agora = new Date()): Avaliacao {
  const noDia = ocupados.filter((d) => mesmoDia(d, alvo)).length;
  const mesmoHorario = ocupados.some((d) => chaveMinuto(d) === chaveMinuto(alvo));
  if (alvo.getTime() < agora.getTime() + MARGEM_MINUTOS * 60_000) {
    return { ok: false, titulo: "Esse horário já passou", detalhe: `Escolha pelo menos ${MARGEM_MINUTOS} minutos à frente.`, noDia, mesmoHorario };
  }
  if (noDia >= LIMITE_POR_DIA) {
    return {
      ok: false,
      titulo: "Dia cheio",
      detalhe: `O TikTok aceita cerca de ${LIMITE_POR_DIA} vídeos por dia por conta. Escolha outro dia.`,
      noDia,
      mesmoHorario,
    };
  }
  return { ok: true, noDia, mesmoHorario };
}

/** "Segunda-feira, 7 de dezembro às 15:00" */
export function formatarExtenso(d: Date) {
  const data = maiuscula(d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }));
  return `${data} às ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "daqui a 10 min", "hoje, daqui a 4h 08min", "amanhã", "daqui a 3 dias" */
export function textoRelativo(alvo: Date, agora = new Date()) {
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
