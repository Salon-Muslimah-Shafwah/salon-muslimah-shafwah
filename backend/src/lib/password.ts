import bcrypt from "bcryptjs";
export async function hashPassword(password: string) {
  if (bcrypt.truncates(password)) throw new Error("Kata sandi maksimal 72 byte.");
  return bcrypt.hash(password, 12);
}
export async function verifyPassword(password: string, hash: string) {
  if (bcrypt.truncates(password) || !/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(hash))
    return false;
  return bcrypt.compare(password, hash.replace(/^\$2y\$/, "$2b$"));
}
