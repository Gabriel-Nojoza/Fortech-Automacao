import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { urlPublica } from "@/lib/url";
import { urlAutorizacao, mensagemErro } from "@/lib/tiktok";

export const dynamic = "force-dynamic";

// Leva a loja para a tela de login do TikTok, onde ela autoriza o painel a postar na conta dela.
export async function GET(req: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(urlPublica("/login", req));

  try {
    // "state" aleatório guardado num cookie: na volta conferimos que o pedido saiu daqui (proteção CSRF)
    const state = randomBytes(24).toString("hex");
    const res = NextResponse.redirect(urlAutorizacao(state));
    res.cookies.set("tt_state", state, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 600 });
    return res;
  } catch (e) {
    const url = urlPublica("/conta", req);
    url.searchParams.set("erro", mensagemErro(e));
    return NextResponse.redirect(url);
  }
}
