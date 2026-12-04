import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Símbolo da marca em base64 para usar nas imagens geradas (ImageResponse).
export async function getSymbolDataUrl() {
  const data = await readFile(join(process.cwd(), "public", "simbolo.png"));
  return `data:image/png;base64,${data.toString("base64")}`;
}

// Proporção original do símbolo: 626 x 454
export const SYMBOL_RATIO = 454 / 626;
