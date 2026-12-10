import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/api/generate-meal": ["./app/prompts/meal-suggestion.md"],
  },
};

export default nextConfig;
