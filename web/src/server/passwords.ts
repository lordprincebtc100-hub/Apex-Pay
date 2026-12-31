/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import bcrypt from "bcryptjs";

const ROUNDS = 12;

export function passwordByteLength(password: string): number {
  return Buffer.byteLength(password, "utf8");
}

export async function hashPassword(password: string): Promise<string> {
  if (password.length < 10 || passwordByteLength(password) > 72) {
    throw new Error("Password must be at least 10 characters and at most 72 bytes");
  }
  return bcrypt.hash(password, ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  if (passwordByteLength(password) > 72) return false;
  return bcrypt.compare(password, hash);
}
