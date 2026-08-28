import { AppError } from "../utils/_errors.js";
import { getAllBlocksRecords } from "../models/blocks.model.js";

/** GET /api/blocks
 *  Query params: ?maxLevel= 
 */
export const getAllBlocks = async (req, res, next) => {
    try {
        const { maxLevel } = req.query;

        if (maxLevel !== undefined && Number.isNaN(Number(maxLevel))) {
            throw new AppError("VALIDATION_ERROR", "maxLevel must be a number");
        }

        const result = await getAllBlocksRecords({ maxLevel });
        res.json(result);
    } catch (err) {
        next(err);
    }
};
