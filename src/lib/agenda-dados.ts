// Leituras e gravações no Supabase usadas pelas telas do navegador.
import { createClient } from "@/lib/supabase/client";
import { HORARIOS_PADRAO, normalizarHorarios } from "@/lib/horarios";

type Cliente = ReturnType<typeof createClient>;

export const MAX_MB = 50; // limite padrão de arquivo do Supabase (plano Free)

/** Horários (de hoje em diante) que já têm vídeo da loja. Itens com erro não contam. */
export async function carregarOcupados(supabase: Cliente): Promise<Date[]> {
  const inicio = new Date();
  inicio.setHours(0, 0, 0, 0);
  const { data } = await supabase
    .from("agendamentos")
    .select("publicar_em")
    .neq("status", "erro")
    .gte("publicar_em", inicio.toISOString())
    .limit(1000);
  return (data ?? []).map((r: { publicar_em: string }) => new Date(r.publicar_em));
}

/** Horários fixos da loja. Se ainda não salvou (ou a tabela não existe), usa o padrão. */
export async function carregarHorariosFixos(supabase: Cliente): Promise<{ horarios: string[]; tabelaOk: boolean }> {
  const { data, error } = await supabase.from("preferencias").select("horarios_fixos").maybeSingle();
  if (error) return { horarios: HORARIOS_PADRAO, tabelaOk: false };
  const horarios = normalizarHorarios(data?.horarios_fixos);
  return { horarios: horarios.length ? horarios : HORARIOS_PADRAO, tabelaOk: true };
}

export type DadosAgendamento = {
  produto_nome: string;
  produto_descricao: string;
  preco: string;
  link_produto: string;
  titulo: string;
  legenda: string;
  publicar_em: Date;
  /** opções de publicação escolhidas pela loja (privacidade, interações, divulgação) */
  publicacao: Record<string, unknown>;
};

/** Sobe o vídeo e cria o agendamento. Devolve a mensagem de erro, ou null se deu certo. */
export async function enviarAgendamento(supabase: Cliente, userId: string, video: File, d: DadosAgendamento) {
  if (video.size > MAX_MB * 1024 * 1024) return `O vídeo passa de ${MAX_MB} MB. Comprima antes de enviar.`;

  const ext = video.name.split(".").pop()?.toLowerCase() || "mp4";
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const up = await supabase.storage.from("videos").upload(path, video, { contentType: video.type || "video/mp4" });
  if (up.error) return `Falha no upload: ${up.error.message}`;

  const { error } = await supabase.from("agendamentos").insert({
    produto_nome: d.produto_nome,
    produto_descricao: d.produto_descricao || null,
    preco: d.preco || null,
    link_produto: d.link_produto || null,
    video_path: path,
    titulo: d.titulo || null,
    legenda: d.legenda,
    publicar_em: d.publicar_em.toISOString(),
    ...d.publicacao,
  });
  if (error) {
    // não deixa vídeo órfão no armazenamento
    await supabase.storage.from("videos").remove([path]);
    return `Falha ao salvar: ${error.message}`;
  }
  return null;
}

export type PedidoLegenda = { nome: string; descricao?: string; preco?: string; link?: string; tom?: string };
export type RespostaLegenda = { titulo: string; legenda: string } | { erro: string; limite?: boolean };

/** Pede título + legenda + hashtags para a IA (rota /api/legenda). */
export async function gerarLegendaIA(p: PedidoLegenda): Promise<RespostaLegenda> {
  try {
    const r = await fetch("/api/legenda", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(p),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { erro: j.error ?? "Erro ao gerar legenda", limite: r.status === 429 };
    return { titulo: j.titulo ?? "", legenda: j.legenda ?? "" };
  } catch {
    return { erro: "Sem conexão com o servidor. Tente de novo." };
  }
}
