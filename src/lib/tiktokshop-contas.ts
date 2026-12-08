// Conta TikTok Shop (afiliado) de cada loja: tabela contas_tiktokshop, lida só pelo servidor.
import type { SupabaseClient } from "@supabase/supabase-js";
import { ShopErro, quandoVence, renovarToken, type TokensShop } from "@/lib/tiktokshop";

export type ContaShop = {
  user_id: string;
  open_id: string | null;
  nome: string | null;
  access_token: string;
  refresh_token: string;
  access_expira_em: string;
  refresh_expira_em: string;
};

/** Grava (ou troca) os tokens do TikTok Shop da loja. */
export async function salvarTokensShop(admin: SupabaseClient, userId: string, t: TokensShop) {
  const linha: Record<string, unknown> = {
    user_id: userId,
    access_token: t.access_token,
    refresh_token: t.refresh_token,
    access_expira_em: quandoVence(t.access_token_expire_in, 7).toISOString(),
    refresh_expira_em: quandoVence(t.refresh_token_expire_in, 365).toISOString(),
    atualizado_em: new Date().toISOString(),
  };
  // a renovação nem sempre devolve os dados do perfil; só troca o que veio
  if (t.open_id) linha.open_id = t.open_id;
  if (t.seller_name) linha.nome = t.seller_name;
  if (t.seller_base_region) linha.regiao = t.seller_base_region;
  if (t.granted_scopes?.length) linha.escopos = t.granted_scopes.join(",");
  const { error } = await admin.from("contas_tiktokshop").upsert(linha);
  if (error) throw new Error(`Não consegui salvar a conta do TikTok Shop: ${error.message}`);
}

/** Devolve um token válido do TikTok Shop, renovando se faltar menos de 10 minutos. */
export async function tokenShop(admin: SupabaseClient, userId: string): Promise<{ token: string; conta: ContaShop }> {
  const { data, error } = await admin.from("contas_tiktokshop").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(`Erro ao ler a conta do TikTok Shop: ${error.message}`);
  if (!data) throw new ShopErro("sem_conta", "Nenhuma conta do TikTok Shop conectada.");
  const conta = data as ContaShop;

  if (new Date(conta.access_expira_em).getTime() - Date.now() > 10 * 60_000) return { token: conta.access_token, conta };
  if (new Date(conta.refresh_expira_em).getTime() < Date.now()) {
    throw new ShopErro("conexao_vencida", "A conexão com o TikTok Shop venceu.");
  }
  const novos = await renovarToken(conta.refresh_token);
  await salvarTokensShop(admin, userId, novos);
  return { token: novos.access_token, conta: { ...conta, access_token: novos.access_token } };
}
