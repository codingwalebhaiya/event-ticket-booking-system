import type { NextFunction, Request, RequestHandler, Response } from "express";
import jwt from "jsonwebtoken";
import { EnvConfig } from "../config/.env.js";
import { AppError } from "../errors/AppError.js";
import type { JwtPayload } from "../types/auth.types.js";

export class AuthenticateMiddleware {
  /** Access token from the httpOnly cookie first, Bearer header as fallback. */
  public static getAccessToken(req: Request): string | undefined {
    const fromCookie = req.cookies?.accessToken as string | undefined;
    if (typeof fromCookie === "string" && fromCookie.length > 0) {
      return fromCookie;
    }

    const authorization = req.headers.authorization;
    if (authorization?.startsWith("Bearer ")) {
      return authorization.split(" ")[1];
    }

    return undefined;
  }

  public static getRefreshToken(req: Request): string | undefined {
    const fromCookie = req.cookies?.refreshToken as string | undefined;
    return typeof fromCookie === "string" && fromCookie.length > 0
      ? fromCookie
      : undefined;
  }

  public static verifyAccessToken(token: string): JwtPayload {
    try {
      return jwt.verify(token, EnvConfig.JWT_ACCESS_SECRET) as JwtPayload;
    } catch {
      throw new AppError("Invalid or expired access token", 401);
    }
  }

  public static verifyRefreshToken(token: string): JwtPayload {
    try {
      return jwt.verify(token, EnvConfig.JWT_REFRESH_SECRET) as JwtPayload;
    } catch {
      throw new AppError("Invalid or expired refresh token", 401);
    }
  }

  public static authenticate: RequestHandler = (
    req: Request,
    _res: Response,
    next: NextFunction,
  ): void => {
    const token = AuthenticateMiddleware.getAccessToken(req);

    if (!token) {
      next(new AppError("Authentication required", 401));
      return;
    }

    try {
      req.user = AuthenticateMiddleware.verifyAccessToken(token);
      next();
    } catch (error) {
      next(error);
    }
  };
}

/** Alias matching the shorthand name used in the spec (`authenticate.ts`). */
export const AuthMiddleware = AuthenticateMiddleware;
