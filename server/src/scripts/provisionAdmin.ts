import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db";
import { Admin } from "../models";
import { hashPassword } from "../services/passwords";

async function provisionAdmin() {
  const username = process.env.ADMIN_USERNAME?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!username || !password) {
    throw new Error("Set ADMIN_USERNAME and ADMIN_PASSWORD in the server environment before provisioning.");
  }
  if (password.length < 14) {
    throw new Error("ADMIN_PASSWORD must be at least 14 characters.");
  }

  await connectDB();
  if (await Admin.exists({ username })) {
    throw new Error("That admin username already exists; no account was changed.");
  }
  await Admin.create({ username, passwordHash: await hashPassword(password) });
  console.log(`Admin account "${username}" provisioned.`);
}

provisionAdmin()
  .catch((error: unknown) => {
    console.error("Admin provisioning failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
