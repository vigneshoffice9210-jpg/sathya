import path from "node:path";

// The website runs from frontend/ and the CLI scripts from backend/, so find backend/ from either.
// Override with STORAGE_DIR if uploads and the secret key should live somewhere else (e.g. a mounted volume).
const cwd = process.cwd();
export const BACKEND_DIR = path.basename(cwd) === "backend" ? cwd : path.resolve(cwd, "..", "backend");
export const STORAGE_DIR = process.env.STORAGE_DIR || path.join(BACKEND_DIR, "storage");
