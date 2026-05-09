export type AppConfig = {
  lumioApiBaseUrl: string;
  jwtSecret?: string;
  jwtPublicKey?: string;
  databaseUrl?: string;
  localMode: boolean;
  openaiApiKey?: string;
  openaiBaseUrl: string;
  geminiApiKey?: string;
  export: {
    maxSlices: number;
    maxCanvasPixels: number;
    maxSourceBytes: number;
    inlineTimeoutMs: number;
    psdEnabled: boolean;
    aiSegmentEnabled: boolean;
  };
  s3: {
    endpoint?: string;
    region: string;
    bucket?: string;
    accessKeyId?: string;
    secretAccessKey?: string;
    publicBaseUrl?: string;
  };
};

export function getAppConfig(env: Record<string, string | undefined> = process.env): AppConfig {
  return {
    lumioApiBaseUrl: env.LUMIO_API_BASE_URL || "https://api.lumio.games",
    jwtSecret: env.JWT_SECRET,
    jwtPublicKey: env.JWT_PUBLIC_KEY,
    databaseUrl: env.DATABASE_URL,
    localMode: env.LUMIO_LOCAL_MODE === "true",
    openaiApiKey: env.OPENAI_API_KEY,
    openaiBaseUrl: normalizeBaseUrl(env.OPENAI_BASE_URL || "https://api.openai.com"),
    geminiApiKey: env.GEMINI_API_KEY,
    export: {
      maxSlices: parsePositiveInt(env.EXPORT_MAX_SLICES, 128),
      maxCanvasPixels: parsePositiveInt(env.EXPORT_MAX_CANVAS_PIXELS, 67_108_864),
      maxSourceBytes: parsePositiveInt(env.EXPORT_MAX_SOURCE_BYTES, 104_857_600),
      inlineTimeoutMs: parsePositiveInt(env.EXPORT_INLINE_TIMEOUT_MS, 45_000),
      psdEnabled: env.PSD_EXPORT_ENABLED !== "false",
      aiSegmentEnabled: env.ASSET_EDITOR_AI_SEGMENT_ENABLED === "true"
    },
    s3: {
      endpoint: env.S3_ENDPOINT,
      region: env.S3_REGION || "auto",
      bucket: env.S3_BUCKET,
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      publicBaseUrl: env.S3_PUBLIC_BASE_URL
    }
  };
}

export function requireEnv(value: string | undefined, name: string): string {
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

function normalizeBaseUrl(value: string): string {
  return value.replace(/\/+$/, "");
}

function parsePositiveInt(value: string | undefined, fallback: number): number {
  if (!value) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}
