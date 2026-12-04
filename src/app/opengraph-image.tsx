import { ImageResponse } from "next/og";
import { getSymbolDataUrl, SYMBOL_RATIO } from "@/lib/brand-image";
import { site } from "@/lib/site";

export const dynamic = "force-static";

export const alt = `${site.name} | ${site.role}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  const src = await getSymbolDataUrl();
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          padding: "0 90px",
          gap: 70,
          color: "#f6f2ea",
          background: "radial-gradient(circle at 85% 20%, #2c7a7b 0%, #102a43 45%, #071422 100%)",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} width={300} height={300 * SYMBOL_RATIO} alt="" />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 26, letterSpacing: 8, color: "#7cc4c4", textTransform: "uppercase" }}>
            {site.role}
          </div>
          <div style={{ fontSize: 92, fontWeight: 700, lineHeight: 1.05, marginTop: 18 }}>{site.name}</div>
          <div style={{ fontSize: 32, marginTop: 26, opacity: 0.85, maxWidth: 640 }}>
            Consultoria de posicionamento e marca pessoal. Agende sua reunião.
          </div>
        </div>
      </div>
    ),
    size,
  );
}
