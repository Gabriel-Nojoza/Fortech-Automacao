import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { adicionarNaVitrine, listarVitrine, mensagemErroShop } from "@/lib/tiktokshop";
import { tokenShop } from "@/lib/tiktokshop-contas";

export const dynamic = "force-dynamic";

async function usuario() {
  const {
    data: { user },
  } = await createClient().auth.getUser();
  return user;
}

// GET  /api/tiktokshop/vitrine?pagina=...  → produtos da vitrine do afiliado
export async function GET(req: Request) {
  const user = await usuario();
  if (!user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  try {
    const { token } = await tokenShop(createAdminClient(), user.id);
    const pagina = new URL(req.url).searchParams.get("pagina") || undefined;
    return NextResponse.json(await listarVitrine(token, pagina));
  } catch (e) {
    return NextResponse.json({ error: mensagemErroShop(e) }, { status: 400 });
  }
}

// POST { link } → coloca o produto na vitrine pelo link copiado no TikTok Shop
export async function POST(req: Request) {
  const user = await usuario();
  if (!user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  const { link } = await req.json().catch(() => ({ link: "" }));
  if (typeof link !== "string" || !/^https?:\/\//i.test(link.trim())) {
    return NextResponse.json({ error: "Cole o link do produto (começa com https://)." }, { status: 400 });
  }
  try {
    const { token } = await tokenShop(createAdminClient(), user.id);
    await adicionarNaVitrine(token, link.trim());
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: mensagemErroShop(e) }, { status: 400 });
  }
}
