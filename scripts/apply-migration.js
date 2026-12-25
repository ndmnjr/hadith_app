const fs = require("fs");
const path = require("path");
const { createClient } = require("./lib/db");

async function main() {
  const migration = process.argv[2] || "supabase/migrations/20260608_mvp_schema_rpc.sql";
  const sql = fs.readFileSync(path.join(__dirname, "..", migration), "utf8");
  const client = createClient();
  await client.connect();
  await client.query(sql);
  await client.end();
  console.log(`applied ${migration}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
