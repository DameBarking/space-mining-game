import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { AppError } from "../utils/_errors.js";
import { createPlayerRecords, getPlayerWithPasswordRecords } from "../models/players.model.js";
import { assertPlayerUsernameAndEmailAvailable } from "../utils/_requestHelpers.js";

const JWT_SECRET = process.env.JWT_SECRET || "insecure-default-jwt-secret-change-me";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";
const SALT_ROUNDS = 10;

/** POST /api/auth/register
 *  body: { username, email, password }
 *  Returns the new player and a JWT.
 */
export const register = async (req, res, next) => {
    try {
        const { username, email, password } = req.body;

        if (!username)
            throw new AppError("VALIDATION_ERROR", "username is required");
        if (!email)
            throw new AppError("VALIDATION_ERROR", "email is required");
        if (!password)
            throw new AppError("VALIDATION_ERROR", "password is required");
        if (password.length < 6)
            throw new AppError("VALIDATION_ERROR", "password must be at least 6 characters");

        await assertPlayerUsernameAndEmailAvailable(username, email);

        const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

        const player = await createPlayerRecords({
            id: randomUUID(),
            username,
            passwordHash,
            email,
        });

        const token = jwt.sign(
            { playerId: player.id, username: player.username },
            JWT_SECRET,
            { expiresIn: JWT_EXPIRES_IN }
        );

        res.status(201).json({ player, token });
    } catch (err) {
        next(err);
    }
};

/** POST /api/auth/login
 *  body: { username, password }
 *  Returns the player and a JWT.
 */
export const login = async (req, res, next) => {
    try {
        const { username, password } = req.body;

        if (!username)
            throw new AppError("VALIDATION_ERROR", "username is required");
        if (!password)
            throw new AppError("VALIDATION_ERROR", "password is required");

        const record = await getPlayerWithPasswordRecords(username);
        if (!record)
            throw new AppError("UNAUTHORIZED", "Invalid credentials");

        const passwordMatch = await bcrypt.compare(password, record.passwordHash);
        if (!passwordMatch)
            throw new AppError("UNAUTHORIZED", "Invalid credentials");

        const player = {
            id: record.id,
            username: record.username,
            email: record.email,
            createdAt: record.createdAt,
        };

        const token = jwt.sign(
            { playerId: player.id, username: player.username },
            JWT_SECRET,
            { expiresIn: JWT_EXPIRES_IN }
        );

        res.json({ player, token });
    } catch (err) {
        next(err);
    }
};
