import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { urlPublica } from "@/lib/url";
import { mensagemErroShop, urlAutorizacao } from "@/lib/tiktokshop";

export const dynamic = "force-dynamic";

// Leva a pessoa para a tela do TikTok Shop, onde ela autoriza o painel a postar vídeos com produto.
export async function GET(req: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(urlPublica("/login", req));

  try {
    // "state" aleatório num cookie: na volta conferimos que o pedido saiu daqui (proteção CSRF)
    const state = randomBytes(24).toString("hex");
    const res = NextResponse.redirect(urlAutorizacao(state));
    res.cookies.set("tts_state", state, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 900 });
    return res;
  } catch (e) {
    const url = urlPublica("/conta", req);
    url.searchParams.set("erro", mensagemErroShop(e));
    return NextResponse.redirect(url);
  }
}
