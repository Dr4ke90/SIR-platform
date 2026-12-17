import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Documentele și șabloanele trec prin API înainte de servirea fișierelor statice.
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/templates/:fileName.docx", destination: "/api/files/:fileName" },
        { source: "/uploads/:parts*", destination: "/api/documents/:parts*" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  reactCompiler: true,
};

export default nextConfig;
