import bcrypt from "bcryptjs";

const password = process.argv[2];
const hash = process.env.AUTH_PASSWORD_HASH;

if (!password) {
  console.error("Usage: node --env-file=.env.local scripts/verify-password.mjs '<your-password>'");
  process.exit(1);
}

console.log("Hash loaded:", JSON.stringify(hash));
console.log("Hash length:", hash?.length);
const ok = await bcrypt.compare(password, hash ?? "");
console.log("Match:", ok);
