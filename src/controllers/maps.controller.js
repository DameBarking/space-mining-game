import { AppError } from "../utils/_errors.js";
import { getAllMapsRecords, getMapByIdRecords } from "../models/maps.model.js";

/** GET /api/maps
 *  Query params: ?level= 
 */
export const getAllMaps = async (req, res, next) => {
    try {
        const { level } = req.query;

        if (level !== undefined && Number.isNaN(Number(level))) {
            throw new AppError("VALIDATION_ERROR", "level must be a number");
        }

        const result = await getAllMapsRecords({ level });
        res.json(result);
    } catch (err) {
        next(err);
    }
};

// GET /api/maps/:id
export const getMapById = async (req, res, next) => {
    try {
        const map = await getMapByIdRecords(req.params.id);
        if (!map)
            throw new AppError("NOT_FOUND", `Map '${req.params.id}' not found`);
        res.json(map);
    } catch (err) {
        next(err);
    }
};
