import { jest } from "@jest/globals";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { EnvConfig } from "../../config/.env.js";
import { AppError } from "../../errors/AppError.js";
import type { User } from "../../generated/prisma/client.js";
import type { UserRepository } from "../../repositories/user.repository.js";
import { AuthService } from "../../services/auth.service.js";
import type { JwtPayload } from "../../types/auth.types.js";

describe("AuthService - register (Unit)", () => {
  let authService: AuthService;
  let mockUserRepository: {
    findByEmail: jest.MockedFunction<UserRepository["findByEmail"]>;
    create: jest.MockedFunction<UserRepository["create"]>;
    updateRefreshToken: jest.MockedFunction<UserRepository["updateRefreshToken"]>;
  };

  const mockCreatedUser: User = {
    id: "11111111-1111-4111-8111-111111111111",
    username: "satyam",
    email: "satyam@example.com",
    passwordHash: "$2b$10$hashedpasswordplaceholder",
    role: "USER",
    refreshToken: null,
    createdAt: new Date("2026-12-13T15:00:00.000Z"),
    updatedAt: new Date("2026-12-13T15:00:00.000Z"),
  };

  beforeEach(() => {
    mockUserRepository = {
      findByEmail: jest.fn<UserRepository["findByEmail"]>(),
      create: jest.fn<UserRepository["create"]>(),
      updateRefreshToken: jest.fn<UserRepository["updateRefreshToken"]>(),
    };

    authService = new AuthService(mockUserRepository);
  });

  it("should hash password and create user on valid data", async () => {
    mockUserRepository.findByEmail.mockResolvedValue(null);
    mockUserRepository.create.mockResolvedValue(mockCreatedUser);
    mockUserRepository.updateRefreshToken.mockResolvedValue(mockCreatedUser);

    const result = await authService.register({
      username: "satyam",
      email: "satyam@example.com",
      password: "password123",
    });

    expect(mockUserRepository.findByEmail).toHaveBeenCalledWith(
      "satyam@example.com",
    );
    expect(mockUserRepository.create).toHaveBeenCalledTimes(1);

    const createCallArg = mockUserRepository.create.mock.calls[0]?.[0];
    expect(createCallArg).toBeDefined();
    expect(createCallArg?.username).toBe("satyam");
    expect(createCallArg?.email).toBe("satyam@example.com");
    expect(createCallArg?.role).toBe("USER");
    expect(createCallArg?.passwordHash).not.toBe("password123");

    const isPasswordHashed = await bcrypt.compare(
      "password123",
      createCallArg?.passwordHash ?? "",
    );
    expect(isPasswordHashed).toBe(true);

    expect(result).not.toHaveProperty("passwordHash");
    expect(result).not.toHaveProperty("password");
    expect(result.id).toBe(mockCreatedUser.id);
    expect(result.role).toBe("USER");
  });

  it("should throw 409 Conflict if email already exists", async () => {
    mockUserRepository.findByEmail.mockResolvedValue(mockCreatedUser);

    await expect(
      authService.register({
        username: "satyam",
        email: "satyam@example.com",
        password: "password123",
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      message: "Email already exists",
    });

    await expect(
      authService.register({
        username: "satyam",
        email: "satyam@example.com",
        password: "password123",
      }),
    ).rejects.toBeInstanceOf(AppError);

    expect(mockUserRepository.create).not.toHaveBeenCalled();
  });

  it("should generate both accessToken and refreshToken", async () => {
    mockUserRepository.findByEmail.mockResolvedValue(null);
    mockUserRepository.create.mockResolvedValue(mockCreatedUser);
    mockUserRepository.updateRefreshToken.mockResolvedValue(mockCreatedUser);

    const result = await authService.register({
      username: "satyam",
      email: "satyam@example.com",
      password: "password123",
    });

    expect(typeof result.accessToken).toBe("string");
    expect(typeof result.refreshToken).toBe("string");

    const decodedAccess = jwt.verify(
      result.accessToken,
      EnvConfig.JWT_ACCESS_SECRET,
    ) as JwtPayload;
    const decodedRefresh = jwt.verify(
      result.refreshToken,
      EnvConfig.JWT_REFRESH_SECRET,
    ) as JwtPayload;

    expect(decodedAccess.id).toBe(mockCreatedUser.id);
    expect(decodedAccess.email).toBe(mockCreatedUser.email);
    expect(decodedAccess.role).toBe("USER");
    expect(decodedRefresh.id).toBe(mockCreatedUser.id);

    expect(mockUserRepository.updateRefreshToken).toHaveBeenCalledWith(
      mockCreatedUser.id,
      result.refreshToken,
      expect.any(Date),
    );
  });
});
