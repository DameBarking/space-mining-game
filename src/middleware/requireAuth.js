import jwt from "jsonwebtoken";
import { AppError } from "../utils/_errors.js";

const JWT_SECRET = process.env.JWT_SECRET || "insecure-default-jwt-secret-change-me";
if (!process.env.JWT_SECRET) {
    console.warn(
        "[requireAuth] JWT_SECRET is not set, an insecure default is being used. Set JWT_SECRET in your .env",
    );
}

export const requireAuth = (req, res, next) => {
    const authHeader = req.headers["authorization"] || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

    if (!token) {
        return next(new AppError("UNAUTHORIZED", "Login required"));
    }

    try {
        const payload = jwt.verify(token, JWT_SECRET);
        req.player = { id: payload.playerId, username: payload.username };
        next();
    } catch {
        next(new AppError("UNAUTHORIZED", "Invalid or expired token"));
    }
};
