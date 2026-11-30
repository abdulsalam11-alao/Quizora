import mongoose from "mongoose";
import { env } from "./env";
import { GeminiUsage, GuestUser } from "../models";

export async function connectDB(): Promise<void> {
  mongoose.set("strictQuery", true);
  await mongoose.connect(env.MONGODB_URI);
  await Promise.all([GuestUser.createIndexes(), GeminiUsage.createIndexes()]);
  console.log("MongoDB connected");
}
