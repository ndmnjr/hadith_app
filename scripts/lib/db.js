require("dotenv").config({ quiet: true });
const { Client } = require("pg");

// A database on this computer has no SSL; the hosted one requires it.
function createClient() {
  const connectionString = process.env.SUPABASE_DB_URL;
  if (!connectionString) throw new Error("SUPABASE_DB_URL is not set");
  const local = ["localhost", "127.0.0.1"].includes(new URL(connectionString).hostname);
  return new Client({ connectionString, ssl: local ? false : { rejectUnauthorized: false } });
}

// Runs work(client) in one transaction. Without apply everything is rolled back at the
// end, so a trial run reports exactly what a real one would do.
async function inTransaction(apply, work) {
  const client = createClient();
  await client.connect();
  try {
    await client.query("begin");
    await work(client);
    await client.query(apply ? "commit" : "rollback");
    console.log(apply ? "saved" : "trial run, nothing saved (add --apply to save)");
  } finally {
    await client.end();
  }
}

module.exports = { createClient, inTransaction };
