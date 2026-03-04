import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";
import path from "path";

// Load environment variables for drizzle-kit commands
config({ path: path.resolve(process.cwd(), ".env.local") });
config({ path: path.resolve(process.cwd(), ".env") });

export default defineConfig({
    schema: "./src/db/schema/*",
    out: "./migrations",
    dialect: "postgresql",
    // Force using standard pg driver for CI/CD (not Neon serverless)
    dbCredentials: {
        url: process.env.DATABASE_URL!,
    },
    migrations: {
        prefix: "timestamp",
        table: "__drizzle_migrations__",
        schema: "public",
    },
    verbose: true,
    strict: true,
}); 