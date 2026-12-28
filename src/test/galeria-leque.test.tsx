import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { GaleriaLeque } from "@/components/GaleriaLeque";
import { centroInicial, posicaoNoLeque, vizinho } from "@/lib/leque";

const fotos = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: String(i),
    titulo: `Foto ${"ABCDEFGHIJ"[i]}`,
    imagem_url: `/${i}.jpg`,
  }));

describe("posições do leque", () => {
  it("distribui sete fotos em volta da primeira", () => {
    const p = fotos(7).map((_, i) => posicaoNoLeque(i, 0, 7));
    expect(p).toEqual([0, 1, 2, 3, -3, -2, -1]);
  });

  it("só troca de lado a carta que está escondida (além da segunda posição)", () => {
    for (const total of [7, 8, 9, 12]) {
      for (let centro = 0; centro < total; centro++) {
        for (let i = 0; i < total; i++) {
          const antes = posicaoNoLeque(i, centro, total);
          const depois = posicaoNoLeque(i, vizinho(centro, 1, total)!, total);
          if (Math.abs(antes - depois) > 1) {
            expect(Math.min(Math.abs(antes), Math.abs(depois))).toBeGreaterThan(2);
          }
        }
      }
    }
  });

  it("com poucas fotos tem pontas e começa no meio", () => {
    expect(centroInicial(5)).toBe(2);
    expect(vizinho(0, -1, 5)).toBeNull();
    expect(vizinho(4, 1, 5)).toBeNull();
    expect(vizinho(6, 1, 7)).toBe(0);
    expect(vizinho(0, -1, 7)).toBe(6);
  });
});

describe("GaleriaLeque", () => {
  it("passa pelas setas, dá a volta e só expõe a foto da frente ao leitor de tela", () => {
    render(<GaleriaLeque fotos={fotos(7)} />);
    expect(screen.getAllByRole("img")).toHaveLength(1);
    expect(screen.getByRole("img", { name: "Foto A" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Foto anterior" }));
    expect(screen.getByRole("img", { name: "Foto G" })).toBeInTheDocument();
    expect(screen.getByText("Foto 7 de 7")).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("button", { name: "Próxima foto" }), { key: "ArrowRight" });
    expect(screen.getByRole("img", { name: "Foto A" })).toBeInTheDocument();
  });

  it("traz para a frente a foto clicada, uma carta por vez", () => {
    vi.useFakeTimers();
    render(<GaleriaLeque fotos={fotos(7)} />);
    fireEvent.click(screen.getByAltText("Foto C"));
    expect(screen.getByRole("img", { name: "Foto B" })).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(200));
    expect(screen.getByRole("img", { name: "Foto C" })).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByRole("img", { name: "Foto C" })).toBeInTheDocument();
    vi.useRealTimers();
  });

  it("para na ponta, esconde as setas com uma foto e aceita galeria vazia ou reduzida", () => {
    const { rerender, container } = render(<GaleriaLeque fotos={fotos(3)} />);
    const proxima = screen.getByRole("button", { name: "Próxima foto" });
    fireEvent.click(proxima);
    fireEvent.click(proxima);
    expect(screen.getByText("Foto 3 de 3")).toBeInTheDocument();
    expect(proxima).toHaveAttribute("aria-disabled", "true");
    rerender(<GaleriaLeque fotos={fotos(1)} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("img", { name: "Foto A" })).toBeInTheDocument();
    rerender(<GaleriaLeque fotos={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
