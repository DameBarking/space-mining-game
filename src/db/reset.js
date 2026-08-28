import fs from "fs";
import path from "path";
import { execSync } from "child_process";
import { fileURLToPath } from "url";
import "dotenv/config";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..", "..");

const dbUrl = process.env.DATABASE_URL || "file:local.db";
const dbPath = dbUrl.replace("file:", "");
const absoluteDbPath = path.resolve(projectRoot, dbPath);

const resetDatabase = async () => {
    try {
        if (fs.existsSync(absoluteDbPath)) {
            fs.unlinkSync(absoluteDbPath);
            console.log(`Deleted old database: ${dbPath}`);
        }

        console.log("Creating tables from schema...");
        execSync("npx drizzle-kit push", {
            cwd: projectRoot,
            stdio: "inherit",
        });

        console.log("Seeding database...");
        const { db } = await import("./connection.js");
        const { seed } = await import("./seed.js");
        await seed(db);

        console.log("Done! Database is ready.");
    } catch (error) {
        console.error("Failed to reset database:", error.message);
        process.exit(1);
    }
};

resetDatabase();
