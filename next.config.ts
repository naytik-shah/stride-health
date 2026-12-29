import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Tests use their own build folder so they never disturb a running dev server.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // PGlite is the local development database. It must stay outside the bundle.
  serverExternalPackages: ["@electric-sql/pglite", "sarvamai"],
  devIndicators: false,
  poweredByHeader: false,
  // Without this, "npm run dev" prints every form in the terminal, passwords included.
  logging: { serverFunctions: false },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=()" },
        ],
      },
      {
        source: "/d/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
};

export default nextConfig;
