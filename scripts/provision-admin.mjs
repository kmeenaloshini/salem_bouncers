/**
 * One-time, non-destructive admin provisioning script.
 *
 * Usage:
 *   ADMIN_EMAIL="admin@example.com" ADMIN_NAME="Salem Admin" ADMIN_PASSWORD="..." npm run admin:provision
 *
 * Safety guarantees:
 *  - Never hardcodes credentials.
 *  - Never resets the password of an existing user.
 *  - Never reactivates a disabled user.
 *  - Never deletes or replaces existing users.
 *  - Never logs passwords or password hashes.
 */
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/server/auth/password.ts";

function loadOptionalEnvFile(filename) {
  const fullPath = path.resolve(process.cwd(), filename);
  if (fs.existsSync(fullPath) && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(fullPath);
  }
}

function isValidEmail(email) {
  return email.length > 3 && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validatePasswordStrength(password) {
  if (password.length < 12 || password.length > 200) {
    return "ADMIN_PASSWORD must be between 12 and 200 characters.";
  }
  const classes = [
    /[a-z]/.test(password),
    /[A-Z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;

  if (password.length < 16 && classes < 3) {
    return "ADMIN_PASSWORD must include at least 3 character types (lowercase, uppercase, digits, symbols), or be a 16+ character passphrase.";
  }
  return null;
}

function promptHidden(question) {
  return new Promise((resolve, reject) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });
    const stdoutWrite = rl._writeToOutput;
    let muted = false;
    rl._writeToOutput = function writeMasked(str) {
      if (!muted) stdoutWrite.call(rl, str);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
    muted = true;
    process.stdout.write(question);
    rl.on("SIGINT", () => {
      rl.close();
      reject(new Error("Provisioning cancelled."));
    });
  });
}

async function main() {
  loadOptionalEnvFile(".env");
  loadOptionalEnvFile(".env.local");

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set. Configure .env before provisioning an admin.");
  }

  const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  const name = (process.env.ADMIN_NAME ?? "Admin").trim();
  let password = process.env.ADMIN_PASSWORD ?? "";

  if (!isValidEmail(email)) {
    throw new Error("Set a valid ADMIN_EMAIL environment variable.");
  }
  if (!name || name.length > 120) {
    throw new Error("ADMIN_NAME must be between 1 and 120 characters.");
  }

  if (!password) {
    if (!process.stdin.isTTY) {
      throw new Error("ADMIN_PASSWORD must be provided via environment or interactive TTY.");
    }
    password = await promptHidden("Enter initial admin password (min 12 chars): ");
  }

  const passwordIssue = validatePasswordStrength(password);
  if (passwordIssue) {
    throw new Error(passwordIssue);
  }

  const prisma = new PrismaClient({ errorFormat: "minimal", log: [] });
  try {
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, role: true, isActive: true },
    });

    if (existing) {
      console.log(
        `Admin provisioning skipped: account already exists for ${existing.email} (active=${existing.isActive}, role=${existing.role}). Existing account was not modified.`,
      );
      return;
    }

    const passwordHash = await hashPassword(password);
    const created = await prisma.user.create({
      data: {
        email,
        name,
        passwordHash,
        role: "SUPER_ADMIN",
        isActive: true,
        sessionVersion: 1,
      },
      select: { id: true, email: true, name: true, role: true },
    });

    console.log(
      `Admin account provisioned: ${created.email} (id=${created.id}, role=${created.role}).`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : "Admin provisioning failed.";
  console.error(`Provisioning error: ${message}`);
  process.exit(1);
});
