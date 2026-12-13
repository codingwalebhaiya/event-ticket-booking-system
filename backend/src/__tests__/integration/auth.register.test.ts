import request from "supertest";
import app from "../../app.js";

describe("POST /api/auth/register (Integration)", () => {
  const validPayload = {
    username: "satyam",
    email: "satyam@example.com",
    password: "password123",
  };

  it("should return 201 and accessToken on valid registration data", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send(validPayload);

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe("User registered");
    expect(response.body.data).toMatchObject({
      username: "satyam",
      email: "satyam@example.com",
      role: "USER",
    });
    expect(typeof response.body.data.id).toBe("string");
    expect(typeof response.body.data.accessToken).toBe("string");
    expect(typeof response.body.data.refreshToken).toBe("string");
    expect(response.body.data).not.toHaveProperty("passwordHash");
    expect(response.body.data).not.toHaveProperty("password");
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
      username: "satyam",
      email: "not-an-email",
      password: "password123",
    });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it("should return 400 for short password (<6 chars)", async () => {
    const response = await request(app).post("/api/auth/register").send({
      username: "satyam",
      email: "satyam@example.com",
      password: "12345",
    });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it("should return 400 when username is missing", async () => {
    const response = await request(app).post("/api/auth/register").send({
      email: "satyam@example.com",
      password: "password123",
    });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });
});
