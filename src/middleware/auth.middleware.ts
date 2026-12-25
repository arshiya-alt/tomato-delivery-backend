import {
  Request,
  Response,
  NextFunction,
} from "express";

import { verifyToken } from "../utils/jwt";

import { AppError } from "./error.middleware";

export interface AuthRequest extends Request {
  user?: {
    userId: string;
    role: "CUSTOMER" | "RESTAURANT" | "RIDER" | "ADMIN";
  };
}

export const authenticate = (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): void => {
  const authorization = req.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    return next(
      new AppError(
        401,
        "UNAUTHORIZED",
        "Authentication token is required"
      )
    );
  }

  const token = authorization.slice(7);

  try {
    req.user = verifyToken(token);
    next();
  } catch {
    next(
      new AppError(
        401,
        "INVALID_TOKEN",
        "Invalid or expired authentication token"
      )
    );
  }
};
