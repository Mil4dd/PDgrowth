import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PDgrowth Patient Support",
    short_name: "PDgrowth",
    description: "سامانه ارتباط والدین، پزشکان و تیم پشتیبانی PDgrowth",
    start_url: "/",
    display: "standalone",
    background_color: "#f6faf7",
    theme_color: "#277b77",
    lang: "fa",
    dir: "rtl",
    icons: [
      { src: "/app-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/app-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
