import type { NextConfig } from "next";

// 모든 화면이 로그인 상태와 DB 데이터에 따라 달라지므로 Cache Components 없이 요청마다 렌더링한다.
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
