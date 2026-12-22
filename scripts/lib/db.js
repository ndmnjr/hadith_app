require("dotenv").config({ quiet: true });
const { Client } = require("pg");

// Runs work(client) in one transaction. Without apply everything is rolled back at the
// end, so a trial run reports exactly what a real one would do.
async function inTransaction(apply, work) {
  const client = new Client({
    connectionString: process.env.SUPABASE_DB_URL,
    ssl: { rejectUnauthorized: false }
  });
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

module.exports = { inTransaction };
