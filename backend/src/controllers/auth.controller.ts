import type { NextFunction, Request, Response } from "express";
import { AuthService } from "../services/auth.service.js";
import type { AuthResponse, RegisterDto } from "../types/auth.types.js";

export class AuthController {
  private readonly authService: AuthService;

  constructor(authService: AuthService = new AuthService()) {
    this.authService = authService;
  }

  public register = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const dto = req.body as RegisterDto;
      const data = await this.authService.register(dto);

      const response: AuthResponse = {
        success: true,
        message: "User registered",
        data,
      };

      res.status(201).json(response);
    } catch (error) {
      next(error);
    }
  };
}
