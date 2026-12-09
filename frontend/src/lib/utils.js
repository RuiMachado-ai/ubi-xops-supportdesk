import { clsx } from "clsx"
import { twMerge } from "tailwind-merge"

// Junta classes CSS e resolve conflitos do Tailwind. Usada pelos componentes do shadcn/ui.
export function cn(...inputs) {
  return twMerge(clsx(inputs))
}
