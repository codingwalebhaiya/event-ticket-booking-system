import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { EnvConfig } from "../config/.env.js";
import { AppError } from "../errors/AppError.js";
import type { User } from "../generated/prisma/client.js";
import { UserRepository } from "../repositories/user.repository.js";
import type {
  AuthResult,
  JwtPayload,
  LoginDto,
  PublicUser,
  RegisterDto,
} from "../types/auth.types.js";

export class AuthService {
  private readonly userRepository: UserRepository;

  constructor(userRepository: UserRepository = new UserRepository()) {
    this.userRepository = userRepository;
  }

  private toPublicUser(user: User): PublicUser {
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
    };
  }

  private generateAccessToken(payload: JwtPayload): string {
    return jwt.sign(payload, EnvConfig.JWT_ACCESS_SECRET, {
      expiresIn: "15m",
    });
  }

  private generateRefreshToken(payload: JwtPayload): string {
    // 7d JWT with a random `jti` so every login mints a distinct,
    // revocable (DB-stored) refresh token, even within the same second.
    return jwt.sign(payload, EnvConfig.JWT_REFRESH_SECRET, {
      expiresIn: "7d",
      jwtid: randomUUID(),
    });
  }

  /** Signs a token pair, persists the refresh token and returns both. */
  private async issueTokens(user: User): Promise<AuthResult> {
    const payload: JwtPayload = {
      id: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = this.generateAccessToken(payload);
    const refreshToken = this.generateRefreshToken(payload);

    const refreshTokenExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await this.userRepository.updateRefreshToken(
      user.id,
      refreshToken,
      refreshTokenExpiry,
    );

    return {
      user: this.toPublicUser(user),
      accessToken,
      refreshToken,
    };
  }

  public async register(dto: RegisterDto): Promise<AuthResult> {
    const existingUser = await this.userRepository.findByEmail(dto.email);
    if (existingUser) {
      throw new AppError("Email already exists", 409);
    }

    const passwordHash = await bcrypt.hash(
      dto.password,
      EnvConfig.BCRYPT_SALT_ROUNDS,
    );

    const user = await this.userRepository.create({
      username: dto.username,
      email: dto.email,
      passwordHash,
      role: "USER",
    });

    return this.issueTokens(user);
  }

  public async login(dto: LoginDto): Promise<AuthResult> {
    const user = await this.userRepository.findByEmail(dto.email);
    // Generic message for unknown email and wrong password alike,
    // so the response never reveals which one failed.
    if (!user) {
      throw new AppError("Invalid credentials", 401);
    }

    const isPasswordValid = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );
    if (!isPasswordValid) {
      throw new AppError("Invalid credentials", 401);
    }

    return this.issueTokens(user);
  }

  /**
   * Verifies a refresh token (signature + `exp` claim via jwt.verify,
   * plus that it still matches the token stored on the user) and
   * issues a new access token. The refresh token itself is not rotated.
   */
  public async refresh(
    refreshToken: string,
  ): Promise<{ accessToken: string; user: PublicUser }> {
    let payload: JwtPayload;
    try {
      payload = jwt.verify(
        refreshToken,
        EnvConfig.JWT_REFRESH_SECRET,
      ) as JwtPayload;
    } catch {
      throw new AppError("Invalid or expired refresh token", 401);
    }

    const user =
      await this.userRepository.findByRefreshToken(refreshToken);
    if (!user || user.id !== payload.id) {
      throw new AppError("Invalid or expired refresh token", 401);
    }

    return {
      accessToken: this.generateAccessToken({
        id: user.id,
        email: user.email,
        role: user.role,
      }),
      user: this.toPublicUser(user),
    };
  }

  public async logout(userId: string): Promise<void> {
    await this.userRepository.updateRefreshToken(userId, null, null);
  }

  public async getProfile(userId: string): Promise<PublicUser> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new AppError("User not found", 404);
    }
    return this.toPublicUser(user);
  }
}
