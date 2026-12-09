import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  // O robô de publicação não tem login: a própria rota confere o segredo CRON_SECRET.
  if (request.nextUrl.pathname.startsWith("/api/cron/")) return NextResponse.next();
  // Páginas públicas exigidas pelo TikTok (abrem sem login): apresentação, termos e privacidade (PT e EN).
  if (["/bem-vindo", "/termos", "/privacidade", "/en/terms", "/en/privacy"].includes(request.nextUrl.pathname)) {
    return NextResponse.next();
  }
  // Arquivo de verificação de domínio do TikTok (fica em public/tiktok....txt).
  if (/^\/tiktok[\w-]*\.txt$/.test(request.nextUrl.pathname)) return NextResponse.next();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(list: { name: string; value: string; options?: CookieOptions }[]) {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isLogin = request.nextUrl.pathname.startsWith("/login");
  // Sem login, o endereço principal mostra a página de apresentação (o endereço continua "/").
  if (!user && request.nextUrl.pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/bem-vindo";
    return NextResponse.rewrite(url);
  }
  if (!user && !isLogin) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  if (user && isLogin) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  // Arquivos públicos (como a capa do login) não passam pelo login,
  // senão quem ainda não entrou seria mandado para /login em vez de ver a imagem.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|webp|svg|ico)$).*)"],
};
