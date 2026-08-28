import { AppError } from "../utils/_errors.js";
import { getLeaderboardRecords } from "../models/leaderboards.model.js";

const VALID_SORTS = ["days", "blocks", "money"];

// GET /api/leaderboard?limit=10&sort=days
export const getLeaderboard = async (req, res, next) => {
    try {
        const limit = req.query.limit ? Number(req.query.limit) : 10;
        const sort = VALID_SORTS.includes(req.query.sort)
            ? req.query.sort
            : "days";

        if (isNaN(limit) || limit < 1) {
            throw new AppError(
                "VALIDATION_ERROR",
                "limit must be a positive number",
            );
        }

        const result = await getLeaderboardRecords(limit, sort);
        res.json(result);
    } catch (err) {
        next(err);
    }
};
