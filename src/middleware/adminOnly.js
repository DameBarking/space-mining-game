import { AppError } from "../utils/_errors.js";

export const adminOnly = (req, res, next) => {
    const key = req.headers["x-admin-key"];

    if (!process.env.ADMIN_KEY || key !== process.env.ADMIN_KEY) {
        return next(new AppError("UNAUTHORIZED", "Invalid or missing admin key"));
    }
    next();
};
