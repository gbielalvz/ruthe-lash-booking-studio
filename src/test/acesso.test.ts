import { describe, expect, it } from "vitest";

import { caminhoSeguro } from "@/lib/acesso";
import { textoDoErroDeAcesso } from "@/lib/erros";

describe("para onde a pessoa volta depois de entrar", () => {
  it("aceita páginas do próprio site", () => {
    for (const c of ["/", "/minha-conta", "/agendar?servico=1&data=2027-01-05#resumo"])
      expect(caminhoSeguro(c)).toBe(c);
  });

  it("recusa endereços de fora, mesmo disfarçados", () => {
    for (const c of [
      "https://golpe.exemplo",
      "//golpe.exemplo",
      "/\\golpe.exemplo",
      "/\t/golpe.exemplo",
      "javascript:alert(1)",
      "",
      undefined,
      ["/admin"],
    ])
      expect(caminhoSeguro(c)).toBeUndefined();
  });
});

describe("mensagens de erro do login", () => {
  it("traduz os casos conhecidos", () => {
    expect(
      textoDoErroDeAcesso({ code: "invalid_credentials", message: "Invalid login credentials" }),
    ).toBe("E-mail ou senha não conferem.");
  });

  it("explica a falta de internet e nunca mostra o texto em inglês", () => {
    expect(textoDoErroDeAcesso({ message: "Failed to fetch" })).toContain("Sem conexão");
    expect(textoDoErroDeAcesso({ code: "unexpected_failure", message: "Database error" })).toBe(
      "Não foi possível concluir agora. Tente de novo em instantes.",
    );
  });
});
