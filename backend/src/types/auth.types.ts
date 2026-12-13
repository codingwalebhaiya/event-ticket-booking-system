export type UserRole = "USER" | "ADMIN";

export interface RegisterDto {
  username: string;
  email: string;
  password: string;
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface JwtPayload {
  id: string;
  email: string;
  role: UserRole;
}

/**
 * User data returned in JSON responses. Tokens are intentionally NOT
 * part of this shape: they are only ever sent as httpOnly cookies.
 */
export interface PublicUser {
  id: string;
  username: string;
  email: string;
  role: UserRole;
}

/** @deprecated Alias kept for compatibility; same as {@link PublicUser}. */
export type AuthUserData = PublicUser;

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

/**
 * Internal result returned by AuthService to the controller, which
 * turns the tokens into httpOnly cookies and puts only `user` in JSON.
 */
export interface AuthResult {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  data: PublicUser;
}

export interface MessageResponse {
  success: boolean;
  message: string;
}

export interface UserEntity {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  refreshToken: string | null;
  createdAt: Date;
  updatedAt: Date;
}
