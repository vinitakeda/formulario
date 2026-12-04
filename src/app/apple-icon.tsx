import { ImageResponse } from "next/og";
import { getSymbolDataUrl, SYMBOL_RATIO } from "@/lib/brand-image";

export const dynamic = "force-static";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default async function AppleIcon() {
  const src = await getSymbolDataUrl();
  const w = 116;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#102a43",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} width={w} height={w * SYMBOL_RATIO} alt="" />
      </div>
    ),
    size,
  );
}
