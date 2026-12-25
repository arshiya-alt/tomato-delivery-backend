import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";

import { db } from "../../config/database";
import { users } from "../../database/schema/users.schema";

import {
  hashPassword,
  verifyPassword,
} from "../../utils/password";

import { generateToken } from "../../utils/jwt";
import { AppError } from "../../middleware/error.middleware";

import type {
  RegisterInput,
  LoginInput,
} from "./auth.validation";

export const registerUser = async (
  input: RegisterInput
) => {
  const existing = await db
    .select()
    .from(users)
    .where(eq(users.email, input.email))
    .limit(1);

  if (existing.length > 0) {
    throw new AppError(
      409,
      "EMAIL_ALREADY_EXISTS",
      "This email is already registered"
    );
  }

  const userId = randomUUID();
  const passwordHash = await hashPassword(input.password);

  await db.insert(users).values({
    id: userId,
    name: input.name,
    email: input.email,
    passwordHash,
    role: "CUSTOMER",
  });

  return {
    id: userId,
    name: input.name,
    email: input.email,
    role: "CUSTOMER",
  };
};

export const loginUser = async (
  input: LoginInput
) => {
  const result = await db
    .select()
    .from(users)
    .where(eq(users.email, input.email))
    .limit(1);

  const user = result[0];

  if (!user) {
    throw new AppError(
      401,
      "INVALID_CREDENTIALS",
      "Invalid email or password"
    );
  }

  const isValid = await verifyPassword(
    input.password,
    user.passwordHash
  );

  if (!isValid) {
    throw new AppError(
      401,
      "INVALID_CREDENTIALS",
      "Invalid email or password"
    );
  }

  const token = generateToken({
    userId: user.id,
    role: user.role,
  });

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
};
