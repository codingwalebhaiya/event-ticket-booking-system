import request from "supertest";
import app from "../../app.js";
import { findSetCookie } from "../helpers/cookies.js";

describe("POST /api/auth/login (Integration)", () => {
  const credentials = {
    email: "satyam@example.com",
    password: "password123",
  };

  async function seedUser(): Promise<void> {
    await request(app).post("/api/auth/register").send({
      username: "satyam",
      ...credentials,
    });
  }

  it("should return 200 with user data and httpOnly cookies on valid credentials", async () => {
    await seedUser();

    const response = await request(app)
      .post("/api/auth/login")
      .send(credentials);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toMatchObject({
      username: "satyam",
      email: "satyam@example.com",
      role: "USER",
    });
    expect(typeof response.body.data.id).toBe("string");
    // Tokens live in cookies only — never in the JSON body.
    expect(response.body.data).not.toHaveProperty("accessToken");
    expect(response.body.data).not.toHaveProperty("refreshToken");
    expect(response.body.data).not.toHaveProperty("passwordHash");
    expect(response.body.data).not.toHaveProperty("password");

    const cookies = response.headers["set-cookie"] as string[] | undefined;
    expect(cookies).toBeDefined();
    expect(cookies?.[0]).toContain("accessToken");
    expect(findSetCookie(cookies, "accessToken")).toContain("HttpOnly");
    expect(findSetCookie(cookies, "accessToken")).toContain("SameSite=Strict");
    expect(findSetCookie(cookies, "accessToken")).toContain("Max-Age=900");
    expect(findSetCookie(cookies, "refreshToken")).toContain("refreshToken=");
    expect(findSetCookie(cookies, "refreshToken")).toContain("HttpOnly");
    expect(findSetCookie(cookies, "refreshToken")).toContain("Max-Age=604800");
  });

  it("should return 401 with a generic message for a wrong password", async () => {
    await seedUser();

    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: credentials.email, password: "wrong-password" });

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Invalid credentials");
    expect(response.headers["set-cookie"]).toBeUndefined();
  });

  it("should return 401 with the same generic message for an unknown email", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@example.com", password: "password123" });

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Invalid credentials");
    expect(response.headers["set-cookie"]).toBeUndefined();
  });

  it("should return 400 for an invalid email address", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "not-an-email", password: "password123" });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.headers["set-cookie"]).toBeUndefined();
  });

  it("should return 400 for an empty password", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: credentials.email, password: "" });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });
});
