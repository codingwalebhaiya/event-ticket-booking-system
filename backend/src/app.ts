import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { EnvConfig } from "./config/.env.js";
import { prisma } from "./lib/prisma.js";
import { authRouter } from "./routes/auth.routes.js";
import { ErrorMiddleware } from "./middlewares/error.middleware.js";

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: EnvConfig.CORS_ORIGIN, // default "http://localhost:3000"
    credentials: true, // allow httpOnly auth cookies from the frontend
  }),
);
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api/v1/auth", authRouter);

app.get("/api/v1/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Event Booking API is running",
  });
});

app.get("/api/v1/health/db", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      success: true,
      database: "connected",
    });
  } catch {
    res.status(503).json({
      success: false,
      database: "disconnected",
    });
  }
});

app.use(ErrorMiddleware.handle);

export default app;
