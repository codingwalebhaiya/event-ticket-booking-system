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

  public async updateRefreshToken(
    userId: string,
    token: string,
    _expiry?: Date,
  ): Promise<User> {
    return prisma.user.update({
      where: { id: userId },
      data: {
        refreshToken: token,
      },
    });
  }
}
