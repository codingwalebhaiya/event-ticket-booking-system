import { prisma as configPrisma } from "../config/prisma.js";
import { prisma as libPrisma } from "../lib/prisma.js";

class TestDatabaseSetup {
  public static async cleanUsers(): Promise<void> {
    await configPrisma.user.deleteMany();
  }

  public static async disconnect(): Promise<void> {
    await configPrisma.$disconnect();
    await libPrisma.$disconnect();
  }
}

beforeEach(async () => {
  await TestDatabaseSetup.cleanUsers();
});

afterAll(async () => {
  await TestDatabaseSetup.disconnect();
});
