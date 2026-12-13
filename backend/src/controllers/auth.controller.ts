import type { CookieOptions, NextFunction, Request, Response } from "express";
import { EnvConfig } from "../config/.env.js";
import { AppError } from "../errors/AppError.js";
import { AuthenticateMiddleware } from "../middlewares/authenticate.middleware.js";
import { AuthService } from "../services/auth.service.js";
import type {
  AuthResponse,
  LoginDto,
  MessageResponse,
  RegisterDto,
} from "../types/auth.types.js";

const ACCESS_TOKEN_MAX_AGE_MS = 15 * 60 * 1000; // 15 minutes
const REFRESH_TOKEN_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export class AuthController {
  private readonly authService: AuthService;

  constructor(authService: AuthService = new AuthService()) {
    this.authService = authService;
  }

  private get accessCookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: EnvConfig.IS_PRODUCTION,
      sameSite: "strict",
      path: "/",
    };
  }

  private get refreshCookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: EnvConfig.IS_PRODUCTION,
      sameSite: "strict",
      // MVP: "/" so logout (and every other auth route) receives and can
      // clear this cookie. Hardening later: restrict to
      // path: "/api/auth/refresh" so it is only sent to that endpoint.
      path: "/",
    };
  }

  private setAuthCookies(
    res: Response,
    accessToken: string,
    refreshToken: string,
  ): void {
    res.cookie("accessToken", accessToken, {
      ...this.accessCookieOptions,
      maxAge: ACCESS_TOKEN_MAX_AGE_MS,
    });
    res.cookie("refreshToken", refreshToken, {
      ...this.refreshCookieOptions,
      maxAge: REFRESH_TOKEN_MAX_AGE_MS,
    });
  }

  private setAccessTokenCookie(res: Response, accessToken: string): void {
    res.cookie("accessToken", accessToken, {
      ...this.accessCookieOptions,
      maxAge: ACCESS_TOKEN_MAX_AGE_MS,
    });
  }

  private clearAuthCookies(res: Response): void {
    // clearCookie must use the same path/sameSite/secure options it was set with.
    res.clearCookie("accessToken", this.accessCookieOptions);
    res.clearCookie("refreshToken", this.refreshCookieOptions);
  }

  /** Best-effort user-id lookup for logout (access token, then refresh token). */
  private resolveUserId(req: Request): string | undefined {
    const accessToken = AuthenticateMiddleware.getAccessToken(req);
    if (accessToken) {
      try {
        return AuthenticateMiddleware.verifyAccessToken(accessToken).id;
      } catch {
        // Access token expired/invalid — fall through to the refresh token.
      }
    }

    const refreshToken = AuthenticateMiddleware.getRefreshToken(req);
    if (refreshToken) {
      try {
        return AuthenticateMiddleware.verifyRefreshToken(refreshToken).id;
      } catch {
        return undefined;
      }
    }

    return undefined;
  }

  public register = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const dto = req.body as RegisterDto;
      const { user, accessToken, refreshToken } =
        await this.authService.register(dto);
      this.setAuthCookies(res, accessToken, refreshToken);

      const response: AuthResponse = {
        success: true,
        message: "User registered",
        data: user,
      };

      res.status(201).json(response);
    } catch (error) {
      next(error);
    }
  };

  public login = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const dto = req.body as LoginDto;
      const { user, accessToken, refreshToken } =
        await this.authService.login(dto);
      this.setAuthCookies(res, accessToken, refreshToken);

      const response: AuthResponse = {
        success: true,
        message: "Login successful",
        data: user,
      };

      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  };

  public refresh = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const refreshToken = AuthenticateMiddleware.getRefreshToken(req);
      if (!refreshToken) {
        throw new AppError("Refresh token missing", 401);
      }

      const { accessToken } = await this.authService.refresh(refreshToken);
      this.setAccessTokenCookie(res, accessToken);

      const response: MessageResponse = {
        success: true,
        message: "Token refreshed",
      };

      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  };

  public logout = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      // Idempotent: works with a valid access token, an expired access
      // token + valid refresh token, or no tokens at all.
      const userId = this.resolveUserId(req);
      if (userId) {
        await this.authService.logout(userId);
      }
      this.clearAuthCookies(res);

      const response: MessageResponse = {
        success: true,
        message: "Logged out",
      };

      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  };

  public me = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = await this.authService.getProfile(req.user?.id ?? "");
      const response: AuthResponse = {
        success: true,
        message: "Authenticated",
        data: user,
      };
      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  };
}
