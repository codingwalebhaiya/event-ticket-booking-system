import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { EnvConfig } from "../config/.env.js";
import { AppError } from "../errors/AppError.js";
import { UserRepository } from "../repositories/user.repository.js";
import type {
  AuthUserData,
  JwtPayload,
  RegisterDto,
} from "../types/auth.types.js";

export class AuthService {
  private readonly userRepository: UserRepository;

  constructor(userRepository: UserRepository = new UserRepository()) {
    this.userRepository = userRepository;
  }

  public async register(dto: RegisterDto): Promise<AuthUserData> {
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

    const payload: JwtPayload = {
      id: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = jwt.sign(payload, EnvConfig.JWT_ACCESS_SECRET, {
      expiresIn: "15m",
    });

    const refreshToken = jwt.sign(payload, EnvConfig.JWT_REFRESH_SECRET, {
      expiresIn: "7d",
    });

    const refreshTokenExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await this.userRepository.updateRefreshToken(
      user.id,
      refreshToken,
      refreshTokenExpiry,
    );

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      accessToken,
      refreshToken,
    };
  }
}
