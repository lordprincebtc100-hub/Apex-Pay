/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { rm } from "node:fs/promises";
import path from "node:path";

const root = path.join(process.cwd(), "node_modules");
await rm(path.join(root, "sharp"), { recursive: true, force: true });
await rm(path.join(root, "@img"), { recursive: true, force: true });
