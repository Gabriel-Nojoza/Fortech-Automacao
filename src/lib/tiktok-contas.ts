// Contas TikTok conectadas de cada loja (tabela contas_tiktok, lida só pelo servidor).
import type { SupabaseClient } from "@supabase/supabase-js";
import { TikTokErro, renovarToken, type Tokens } from "@/lib/tiktok";

export type ContaTikTok = {
  user_id: string;
  open_id: string;
  nome: string | null;
  avatar_url: string | null;
  access_token: string;
  refresh_token: string;
  access_expira_em: string;
  refresh_expira_em: string;
};

const emSegundos = (s: number) => new Date(Date.now() + s * 1000).toISOString();

/** Grava (ou troca) os tokens da conta da loja. */
export async function salvarTokens(
  admin: SupabaseClient,
  userId: string,
  t: Tokens,
  perfil?: { nome?: string | null; avatar_url?: string | null }
) {
  const linha: Record<string, unknown> = {
    user_id: userId,
    open_id: t.open_id,
    access_token: t.access_token,
    refresh_token: t.refresh_token,
    access_expira_em: emSegundos(t.expires_in),
    refresh_expira_em: emSegundos(t.refresh_expires_in),
    escopos: t.scope,
    atualizado_em: new Date().toISOString(),
  };
  if (perfil) {
    linha.nome = perfil.nome ?? null;
    linha.avatar_url = perfil.avatar_url ?? null;
  }
  const { error } = await admin.from("contas_tiktok").upsert(linha);
  if (error) throw new Error(`Não consegui salvar a conta TikTok: ${error.message}`);
}

/**
 * Devolve um access_token válido da loja, renovando se faltar menos de 5 minutos.
 * Sempre salva o refresh_token novo (o TikTok invalida o antigo a cada renovação).
 */
export async function tokenValido(admin: SupabaseClient, userId: string): Promise<{ token: string; conta: ContaTikTok }> {
  const { data, error } = await admin.from("contas_tiktok").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(`Erro ao ler a conta TikTok: ${error.message}`);
  if (!data) throw new TikTokErro("sem_conta", "Nenhuma conta TikTok conectada.");
  const conta = data as ContaTikTok;

  if (new Date(conta.access_expira_em).getTime() - Date.now() > 5 * 60_000) {
    return { token: conta.access_token, conta };
  }
  if (new Date(conta.refresh_expira_em).getTime() < Date.now()) {
    throw new TikTokErro("access_token_invalid", "A conexão com o TikTok venceu.");
  }
  const novos = await renovarToken(conta.refresh_token);
  await salvarTokens(admin, userId, novos);
  return { token: novos.access_token, conta: { ...conta, access_token: novos.access_token } };
}
