import { prisma } from "../config/prisma.js";
import type { Role, User } from "../generated/prisma/client.js";

export interface CreateUserData {
  username: string;
  email: string;
  passwordHash: string;
  role: Role;
}

export class UserRepository {
  public async findByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({
      where: { email },
    });
  }

  public async findById(id: string): Promise<User | null> {
    return prisma.user.findUnique({
      where: { id },
    });
  }

  public async findByRefreshToken(
    refreshToken: string,
  ): Promise<User | null> {
    return prisma.user.findFirst({
      where: { refreshToken },
    });
  }

  public async create(data: CreateUserData): Promise<User> {
    return prisma.user.create({
      data: {
        username: data.username,
        email: data.email,
        passwordHash: data.passwordHash,
        role: data.role,
      },
    });
  }

  /**
   * Stores (or clears, when `token` is null) the refresh token.
   * Expiry is enforced by the JWT `exp` claim inside the token itself
   * (see AuthService.refresh), so `_expiry` is accepted for call-site
   * compatibility but not persisted — there is no expiry column.
   */
  public async updateRefreshToken(
    userId: string,
    token: string | null,
    _expiry?: Date | null,
  ): Promise<User> {
    return prisma.user.update({
      where: { id: userId },
      data: {
        refreshToken: token,
      },
    });
  }
}
