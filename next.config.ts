import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Redirecționăm adresele salvate înainte de reorganizare.
  async redirects() {
    const aliases = [
      ["/angajati", "/hr/angajati"],
      ["/proiecte", "/organizare/proiecte"],
      ["/necesar", "/aprovizionare/cereri-materiale"],
      ["/intrari", "/aprovizionare/achizitii"],
      ["/predare", "/miscari/predare"],
      ["/retur", "/miscari/retur"],
      ["/echipament-it", "/inventar/echipamente-it"],
      ["/tablete", "/inventar/echipamente-it?categorie=tablete"],
      ["/telefoane", "/inventar/echipamente-it?categorie=telefoane"],
      ["/echipament-it/:id", "/inventar/echipamente-it/:id"],
      ["/tablete/:id", "/inventar/echipamente-it/:id"],
      ["/telefoane/:id", "/inventar/echipamente-it/:id"],
    ];
    return aliases.map(([source, destination]) => ({ source, destination, permanent: false }));
  },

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
