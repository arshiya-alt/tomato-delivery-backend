import {
  Response,
  NextFunction,
} from "express";

import { AuthRequest } from "./auth.middleware";

import { AppError } from "./error.middleware";

type Role =
  | "CUSTOMER"
  | "RESTAURANT"
  | "RIDER"
  | "ADMIN";

export const authorize = (...roles: Role[]) => {
  return (
    req: AuthRequest,
    _res: Response,
    next: NextFunction
  ): void => {
    if (!req.user) {
      return next(
        new AppError(
          401,
          "UNAUTHORIZED",
          "Authentication required"
        )
      );
    }

    if (!roles.includes(req.user.role)) {
      return next(
        new AppError(
          403,
          "FORBIDDEN",
          "You do not have permission"
        )
      );
    }

    next();
  };
};
