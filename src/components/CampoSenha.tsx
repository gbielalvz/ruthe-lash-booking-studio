import { Eye, EyeOff } from "lucide-react";
import { type ComponentProps, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function CampoSenha({
  id,
  rotulo,
  ajuda,
  ...props
}: Omit<ComponentProps<typeof Input>, "type" | "id"> & {
  id: string;
  rotulo: string;
  ajuda?: string;
}) {
  const [visivel, setVisivel] = useState(false);
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{rotulo}</Label>
      <div className="relative">
        <Input
          id={id}
          type={visivel ? "text" : "password"}
          required
          className="h-12 pr-12 text-base md:text-base"
          autoCapitalize="none"
          spellCheck={false}
          {...(ajuda ? { "aria-describedby": `${id}-ajuda` } : {})}
          {...props}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="absolute right-1 top-1 h-10 w-10"
          aria-label={visivel ? "Esconder a senha" : "Mostrar a senha"}
          onClick={() => setVisivel((v) => !v)}
        >
          {visivel ? <EyeOff /> : <Eye />}
        </Button>
      </div>
      {ajuda && (
        <p id={`${id}-ajuda`} className="text-sm text-muted-foreground">
          {ajuda}
        </p>
      )}
    </div>
  );
}
