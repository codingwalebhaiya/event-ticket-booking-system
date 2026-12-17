import request from "supertest";
import app from "../../app.js";
import { findSetCookie } from "../helpers/cookies.js";

describe("POST /api/auth/register (Integration)", () => {
  const validPayload = {
    fullName: "satyam",
    email: "satyam@example.com",
    password: "password123",
  };

  it("should return 201, user data (no tokens in JSON) and httpOnly auth cookies", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send(validPayload);

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe("User registered");
    expect(response.body.data).toMatchObject({
      fullName: "satyam",
      email: "satyam@example.com",
      role: "USER",
    });
    expect(typeof response.body.data.id).toBe("string");
    // Tokens must NOT be returned in the JSON body — only as cookies.
    expect(response.body.data).not.toHaveProperty("accessToken");
    expect(response.body.data).not.toHaveProperty("refreshToken");
    expect(response.body.data).not.toHaveProperty("passwordHash");
    expect(response.body.data).not.toHaveProperty("password");

    const cookies = response.headers["set-cookie"] as string[] | undefined;
    expect(cookies).toBeDefined();
    expect(findSetCookie(cookies, "accessToken")).toContain("accessToken=");
    expect(findSetCookie(cookies, "refreshToken")).toContain("refreshToken=");

    const accessCookie = findSetCookie(cookies, "accessToken") ?? "";
    expect(accessCookie).toContain("HttpOnly");
    expect(accessCookie).toContain("SameSite=Strict");
    expect(accessCookie).toContain("Max-Age=900");

    const refreshCookie = findSetCookie(cookies, "refreshToken") ?? "";
    expect(refreshCookie).toContain("HttpOnly");
    expect(refreshCookie).toContain("SameSite=Strict");
    expect(refreshCookie).toContain("Max-Age=604800"); // 7 days
  });

  it("should return 409 when email already exists", async () => {
    await request(app).post("/api/auth/register").send(validPayload);

    const response = await request(app)
      .post("/api/auth/register")
      .send(validPayload);

    expect(response.status).toBe(409);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Email already exists");
  });

  it("should return 400 for invalid email", async () => {
    const response = await request(app).post("/api/auth/register").send({
      fullName: "satyam",
      email: "not-an-email",
      password: "password123",
    });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it("should return 400 for short password (<6 chars)", async () => {
    const response = await request(app).post("/api/auth/register").send({
      fullName: "satyam",
      email: "satyam@example.com",
      password: "12345",
    });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it("should return 400 when fullName is missing", async () => {
    const response = await request(app).post("/api/auth/register").send({
      email: "satyam@example.com",
      password: "password123",
    });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });
});
