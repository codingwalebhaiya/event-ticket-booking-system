export type UserRole = "USER" | "ADMIN";

export interface RegisterDto {
  username: string;
  email: string;
  password: string;
}

export interface JwtPayload {
  id: string;
  email: string;
  role: UserRole;
}

export interface AuthUserData {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  data: AuthUserData;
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
