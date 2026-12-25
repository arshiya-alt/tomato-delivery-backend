import "dotenv/config";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is missing");
}

export type UserRole =
  | "CUSTOMER"
  | "RESTAURANT"
  | "RIDER"
  | "ADMIN";

export interface JwtPayload {
  userId: string;
  role: UserRole;
}

export const generateToken = (
  payload: JwtPayload
): string => {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: "7d",
  });
};

export const verifyToken = (
  token: string
): JwtPayload => {
  const decoded = jwt.verify(token, JWT_SECRET, {
    algorithms: ["HS256"],
  });

  if (
    typeof decoded === "string" ||
    typeof decoded.userId !== "string" ||
    !["CUSTOMER", "RESTAURANT", "RIDER", "ADMIN"].includes(
      decoded.role
    )
  ) {
    throw new Error("Invalid token payload");
  }

  return {
    userId: decoded.userId,
    role: decoded.role as UserRole,
  };
};
