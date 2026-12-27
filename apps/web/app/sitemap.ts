import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: "https://gym-platform-eight.vercel.app/login",
      lastModified: new Date(),
    },
  ];
}
