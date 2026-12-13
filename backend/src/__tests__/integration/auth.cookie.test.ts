import request from "supertest";
import app from "../../app.js";
import {
  cookieHeader,
  cookieValue,
  findSetCookie,
} from "../helpers/cookies.js";

describe("Cookie-based auth flow (Integration)", () => {
  const credentials = {
    email: "satyam@example.com",
    password: "password123",
  };

  async function registerAndLogin() {
    await request(app)
      .post("/api/auth/register")
      .send({ username: "satyam", ...credentials });

    const loginResponse = await request(app)
      .post("/api/auth/login")
      .send(credentials);
    const cookies = loginResponse.headers["set-cookie"] as
      | string[]
      | undefined;
    return { loginResponse, cookies };
  }

  describe("POST /api/auth/login", () => {
    it("should return 200 with user data, no tokens in JSON, and httpOnly cookies", async () => {
      await request(app)
        .post("/api/auth/register")
        .send({ username: "satyam", ...credentials });

      const response = await request(app)
        .post("/api/auth/login")
        .send(credentials);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe("Login successful");
      expect(response.body.data).toMatchObject({
        username: "satyam",
        email: "satyam@example.com",
        role: "USER",
      });
      expect(response.body.data).not.toHaveProperty("accessToken");
      expect(response.body.data).not.toHaveProperty("refreshToken");
      expect(response.body.data).not.toHaveProperty("passwordHash");

      const cookies = response.headers["set-cookie"] as
        | string[]
        | undefined;
      expect(cookies).toBeDefined();
      expect(cookies?.[0]).toContain("accessToken");
      expect(findSetCookie(cookies, "accessToken")).toContain("HttpOnly");
      expect(findSetCookie(cookies, "accessToken")).toContain(
        "SameSite=Strict",
      );
      expect(findSetCookie(cookies, "refreshToken")).toContain("HttpOnly");
    });

    it("should return 401 for a wrong password and set no cookies", async () => {
      await request(app)
        .post("/api/auth/register")
        .send({ username: "satyam", ...credentials });

      const response = await request(app)
        .post("/api/auth/login")
        .send({ email: credentials.email, password: "wrong-password" });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe("Invalid credentials");
      expect(response.headers["set-cookie"]).toBeUndefined();
    });

    it("should return 401 for an unknown email", async () => {
      const response = await request(app)
        .post("/api/auth/login")
        .send({ email: "nobody@example.com", password: "password123" });

      expect(response.status).toBe(401);
      expect(response.body.message).toBe("Invalid credentials");
    });

    it("should return 400 for invalid login payloads", async () => {
      const response = await request(app)
        .post("/api/auth/login")
        .send({ email: "not-an-email", password: "" });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  describe("GET /api/auth/me (authenticate middleware)", () => {
    it("should authenticate via the accessToken cookie", async () => {
      const { cookies } = await registerAndLogin();

      // In a browser the cookie is sent automatically (credentials /
      // withCredentials); in tests we pass it explicitly.
      const response = await request(app)
        .get("/api/auth/me")
        .set("Cookie", cookieHeader(cookies));

      expect(response.status).toBe(200);
      expect(response.body.data).toMatchObject({
        username: "satyam",
        email: "satyam@example.com",
        role: "USER",
      });
    });

    it("should fall back to the Authorization: Bearer header", async () => {
      const { cookies } = await registerAndLogin();
      const accessToken = cookieValue(cookies, "accessToken");
      expect(typeof accessToken).toBe("string");

      const response = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${accessToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.email).toBe("satyam@example.com");
    });

    it("should return 401 without any token", async () => {
      const response = await request(app).get("/api/auth/me");

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe("Authentication required");
    });

    it("should return 401 for a garbage token cookie", async () => {
      const response = await request(app)
        .get("/api/auth/me")
        .set("Cookie", "accessToken=not-a-real-token");

      expect(response.status).toBe(401);
    });
  });

  describe("POST /api/auth/refresh", () => {
    it("should issue a new accessToken cookie from the refreshToken cookie", async () => {
      const { cookies } = await registerAndLogin();

      const response = await request(app)
        .post("/api/auth/refresh")
        .set("Cookie", cookieHeader(cookies, ["refreshToken"]));

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        success: true,
        message: "Token refreshed",
      });

      const setCookie = response.headers["set-cookie"] as
        | string[]
        | undefined;
      expect(findSetCookie(setCookie, "accessToken")).toContain("HttpOnly");

      // The refreshed access token must authenticate.
      const meResponse = await request(app)
        .get("/api/auth/me")
        .set("Cookie", cookieHeader(setCookie));
      expect(meResponse.status).toBe(200);
    });

    it("should return 401 without a refreshToken cookie", async () => {
      const response = await request(app).post("/api/auth/refresh");

      expect(response.status).toBe(401);
      expect(response.body.message).toBe("Refresh token missing");
    });

    it("should return 401 for a refresh token that is not in the DB", async () => {
      const { cookies } = await registerAndLogin();
      const refreshHeader = cookieHeader(cookies, ["refreshToken"]);

      // Logging out clears the stored refresh token ...
      await request(app)
        .post("/api/auth/logout")
        .set("Cookie", cookieHeader(cookies));

      // ... so the old refresh cookie no longer works.
      const response = await request(app)
        .post("/api/auth/refresh")
        .set("Cookie", refreshHeader);

      expect(response.status).toBe(401);
      expect(response.body.message).toBe("Invalid or expired refresh token");
    });
  });

  describe("POST /api/auth/logout", () => {
    it("should clear both cookies and revoke the refresh token", async () => {
      const { cookies } = await registerAndLogin();

      const response = await request(app)
        .post("/api/auth/logout")
        .set("Cookie", cookieHeader(cookies));

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        success: true,
        message: "Logged out",
      });

      const setCookie = response.headers["set-cookie"] as
        | string[]
        | undefined;
      expect(setCookie).toBeDefined();
      // clearCookie expires the cookies immediately.
      expect(findSetCookie(setCookie, "accessToken")).toContain(
        "Expires=Thu, 01 Jan 1970",
      );
      expect(findSetCookie(setCookie, "refreshToken")).toContain(
        "Expires=Thu, 01 Jan 1970",
      );

      const refreshResponse = await request(app)
        .post("/api/auth/refresh")
        .set("Cookie", cookieHeader(cookies, ["refreshToken"]));
      expect(refreshResponse.status).toBe(401);
    });

    it("should succeed even when called without any cookies (idempotent)", async () => {
      const response = await request(app).post("/api/auth/logout");

      expect(response.status).toBe(200);
      expect(response.body.message).toBe("Logged out");
      const setCookie = response.headers["set-cookie"] as
        | string[]
        | undefined;
      expect(findSetCookie(setCookie, "accessToken")).toBeDefined();
      expect(findSetCookie(setCookie, "refreshToken")).toBeDefined();
    });
  });
});
