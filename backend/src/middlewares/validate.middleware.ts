import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { ZodType } from "zod";
import { AppError } from "../errors/AppError.js";

export class ValidationMiddleware {
  public static validateBody<T>(schema: ZodType<T>): RequestHandler {
    return (req: Request, _res: Response, next: NextFunction): void => {
      const result = schema.safeParse(req.body);

      if (!result.success) {
        const message = result.error.issues[0]?.message ?? "Validation failed";
        next(new AppError(message, 400));
        return;
      }

      req.body = result.data;
      next();
    };
  }
}
