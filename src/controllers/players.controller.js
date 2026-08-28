import { randomUUID } from "crypto";
import { AppError } from "../utils/_errors.js";
import { createPlayerRecords, deletePlayerRecords, getAllPlayersRecords, getPlayerByUsernameRecords, getPlayerWithPasswordByIdRecords, setTutorialCompletedRecords, updatePlayerPasswordRecords, updatePlayerRecords } from "../models/players.model.js";
import { requirePlayer, assertPlayerUsernameAndEmailAvailable, pickUpdateFields } from "../utils/_requestHelpers.js";
import bcrypt from 'bcryptjs'

// GET /api/players
export const getAllPlayers = async (req, res, next) => {
    try {
        const { username } = req.query;
        const result = await getAllPlayersRecords({ username });
        res.json(result);
    } catch (err) {
        next(err);
    }
};

// GET /api/players/:id
export const getPlayerById = async (req, res, next) => {
    try {
        const player = await requirePlayer(req.params.id);
        const isOwner = req.player.id === player.id;
        if (!isOwner) {
            const { email, tutorialCompleted, ...publicPlayer } = player;
            return res.json(publicPlayer);
        }

        res.json(player);
    } catch (err) {
        next(err);
    }
};

/** POST /api/players
 *  body: { username, password, email }
 */
export const createPlayer = async (req, res, next) => {
    try {
        const { username, password, email } = req.body;

        if (!username)
            throw new AppError("VALIDATION_ERROR", "username is required");
        if (!password)
            throw new AppError("VALIDATION_ERROR", "password is required");
        if (!email) throw new AppError("VALIDATION_ERROR", "email is required");

        await assertPlayerUsernameAndEmailAvailable(username, email);
        const passwordHash = await bcrypt.hash(password, 10)
        const player = await createPlayerRecords({
            id: randomUUID(),
            username,
            passwordHash,
            email,
        });

        res.status(201).json(player);
    } catch (err) {
        next(err);
    }
};

/** PUT /api/players/:id
 *  body: any subset of { username, email }
 */
export const updatePlayer = async (req, res, next) => {
    try {
        const player = await requirePlayer(req.params.id);

        if (req.player.id !== player.id)
            throw new AppError(
                "UNAUTHORIZED",
                "You can only update your own account",
            );

        const fields = pickUpdateFields(req.body, ["username", "email"]);

        if (fields.username && fields.username !== player.username) {
            const existing = await getPlayerByUsernameRecords(
                fields.username,
            );
            if (existing)
                throw new AppError(
                    "CONFLICT",
                    "username already taken",
                );
        }

        const updated = await updatePlayerRecords(
            req.params.id,
            fields,
        );
        res.json(updated);
    } catch (err) {
        next(err);
    }
};

// DELETE /api/players/:id
export const deletePlayer = async (req, res, next) => {
    try {
        const player = await requirePlayer(req.params.id);

        if (req.player.id !== player.id)
            throw new AppError(
                "UNAUTHORIZED",
                "You can only delete your own account",
            );

        await deletePlayerRecords(req.params.id);
        res.status(204).send();
    } catch (err) {
        next(err);
    }
};

/** PUT /api/players/:id/password
 *  body: { currentPassword, newPassword }
 */
export const changePassword = async (req, res, next) => {
    try {
        const { currentPassword, newPassword } = req.body;

        if (!currentPassword)
            throw new AppError(
                "VALIDATION_ERROR",
                "currentPassword is required",
            );
        if (!newPassword)
            throw new AppError("VALIDATION_ERROR", "newPassword is required");
        if (newPassword.length < 6)
            throw new AppError(
                "VALIDATION_ERROR",
                "newPassword must be at least 6 characters",
            );

        const player = await getPlayerWithPasswordByIdRecords(req.params.id);
        if (!player)
            throw new AppError(
                "NOT_FOUND",
                `Player '${req.params.id}' not found`,
            );

        if (req.player.id !== player.id)
            throw new AppError(
                "UNAUTHORIZED",
                "You can only change your own password",
            );

        const currentMatches = await bcrypt.compare(
            currentPassword,
            player.passwordHash,
        );
        if (!currentMatches)
            throw new AppError(
                "UNAUTHORIZED",
                "Current password is incorrect",
            );

        const newPasswordHash = await bcrypt.hash(newPassword, 10);
        await updatePlayerPasswordRecords(req.params.id, newPasswordHash);

        res.json({ success: true });
    } catch (err) {
        next(err);
    }
};

// POST /api/players/:id/tutorial-complete
export const completeTutorial = async (req, res, next) => {
    try {
        const player = await requirePlayer(req.params.id);

        if (req.player.id !== player.id)
            throw new AppError(
                "UNAUTHORIZED",
                "You can only update your own tutorial progress",
            );

        const updated = await setTutorialCompletedRecords(req.params.id);
        res.json(updated);
    } catch (err) {
        next(err);
    }
};
