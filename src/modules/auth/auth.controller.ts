import type { Request, Response } from "express";

import {
  registerSchema,
  loginSchema,
} from "./auth.validation";

import {
  registerUser,
  loginUser,
} from "./auth.service";

export const registerController = async (
  req: Request,
  res: Response
): Promise<void> => {
  const input = registerSchema.parse(req.body);

  const user = await registerUser(input);

  res.status(201).json({
    success: true,
    message: "Registration successful",
    data: user,
  });
};

export const loginController = async (
  req: Request,
  res: Response
): Promise<void> => {
  const input = loginSchema.parse(req.body);

  const result = await loginUser(input);

  res.status(200).json({
    success: true,
    message: "Login successful",
    data: result,
  });
};
