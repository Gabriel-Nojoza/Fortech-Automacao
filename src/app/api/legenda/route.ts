import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const { nome, descricao, preco, link, tom } = await req.json();
  if (!nome) return NextResponse.json({ error: "Informe o nome do produto" }, { status: 400 });

  const prompt = `Você escreve legendas de TikTok que vendem, em português do Brasil.
Produto: ${nome}
Descrição: ${descricao || "-"}
Preço: ${preco || "-"}
Link/onde comprar: ${link || "-"}
Tom desejado: ${tom || "animado e direto"}

Regras:
- Gancho forte na primeira linha (é o que aparece antes do "mais").
- 2 a 4 linhas curtas, com 1 a 3 emojis no total.
- Termine com uma chamada para ação (ex.: "link na bio", "chama no direct").
- Se houver preço, cite.
- Depois, uma linha com 4 a 6 hashtags relevantes (misture amplas e de nicho; inclua #tiktokmefezcomprar se fizer sentido).
- Nada de promessas falsas ou exageradas.
- "titulo": até 80 caracteres, sem hashtags.

Responda APENAS com JSON: {"titulo": "...", "legenda": "texto da legenda\\n\\n#hashtags"}`;

  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      response_format: { type: "json_object" },
      temperature: 0.8,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!r.ok) {
    const txt = await r.text();
    return NextResponse.json({ error: `Falha na IA: ${txt.slice(0, 200)}` }, { status: 502 });
  }

  const json = await r.json();
  try {
    const out = JSON.parse(json.choices[0].message.content);
    return NextResponse.json({
      titulo: String(out.titulo ?? "").slice(0, 90),
      legenda: String(out.legenda ?? "").slice(0, 2200),
    });
  } catch {
    return NextResponse.json({ error: "A IA respondeu num formato inesperado. Tente de novo." }, { status: 502 });
  }
}
