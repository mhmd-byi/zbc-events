import "server-only";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

// Passwords are stored as "salt:hash", never as typed.
function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, { N: 16384, r: 8, p: 5 }, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await derive(password, salt);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

// Checked when there is no such user, so the reply takes just as long and does
// not show which emails have accounts.
const nobody = `${"0".repeat(32)}:${"0".repeat(128)}`;

export async function checkPassword(password: string, stored = nobody) {
  const [salt, hash] = stored.split(":");
  const actual = await derive(password, Buffer.from(salt, "hex"));
  return timingSafeEqual(actual, Buffer.from(hash, "hex"));
}
