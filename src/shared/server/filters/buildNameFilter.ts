import { escapeRegex } from "@/shared/utils/escapeRegex";

// Construim filtrul reutilizabil pentru căutarea după denumire.
// Permitem potrivirea parțială fără diferențierea majusculelor.
export function buildNameFilter(name: string) {
  const normalizedName = name.trim();

  // Evităm construirea unui filtru gol care ar putea
  // determina citirea tuturor documentelor din colecție.
  if (!normalizedName) {
    return null;
  }

  return {
    name: {
      $regex: escapeRegex(normalizedName),
      $options: "i",
    },
  };
}
