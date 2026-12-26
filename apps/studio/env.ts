import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

export const env = createEnv({
  server: {
    ELECTRON_RENDERER_URL: z.url().optional(),
    YTD_REMOTE_PORT: z.coerce.number().int().min(1).max(65535).default(47831),
  },
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
});
