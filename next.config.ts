import type { NextConfig } from "next";

// Domaine Supabase (Storage) lu dans l'environnement : jamais en dur.
const supabaseHost = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
  } catch {
    return null;
  }
})();

const nextConfig: NextConfig = {
  // Autorise quality={85} et quality={90} sur next/image (sinon Next retombe sur 75).
  images: {
    qualities: [75, 85, 90],
    remotePatterns: supabaseHost ? [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/**" }] : [],
  },
  async redirects() {
    return [{ source: "/retours", destination: "/livraison", permanent: true }];
  },
};

export default nextConfig;
