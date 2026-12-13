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
    findById: jest.MockedFunction<UserRepository["findById"]>;
    findByRefreshToken: jest.MockedFunction<
      UserRepository["findByRefreshToken"]
    >;
    create: jest.MockedFunction<UserRepository["create"]>;
    updateRefreshToken: jest.MockedFunction<
      UserRepository["updateRefreshToken"]
    >;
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
      findById: jest.fn<UserRepository["findById"]>(),
      findByRefreshToken: jest.fn<UserRepository["findByRefreshToken"]>(),
      create: jest.fn<UserRepository["create"]>(),
      updateRefreshToken: jest.fn<UserRepository["updateRefreshToken"]>(),
    };

    authService = new AuthService(
      mockUserRepository as unknown as UserRepository,
    );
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

    // The user object handed to the controller (for the JSON body)
    // contains no password and no tokens — tokens go in cookies only.
    expect(result.user).not.toHaveProperty("passwordHash");
    expect(result.user).not.toHaveProperty("password");
    expect(result.user).not.toHaveProperty("accessToken");
    expect(result.user).not.toHaveProperty("refreshToken");
    expect(result.user.id).toBe(mockCreatedUser.id);
    expect(result.user.role).toBe("USER");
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

  describe("login", () => {
    let loginUser: User;

    beforeEach(async () => {
      loginUser = {
        ...mockCreatedUser,
        passwordHash: await bcrypt.hash("password123", 10),
      };
      mockUserRepository.updateRefreshToken.mockResolvedValue(loginUser);
    });

    it("should return user + tokens on valid credentials", async () => {
      mockUserRepository.findByEmail.mockResolvedValue(loginUser);

      const result = await authService.login({
        email: "satyam@example.com",
        password: "password123",
      });

      expect(result.user).toMatchObject({
        id: mockCreatedUser.id,
        username: "satyam",
        email: "satyam@example.com",
        role: "USER",
      });
      expect(result.user).not.toHaveProperty("passwordHash");
      expect(typeof result.accessToken).toBe("string");
      expect(typeof result.refreshToken).toBe("string");
      expect(mockUserRepository.updateRefreshToken).toHaveBeenCalledWith(
        mockCreatedUser.id,
        result.refreshToken,
        expect.any(Date),
      );
    });

    it("should throw 401 for a wrong password", async () => {
      mockUserRepository.findByEmail.mockResolvedValue(loginUser);

      await expect(
        authService.login({
          email: "satyam@example.com",
          password: "wrong-password",
        }),
      ).rejects.toMatchObject({
        statusCode: 401,
        message: "Invalid credentials",
      });
      expect(mockUserRepository.updateRefreshToken).not.toHaveBeenCalled();
    });

    it("should throw 401 for an unknown email", async () => {
      mockUserRepository.findByEmail.mockResolvedValue(null);

      await expect(
        authService.login({
          email: "nobody@example.com",
          password: "password123",
        }),
      ).rejects.toMatchObject({
        statusCode: 401,
        message: "Invalid credentials",
      });
    });
  });

  describe("refresh", () => {
    const payload: JwtPayload = {
      id: mockCreatedUser.id,
      email: mockCreatedUser.email,
      role: "USER",
    };

    it("should issue a new access token for a stored refresh token", async () => {
      const refreshToken = jwt.sign(payload, EnvConfig.JWT_REFRESH_SECRET, {
        expiresIn: "7d",
      });
      mockUserRepository.findByRefreshToken.mockResolvedValue({
        ...mockCreatedUser,
        refreshToken,
      });

      const result = await authService.refresh(refreshToken);

      expect(mockUserRepository.findByRefreshToken).toHaveBeenCalledWith(
        refreshToken,
      );
      const decoded = jwt.verify(
        result.accessToken,
        EnvConfig.JWT_ACCESS_SECRET,
      ) as JwtPayload;
      expect(decoded.id).toBe(mockCreatedUser.id);
      expect(result.user.id).toBe(mockCreatedUser.id);
    });

    it("should throw 401 when the refresh token is not stored in the DB", async () => {
      const refreshToken = jwt.sign(payload, EnvConfig.JWT_REFRESH_SECRET, {
        expiresIn: "7d",
      });
      mockUserRepository.findByRefreshToken.mockResolvedValue(null);

      await expect(authService.refresh(refreshToken)).rejects.toMatchObject({
        statusCode: 401,
        message: "Invalid or expired refresh token",
      });
    });

    it("should throw 401 for an expired refresh token", async () => {
      const expiredToken = jwt.sign(
        {
          ...payload,
          exp: Math.floor(Date.now() / 1000) - 10,
        },
        EnvConfig.JWT_REFRESH_SECRET,
      );
      mockUserRepository.findByRefreshToken.mockResolvedValue({
        ...mockCreatedUser,
        refreshToken: expiredToken,
      });

      await expect(
        authService.refresh(expiredToken),
      ).rejects.toMatchObject({ statusCode: 401 });
    });

    it("should throw 401 for a token signed with the wrong secret", async () => {
      const forged = jwt.sign(payload, "not-the-refresh-secret", {
        expiresIn: "7d",
      });

      await expect(authService.refresh(forged)).rejects.toMatchObject({
        statusCode: 401,
      });
      expect(mockUserRepository.findByRefreshToken).not.toHaveBeenCalled();
    });
  });

  describe("logout", () => {
    it("should clear the stored refresh token", async () => {
      mockUserRepository.updateRefreshToken.mockResolvedValue({
        ...mockCreatedUser,
        refreshToken: null,
      });

      await authService.logout(mockCreatedUser.id);

      expect(mockUserRepository.updateRefreshToken).toHaveBeenCalledWith(
        mockCreatedUser.id,
        null,
        null,
      );
    });
  });
});
