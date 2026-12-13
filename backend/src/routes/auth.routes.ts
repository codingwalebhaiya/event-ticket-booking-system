import { Router } from "express";
import { AuthController } from "../controllers/auth.controller.js";
import { ValidationMiddleware } from "../middlewares/validate.middleware.js";
import { AuthValidation } from "../validations/auth.validation.js";

export class AuthRoutes {
  public readonly router: Router;
  private readonly authController: AuthController;

  constructor(authController: AuthController = new AuthController()) {
    this.router = Router();
    this.authController = authController;
    this.initializeRoutes();
  }

  private initializeRoutes(): void {
    this.router.post(
      "/register",
      ValidationMiddleware.validateBody(AuthValidation.registerSchema),
      this.authController.register,
    );
  }
}

export const authRouter: Router = new AuthRoutes().router;
