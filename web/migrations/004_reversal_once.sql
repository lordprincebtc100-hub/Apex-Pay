-- This Source Code Form is subject to the terms of the Mozilla Public
-- License, v. 2.0. If a copy of the MPL was not distributed with this
-- file, You can obtain one at https://mozilla.org/MPL/2.0/.

-- Additive. A posted transaction may be reversed at most once.

CREATE UNIQUE INDEX IF NOT EXISTS journal_transactions_reverses_id_uidx
  ON journal_transactions (reverses_id)
  WHERE reverses_id IS NOT NULL;
