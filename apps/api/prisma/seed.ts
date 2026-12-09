import { createPrismaClient } from "../src/repositories";
import { seed } from "./seedData";

const prisma = createPrismaClient();
seed(prisma, { domain: process.env.ALLOWED_GOOGLE_DOMAIN || "example.com" })
  .then(() => console.log("Seed complete"))
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
