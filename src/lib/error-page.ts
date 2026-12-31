// Última saída, quando nem o site consegue montar a página: HTML solto, sem depender de mais nada.
export function renderErrorPage(): string {
  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <title>Esta página não carregou | Ruthe Cristina — Lash Design</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      body { font: 16px/1.6 "Plus Jakarta Sans", system-ui, -apple-system, sans-serif; background: #FAF6F0; color: #402315; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; box-sizing: border-box; text-align: center; }
      main { max-width: 28rem; }
      h1 { font: 500 2.25rem/1.15 "Cormorant Garamond", Georgia, serif; margin: 0 0 0.75rem; }
      p { margin: 0 0 1.75rem; }
      .acoes { display: flex; gap: 0.75rem; justify-content: center; flex-wrap: wrap; }
      a, button { padding: 0.625rem 1.5rem; border-radius: 999px; font: inherit; font-weight: 500; cursor: pointer; text-decoration: none; border: 1px solid #402315; background: #402315; color: #FAF6F0; }
      a { background: transparent; color: #402315; border-color: #C59C6D; }
      :focus-visible { outline: 3px solid #895F34; outline-offset: 2px; }
    </style>
  </head>
  <body>
    <main>
      <h1>Esta página não carregou</h1>
      <p>Algo deu errado do nosso lado. Tente novamente ou volte ao início.</p>
      <div class="acoes">
        <button onclick="location.reload()">Tentar novamente</button>
        <a href="/">Ir para o início</a>
      </div>
    </main>
  </body>
</html>`;
}
