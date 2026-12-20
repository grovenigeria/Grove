import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://grove.gifts";
  const routes = [
    "",
    "/how-it-works",
    "/features",
    "/for-creators",
    "/for-groups",
    "/for-occasions",
    "/security",
    "/pricing",
    "/faq",
    "/about",
    "/contact",
    "/help",
    "/demo",
    "/terms",
    "/privacy",
    "/refund-policy",
    "/community-guidelines",
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: route === "" ? "weekly" : "monthly",
    priority: route === "" ? 1 : 0.7,
  }));
}
