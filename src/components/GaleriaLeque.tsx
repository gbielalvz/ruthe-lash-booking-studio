import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";

import { Button } from "@/components/ui/button";
import { centroInicial, posicaoNoLeque, vizinho } from "@/lib/leque";

export interface FotoGaleria {
  id: string;
  titulo: string | null;
  imagem_url: string;
}

/** Parte da largura da carta que separa a da frente da vizinha; igual ao passo em styles.css. */
const PASSO = 0.62;

/** Intervalo entre os passos quando a foto escolhida está a mais de uma carta do centro. */
const ESPERA_PASSO_MS = 170;

/**
 * Fotos abertas em leque. A da frente mostra o nome do procedimento; as outras vêm para o centro
 * pelas setas, pelo teclado, tocando nelas ou deslizando o dedo. As posições ficam em styles.css.
 */
export function GaleriaLeque({ fotos }: { fotos: FotoGaleria[] }) {
  const total = fotos.length;
  const palco = useRef<HTMLUListElement>(null);
  const gesto = useRef<{ x: number; largura: number; fracao: number; ativo: boolean } | null>(null);
  const deslizou = useRef(false);
  const [giro, setGiro] = useState(() => ({ centro: centroInicial(total), antes: -1, alvo: -1 }));
  const [sobMouse, setSobMouse] = useState<number | null>(null);
  const centro = Math.min(giro.centro, Math.max(total - 1, 0));

  // Uma foto distante vem de carta em carta: assim ninguém cruza o leque pela frente.
  const falta = giro.alvo < 0 || giro.alvo >= total ? 0 : posicaoNoLeque(giro.alvo, centro, total);
  useEffect(() => {
    if (falta === 0) return;
    const espera = setTimeout(() => {
      const destino = vizinho(centro, falta > 0 ? 1 : -1, total);
      if (destino !== null) setGiro((g) => ({ ...g, centro: destino, antes: centro }));
    }, ESPERA_PASSO_MS);
    return () => clearTimeout(espera);
  }, [falta, centro, total]);

  // O leque já vem aberto do servidor. Só fecha para abrir de novo se ainda estiver fora da tela.
  useEffect(() => {
    const el = palco.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    el.dataset["fechado"] = "";
    const observador = new IntersectionObserver(
      ([entrada]) => {
        if (!entrada?.isIntersecting) return;
        delete el.dataset["fechado"];
        observador.disconnect();
      },
      { threshold: 0.2 },
    );
    observador.observe(el);
    return () => {
      delete el.dataset["fechado"];
      observador.disconnect();
    };
  }, []);

  const atual = fotos[centro];
  if (!atual) return null;

  const anterior = vizinho(centro, -1, total);
  const proxima = vizinho(centro, 1, total);
  const girar = (passo: 1 | -1, alvo = -1) => {
    const destino = vizinho(centro, passo, total);
    if (destino === null) return;
    delete palco.current?.dataset["fechado"];
    setSobMouse(null);
    setGiro({ centro: destino, antes: centro, alvo });
  };

  const aoTeclar = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    girar(e.key === "ArrowLeft" ? -1 : 1);
  };

  const aoTocar = (e: PointerEvent<HTMLUListElement>) => {
    deslizou.current = false;
    if (e.pointerType === "mouse" || !e.isPrimary || total < 2) return;
    const largura = e.currentTarget.querySelector("li")?.offsetWidth ?? 0;
    gesto.current = largura ? { x: e.clientX, largura, fracao: 0, ativo: false } : null;
  };

  const aoDeslizar = (e: PointerEvent<HTMLUListElement>) => {
    const g = gesto.current;
    if (!g || !e.isPrimary) return;
    const distancia = e.clientX - g.x;
    if (!g.ativo) {
      if (Math.abs(distancia) < 8) return;
      g.ativo = true;
      deslizou.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.dataset["arrastando"] = "";
    }
    const naPonta = distancia > 0 ? anterior === null : proxima === null;
    const fracao = (distancia / (g.largura * PASSO)) * (naPonta ? 0.2 : 1);
    g.fracao = Math.max(-1, Math.min(1, fracao));
    e.currentTarget.style.setProperty("--arraste", g.fracao.toFixed(3));
  };

  const aoSoltar = (e: PointerEvent<HTMLUListElement>) => {
    const g = gesto.current;
    gesto.current = null;
    if (!g?.ativo) return;
    delete e.currentTarget.dataset["arrastando"];
    e.currentTarget.style.removeProperty("--arraste");
    if (e.type === "pointerup" && Math.abs(g.fracao) > 0.25) {
      girar(g.fracao > 0 ? -1 : 1);
    }
  };

  return (
    <div role="group" aria-label="Fotos da galeria" onKeyDown={aoTeclar}>
      <div className="leque -mx-4 sm:-mx-6">
        <ul
          ref={palco}
          className="leque-palco"
          onPointerDown={aoTocar}
          onPointerMove={aoDeslizar}
          onPointerUp={aoSoltar}
          onPointerCancel={aoSoltar}
          onPointerLeave={() => setSobMouse(null)}
        >
          {fotos.map((f, i) => {
            const posicao = posicaoNoLeque(i, centro, total);
            // Quem dá a volta por trás troca de lado sem deslizar; está escondida nesse momento.
            const deuAVolta =
              giro.antes >= 0 && Math.abs(posicaoNoLeque(i, giro.antes, total) - posicao) > 1;
            const empurrao =
              sobMouse === null || posicao === sobMouse ? 0 : Math.sign(posicao - sobMouse);
            return (
              <li
                key={f.id}
                className="leque-carta"
                aria-hidden={posicao !== 0}
                data-distancia={Math.abs(posicao)}
                data-volta={deuAVolta || undefined}
                data-erguida={posicao === sobMouse || undefined}
                style={
                  {
                    "--posicao": posicao,
                    "--empurrao": empurrao,
                    zIndex: total - Math.abs(posicao),
                  } as CSSProperties
                }
                onPointerEnter={(e) => e.pointerType === "mouse" && setSobMouse(posicao)}
                onClick={() => !deslizou.current && posicao !== 0 && girar(posicao > 0 ? 1 : -1, i)}
              >
                <div className="leque-moldura">
                  <img
                    src={f.imagem_url}
                    alt={f.titulo || "Resultado de procedimento"}
                    loading="lazy"
                    draggable={false}
                    className="aspect-square w-full rounded-xl bg-secondary object-cover"
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mx-auto mt-6 grid max-w-md grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
        <Seta
          rotulo="Foto anterior"
          fim={anterior === null}
          total={total}
          aoClicar={() => girar(-1)}
        >
          <ChevronLeft className="size-5" />
        </Seta>
        <div className="col-start-2 text-center" aria-live="polite">
          <p className="font-display text-2xl font-medium leading-tight text-primary sm:text-3xl">
            {atual.titulo || "Resultado de procedimento"}
          </p>
          {total > 1 && (
            <p className="mt-1 text-sm text-muted-foreground">
              Foto {centro + 1} de {total}
            </p>
          )}
        </div>
        <Seta rotulo="Próxima foto" fim={proxima === null} total={total} aoClicar={() => girar(1)}>
          <ChevronRight className="size-5" />
        </Seta>
      </div>
    </div>
  );
}

function Seta({
  rotulo,
  fim,
  total,
  aoClicar,
  children,
}: {
  rotulo: string;
  fim: boolean;
  total: number;
  aoClicar: () => void;
  children: ReactNode;
}) {
  if (total < 2) return null;
  return (
    <Button
      type="button"
      variant="outline"
      aria-label={rotulo}
      aria-disabled={fim}
      className="size-12 rounded-full p-0 aria-disabled:opacity-40"
      onClick={aoClicar}
    >
      {children}
    </Button>
  );
}
