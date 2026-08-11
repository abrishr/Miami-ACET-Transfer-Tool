import type { NextConfig } from "next";

/**
 * GitHub project pages live at https://<user>.github.io/<repo>/
 * so we prefix assets with /<repo> in CI. Local `npm run dev` stays at /.
 *
 * Override with BASE_PATH (e.g. BASE_PATH= or BASE_PATH=/my-repo).
 */
function resolveBasePath(): string {
  if (process.env.BASE_PATH !== undefined) {
    return process.env.BASE_PATH;
  }

  if (process.env.GITHUB_ACTIONS === "true") {
    const repo = process.env.GITHUB_REPOSITORY?.split("/")[1] ?? "";
    if (repo && !repo.endsWith(".github.io")) {
      return `/${repo}`;
    }
  }

  return "";
}

const basePath = resolveBasePath();

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  basePath,
  assetPrefix: basePath || undefined,
};

export default nextConfig;
