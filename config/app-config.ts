import { getBuildEnv } from "../utils/build-env";

const buildEnv = getBuildEnv();

export const API_BASE_URL =
  buildEnv === "dev" ? "https://videocache.vercel.app" : "https://video-cache.com";
