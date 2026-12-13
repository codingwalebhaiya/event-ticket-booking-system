import type { ErrorRequestHandler, NextFunction, Request, Response } from "express";
import { AppError } from "../errors/AppError.js";

export class ErrorMiddleware {
  public static handle: ErrorRequestHandler = (
    err: Error,
    _req: Request,
    res: Response,
    _next: NextFunction,
  ): void => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        success: false,
        message: err.message,
      });
      return;
    }

    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  };
}
