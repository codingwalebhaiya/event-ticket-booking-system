import "dotenv/config";

export class EnvConfig {
  public static readonly NODE_ENV: string =
    process.env.NODE_ENV ?? "development";
  public static readonly IS_PRODUCTION: boolean =
    EnvConfig.NODE_ENV === "production";
  public static readonly PORT: number = Number(process.env.PORT) || 5000;
  public static readonly DATABASE_URL: string = process.env.DATABASE_URL ?? "";
  // `JWT_SECRET` / `REFRESH_SECRET` are accepted as aliases for the
  // access / refresh secrets so either naming scheme works in `.env`.
  public static readonly JWT_ACCESS_SECRET: string =
    process.env.JWT_ACCESS_SECRET ??
    process.env.JWT_SECRET ??
    "eventhub-dev-access-secret";
  public static readonly JWT_REFRESH_SECRET: string =
    process.env.JWT_REFRESH_SECRET ??
    process.env.REFRESH_SECRET ??
    "eventhub-dev-refresh-secret";
  public static readonly CORS_ORIGIN: string =
    process.env.CORS_ORIGIN ?? "http://localhost:5173";
  public static readonly BCRYPT_SALT_ROUNDS: number = 10;
}
