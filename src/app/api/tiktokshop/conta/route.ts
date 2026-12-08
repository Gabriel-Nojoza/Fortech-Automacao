import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

// Diz se a loja tem o TikTok Shop conectado (sem devolver os tokens).
export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const configurado = !!(process.env.TIKTOKSHOP_APP_KEY && process.env.TIKTOKSHOP_APP_SECRET);
  const { data, error } = await createAdminClient()
    .from("contas_tiktokshop")
    .select("nome, regiao, refresh_expira_em, conectado_em")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) {
    // tabela ainda não criada (SQL 004 não rodou)
    return NextResponse.json({ configurado, conectado: false, erro: "Falta rodar o supabase/004_tiktokshop_afiliado.sql." });
  }
  if (!data) return NextResponse.json({ configurado, conectado: false });
  const vencida = new Date(data.refresh_expira_em).getTime() < Date.now();
  return NextResponse.json({
    configurado,
    conectado: !vencida,
    nome: data.nome,
    regiao: data.regiao,
    erro: vencida ? "A conexão com o TikTok Shop venceu. Conecte de novo." : undefined,
  });
}
