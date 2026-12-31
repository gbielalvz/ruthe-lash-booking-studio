import { describe, expect, it } from "vitest";

import { conferirChave } from "@/integrations/supabase/client.server";

describe("conferirChave", () => {
  it("aceita a chave e tira espaços e quebras de linha das pontas", () => {
    expect(conferirChave(" sb_secret_abc-123_X\n")).toBe("sb_secret_abc-123_X");
  });
  it("recusa ausência, chave escondida e chave pública, sem mostrar o valor", () => {
    for (const ruim of [
      undefined,
      "",
      "sb_secret_XAR••••••",
      "sb_secret_XAR····",
      "sb_publishable_abc",
    ]) {
      expect(() => conferirChave(ruim)).toThrow("SUPABASE_SECRET_KEY");
    }
    expect(() => conferirChave("sb_secret_XAR•••")).toThrow(/^(?!.*XAR)/);
  });
});
