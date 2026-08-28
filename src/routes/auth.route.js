import { Router } from "express";
import { register, login } from "../controllers/auth.controller.js";

const authRouter = Router();

// POST /api/auth/register - create account (hashes password)
// POST /api/auth/login    - verify credentials, return JWT
authRouter.post("/register", register);
authRouter.post("/login", login);

export default authRouter;
