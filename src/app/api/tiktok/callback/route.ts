import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { urlPublica } from "@/lib/url";
import { createAdminClient } from "@/lib/supabase/admin";
import { buscarUsuario, mensagemErro, trocarCodigo } from "@/lib/tiktok";
import { salvarTokens } from "@/lib/tiktok-contas";

export const dynamic = "force-dynamic";

// Volta do TikTok depois que a loja autorizou (ou recusou) o painel.
export async function GET(req: NextRequest) {
  const volta = (params: Record<string, string>) => {
    const url = urlPublica("/conta", req);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    const res = NextResponse.redirect(url);
    res.cookies.delete("tt_state");
    return res;
  };

  const p = req.nextUrl.searchParams;
  if (p.get("error")) return volta({ erro: `O TikTok não autorizou: ${p.get("error_description") || p.get("error")}` });

  const state = p.get("state");
  if (!state || state !== req.cookies.get("tt_state")?.value) {
    return volta({ erro: "Pedido de conexão inválido ou expirado. Tente conectar de novo." });
  }
  const code = p.get("code");
  if (!code) return volta({ erro: "O TikTok não devolveu o código de autorização." });

  const escopos = (p.get("scopes") || "").split(",");
  if (!escopos.includes("video.publish")) {
    return volta({ erro: "Para agendar vídeos, aceite a permissão de publicar vídeos na tela do TikTok." });
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(urlPublica("/login", req));

  try {
    const tokens = await trocarCodigo(code);
    const perfil = await buscarUsuario(tokens.access_token).catch(() => null);
    await salvarTokens(createAdminClient(), user.id, tokens, {
      nome: perfil?.display_name ?? null,
      avatar_url: perfil?.avatar_url ?? null,
    });
    return volta({ conectado: "1" });
  } catch (e) {
    return volta({ erro: mensagemErro(e) });
  }
}
