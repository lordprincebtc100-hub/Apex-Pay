-- Additive ledger guards. Do not edit earlier published migrations.

CREATE OR REPLACE FUNCTION assert_entry_currency() RETURNS trigger AS $$
DECLARE
  account_currency text;
BEGIN
  SELECT currency INTO account_currency FROM ledger_accounts WHERE id = NEW.account_id;
  IF account_currency IS DISTINCT FROM NEW.currency THEN
    RAISE EXCEPTION 'entry currency must match account currency';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS journal_entries_currency_match ON journal_entries;
CREATE TRIGGER journal_entries_currency_match
  BEFORE INSERT ON journal_entries
  FOR EACH ROW EXECUTE PROCEDURE assert_entry_currency();

CREATE OR REPLACE FUNCTION assert_journal_balanced() RETURNS trigger AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM journal_entries
    WHERE transaction_id = NEW.transaction_id
    GROUP BY currency
    HAVING SUM(amount_minor) <> 0
  ) THEN
    RAISE EXCEPTION 'journal entries must sum to zero';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS journal_entries_balanced ON journal_entries;
CREATE CONSTRAINT TRIGGER journal_entries_balanced
  AFTER INSERT ON journal_entries
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE PROCEDURE assert_journal_balanced();
