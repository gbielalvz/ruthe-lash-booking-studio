import { describe, expect, it } from "vitest";

import { textoDoErro } from "@/lib/erros";

describe("textoDoErro", () => {
  it.each([
    "TypeError: Failed to fetch",
    "TypeError: Load failed",
    "TypeError: NetworkError when attempting to fetch resource.",
  ])("explica a falta de internet em português: %s", (message) => {
    expect(textoDoErro({ message })).toBe("Sem conexão com a internet. Confira e tente de novo.");
  });

  it("mantém a mensagem do banco, que já vem pronta", () => {
    const message = "Este horário acabou de ser ocupado. Escolha outro.";
    expect(textoDoErro({ message })).toBe(message);
  });
});
