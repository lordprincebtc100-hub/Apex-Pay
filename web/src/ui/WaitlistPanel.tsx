/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { publicWaitlistEnabled } from "@/server/waitlist";
import { WaitlistForm } from "@/ui/WaitlistForm";

export function WaitlistPanel() {
  if (!publicWaitlistEnabled()) {
    return <p className="lede">Waitlist opening soon</p>;
  }
  return <WaitlistForm />;
}
