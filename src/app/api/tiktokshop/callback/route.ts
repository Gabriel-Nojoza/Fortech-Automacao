import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { urlPublica } from "@/lib/url";
import { mensagemErroShop, trocarCodigo } from "@/lib/tiktokshop";
import { salvarTokensShop } from "@/lib/tiktokshop-contas";

export const dynamic = "force-dynamic";

// Volta do TikTok Shop depois que a pessoa autorizou (ou recusou) o painel.
// Este endereço precisa ser o mesmo cadastrado no Partner Center (TIKTOKSHOP_REDIRECT_URI).
export async function GET(req: NextRequest) {
  const volta = (params: Record<string, string>) => {
    const url = urlPublica("/conta", req);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    const res = NextResponse.redirect(url);
    res.cookies.delete("tts_state");
    return res;
  };

  const p = req.nextUrl.searchParams;
  if (p.get("error")) return volta({ erro: `O TikTok Shop não autorizou: ${p.get("error_description") || p.get("error")}` });

  const state = p.get("state");
  if (!state || state !== req.cookies.get("tts_state")?.value) {
    return volta({ erro: "Pedido de conexão do TikTok Shop inválido ou expirado. Tente conectar de novo." });
  }
  const code = p.get("code") || p.get("auth_code");
  if (!code) return volta({ erro: "O TikTok Shop não devolveu o código de autorização." });

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(urlPublica("/login", req));

  try {
    const tokens = await trocarCodigo(code);
    await salvarTokensShop(createAdminClient(), user.id, tokens);
    return volta({ shop: "1" });
  } catch (e) {
    return volta({ erro: mensagemErroShop(e) });
  }
}
