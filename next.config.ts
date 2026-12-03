import type { NextConfig } from "next";

// Cache Components is intentionally disabled: every admin page is per-request
// (session + salon-scoped data), so the classic dynamic rendering model fits.
const nextConfig: NextConfig = {
  serverExternalPackages: ["twilio", "google-auth-library", "@googleapis/calendar"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**.supabase.co" }],
  },
};

export default nextConfig;
