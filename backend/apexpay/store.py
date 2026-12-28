"""Persistent sandbox intent store. Single-host SQLite only; no customer funds."""
from contextlib import contextmanager
import sqlite3
import time
from uuid import uuid4

class Conflict(Exception): pass
class Missing(Exception): pass

class Store:
    def __init__(self, path):
        self.path = str(path)
        with self.connect() as c:
            c.executescript("""
            PRAGMA journal_mode=WAL;
            CREATE TABLE IF NOT EXISTS quotes(
              id TEXT PRIMARY KEY, owner TEXT NOT NULL, send_pence INTEGER NOT NULL,
              fee_pence INTEGER NOT NULL, receive_kobo INTEGER NOT NULL, expires_at INTEGER NOT NULL);
            CREATE TABLE IF NOT EXISTS payments(
              id TEXT PRIMARY KEY, owner TEXT NOT NULL, key TEXT NOT NULL,
              quote_id TEXT NOT NULL UNIQUE REFERENCES quotes(id), total_pence INTEGER NOT NULL,
              state TEXT NOT NULL, provider_id TEXT UNIQUE, consent_url TEXT,
              updated_at INTEGER NOT NULL, UNIQUE(owner,key));
            CREATE TABLE IF NOT EXISTS audit(
              seq INTEGER PRIMARY KEY AUTOINCREMENT, payment_id TEXT NOT NULL,
              event TEXT NOT NULL, timestamp INTEGER NOT NULL);
            """)
    @contextmanager
    def connect(self):
        c = sqlite3.connect(self.path, timeout=10)
        c.row_factory = sqlite3.Row
        c.execute("PRAGMA foreign_keys=ON")
        try:
            yield c
            c.commit()
        except BaseException:
            c.rollback()
            raise
        finally:
            c.close()
    def save_quote(self, owner, q):
        q = dict(q, id=str(uuid4()), expires_at=int(time.time()) + 300)
        with self.connect() as c:
            c.execute("INSERT INTO quotes VALUES(?,?,?,?,?,?)",
                (q["id"],owner,q["send_pence"],q["fee_pence"],q["receive_kobo"],q["expires_at"]))
        return q
    def reserve(self, owner, key, quote_id):
        with self.connect() as c:
            c.execute("BEGIN IMMEDIATE")
            existing = c.execute("SELECT * FROM payments WHERE owner=? AND key=?", (owner,key)).fetchone()
            if existing:
                if existing["quote_id"] != quote_id: raise Conflict("Idempotency key reused")
                return dict(existing), False
            q = c.execute("SELECT * FROM quotes WHERE id=? AND owner=?", (quote_id,owner)).fetchone()
            if not q: raise Missing()
            if q["expires_at"] <= time.time(): raise Conflict("Quote expired")
            if c.execute("SELECT 1 FROM payments WHERE quote_id=?", (quote_id,)).fetchone():
                raise Conflict("Quote already used")
            id = str(uuid4())
            c.execute("INSERT INTO payments VALUES(?,?,?,?,?,?,?,?,?)",
                (id,owner,key,quote_id,q["send_pence"]+q["fee_pence"],"CREATING",None,None,int(time.time())))
            c.execute("INSERT INTO audit(payment_id,event,timestamp) VALUES(?,?,?)", (id,"RESERVED",int(time.time())))
            return dict(c.execute("SELECT * FROM payments WHERE id=?", (id,)).fetchone()), True
    def get(self, owner, id):
        with self.connect() as c:
            r = c.execute("SELECT * FROM payments WHERE owner=? AND id=?", (owner,id)).fetchone()
            if not r: raise Missing()
            return dict(r)
    def constructed(self, owner, id, provider_id, link):
        with self.connect() as c:
            c.execute("UPDATE payments SET provider_id=?,consent_url=?,state='AWAITING_CONSENT',updated_at=? WHERE id=? AND owner=? AND state='CREATING'",
                (provider_id,link,int(time.time()),id,owner))
            c.execute("INSERT INTO audit(payment_id,event,timestamp) VALUES(?,?,?)", (id,"PROVIDER_CREATED",int(time.time())))
        return self.get(owner,id)
    def transition(self, owner, id, state):
        with self.connect() as c:
            c.execute("BEGIN IMMEDIATE")
            r = c.execute("SELECT state FROM payments WHERE id=? AND owner=?",(id,owner)).fetchone()
            if not r: raise Missing()
            current = r["state"]
            terminal = {"COLLECTION_OBSERVED","CANCELLED","FAILED","REVIEW_REQUIRED","CREATION_UNCERTAIN"}
            if current in terminal and state != current:
                state = "REVIEW_REQUIRED" if current != "CREATION_UNCERTAIN" else current
            if current == "COLLECTION_SENT" and state == "AWAITING_CONSENT":
                state = current
            if state != current:
                c.execute("UPDATE payments SET state=?,updated_at=? WHERE id=? AND owner=?",(state,int(time.time()),id,owner))
                c.execute("INSERT INTO audit(payment_id,event,timestamp) VALUES(?,?,?)",(id,state,int(time.time())))
        return self.get(owner,id)
