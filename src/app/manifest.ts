import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${site.name} | ${site.role}`,
    short_name: site.name,
    description: site.description,
    start_url: `${site.basePath}/`,
    display: "standalone",
    background_color: "#102a43",
    theme_color: "#102a43",
    lang: "pt-BR",
    icons: [
      { src: `${site.basePath}/icon`, sizes: "512x512", type: "image/png" },
      { src: `${site.basePath}/apple-icon`, sizes: "180x180", type: "image/png" },
    ],
  };
}
