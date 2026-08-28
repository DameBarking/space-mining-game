import "dotenv/config";
import express from "express";
import cors from "cors";
import { setupSwagger } from "./_extras/api-docs/swagger.js";
import { errorHandler } from "./src/utils/_errors.js";
import playerRouter from "./src/routes/players.route.js";
import itemRouter from "./src/routes/items.route.js";
import shopRouter from "./src/routes/shops.route.js";
import { runRouter, playerRunsRouter } from "./src/routes/runs.route.js";
import inventoryRouter from "./src/routes/inventory.route.js";
import {
    runSessionsRouter,
    sessionsRouter,
} from "./src/routes/sessions.route.js";
import leaderboardRouter from "./src/routes/leaderboards.route.js";
import authRouter from "./src/routes/auth.route.js";
import mapRouter from "./src/routes/maps.route.js";
import blockRouter from "./src/routes/blocks.route.js";
import { DAYS_TILL_QUOTA } from "./src/models/sessions.model.js";

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static("public"));

// Routes
app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.get("/api/config", (req, res) => res.json({ daysTillQuota: DAYS_TILL_QUOTA }));
app.use("/api/players", playerRouter);
app.use("/api/players/:id/runs", playerRunsRouter);
app.use("/api/items", itemRouter);
app.use("/api/shop", shopRouter);
app.use("/api/runs", runRouter);
app.use("/api/runs/:id/inventory", inventoryRouter);
app.use("/api/runs/:id/sessions", runSessionsRouter);
app.use("/api/sessions", sessionsRouter);
app.use("/api/leaderboard", leaderboardRouter);
app.use("/api/auth", authRouter);
app.use("/api/maps", mapRouter);
app.use("/api/blocks", blockRouter);

// Swagger API docs
await setupSwagger(app);

// Global error handler (must be last)
app.use(errorHandler);

// Only start the server if this file is run directly (not imported by tests)

const PORT = process.env.PORT || 3000;
const server = app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
    console.log(`API docs at http://localhost:${PORT}/api-docs`);
});
server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
        console.error(
            `Port ${PORT} is already in use. Try a different port by setting the PORT environment variable.`,
        );
        process.exit(1);
    }
    throw err;
});

export default app;
