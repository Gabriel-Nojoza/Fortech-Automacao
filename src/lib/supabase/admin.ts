import { createClient } from "@supabase/supabase-js";

// Cliente com a service_role key: ignora as regras de acesso (RLS).
// SÓ PARA O SERVIDOR (rotas /api). Nunca importe numa tela "use client" e nunca exponha esta chave.
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !chave) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY no servidor.");
  return createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
}
