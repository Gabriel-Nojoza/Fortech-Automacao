import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { revogarToken } from "@/lib/tiktok";

export const dynamic = "force-dynamic";

// Desconecta a conta TikTok da loja: revoga o acesso no TikTok e apaga os tokens.
export async function POST() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const admin = createAdminClient();
  const { data } = await admin.from("contas_tiktok").select("access_token").eq("user_id", user.id).maybeSingle();
  if (data?.access_token) await revogarToken(data.access_token).catch(() => {});
  const { error } = await admin.from("contas_tiktok").delete().eq("user_id", user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
