import markAsset from "@/assets/ruthe_cristina_mark.png.asset.json";
import { cn } from "@/lib/utils";

/** Selo redondo com o monograma. O respiro interno evita que os cílios do "R" encostem na borda. */
export function SeloMonograma({ className, alt = "" }: { className?: string; alt?: string }) {
  return (
    <div
      className={cn(
        "flex aspect-square items-center justify-center rounded-full border border-gold/60 bg-background",
        className,
      )}
    >
      <img src={markAsset.url} alt={alt} className="h-[62%] w-[62%] object-contain" />
    </div>
  );
}
