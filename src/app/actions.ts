"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function excluirAgendamento(id: string) {
  const supabase = createClient();
  const { data } = await supabase
    .from("agendamentos")
    .select("video_path")
    .eq("id", id)
    .single();

  const { error } = await supabase.from("agendamentos").delete().eq("id", id);
  if (!error && data?.video_path) {
    await supabase.storage.from("videos").remove([data.video_path]);
  }
  revalidatePath("/");
}

export async function tentarNovamente(id: string) {
  const supabase = createClient();
  // volta para a fila; se o horário já passou, o robô publica na próxima rodada (em até 1 minuto)
  const base = { status: "pendente", erro: null, tentativas: 0 };
  // vídeo com produto do TikTok Shop recomeça do zero (envio, pré-análise e postagem)
  const { error } = await supabase
    .from("agendamentos")
    .update({ ...base, shop_arquivo_id: null, shop_precheck_id: null, shop_video_id: null })
    .eq("id", id);
  // banco sem o SQL 004 (colunas do TikTok Shop ainda não existem)
  if (error) await supabase.from("agendamentos").update(base).eq("id", id);
  revalidatePath("/");
}

export async function sair() {
  const supabase = createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
