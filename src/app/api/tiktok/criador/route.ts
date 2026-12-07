import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { TikTokErro, consultarCriador, mensagemErro } from "@/lib/tiktok";
import { tokenValido } from "@/lib/tiktok-contas";

export const dynamic = "force-dynamic";

// Dados ATUAIS da conta TikTok da loja (o TikTok exige consultar ao abrir a tela de postagem):
// apelido, foto, opções de privacidade, interações desativadas e duração máxima do vídeo.
// Os tokens nunca saem do servidor.
export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  let admin;
  try {
    admin = createAdminClient();
  } catch (e) {
    return NextResponse.json({ conectado: false, erro: (e as Error).message });
  }

  try {
    const { token, conta } = await tokenValido(admin, user.id);
    const c = await consultarCriador(token);
    return NextResponse.json({
      conectado: true,
      nome: c.creator_nickname || conta.nome,
      usuario: c.creator_username,
      avatar: c.creator_avatar_url || conta.avatar_url,
      opcoesPrivacidade: c.privacy_level_options ?? [],
      comentarioDesativado: !!c.comment_disabled,
      duetoDesativado: !!c.duet_disabled,
      costuraDesativada: !!c.stitch_disabled,
      duracaoMaxima: c.max_video_post_duration_sec ?? null,
    });
  } catch (e) {
    if (e instanceof TikTokErro && e.codigo === "sem_conta") return NextResponse.json({ conectado: false });
    // conectada, mas o TikTok disse que agora não dá para postar (limite, bloqueio...) ou a conexão venceu
    const precisaReconectar = e instanceof TikTokErro && ["access_token_invalid", "scope_not_authorized", "invalid_grant"].includes(e.codigo);
    return NextResponse.json({ conectado: !precisaReconectar, podePostar: false, erro: mensagemErro(e) });
  }
}
