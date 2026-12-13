import { Router } from "express";
import { AuthController } from "../controllers/auth.controller.js";
import { AuthenticateMiddleware } from "../middlewares/authenticate.middleware.js";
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
    this.router.post(
      "/login",
      ValidationMiddleware.validateBody(AuthValidation.loginSchema),
      this.authController.login,
    );
    this.router.post("/refresh", this.authController.refresh);
    // Logout resolves the user from whichever token cookie is still
    // valid, so it is not behind `authenticate` (an expired access
    // token must not block logging out).
    this.router.post("/logout", this.authController.logout);
    this.router.get(
      "/me",
      AuthenticateMiddleware.authenticate,
      this.authController.me,
    );
  }
}

export const authRouter: Router = new AuthRoutes().router;
