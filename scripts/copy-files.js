// Copies the audio and the page images to a Cloudflare R2 bucket, under the same paths:
// audio/vol-1/... and book-pages/vol-1/...
//   node scripts/copy-files.js                 from Supabase Storage
//   node scripts/copy-files.js --from folder   from a folder that holds audio/ or book-pages/
// Files already in R2 with the same size are skipped, so it can be run again after a stop.
// It only reads from Supabase, and never deletes anything.
require("dotenv").config({ quiet: true });
const fs = require("fs/promises");
const path = require("path");
const { parseArgs } = require("node:util");
const { createClient } = require("@supabase/supabase-js");
const { AwsClient } = require("aws4fetch");

const TYPES = { ".mp3": "audio/mpeg", ".webp": "image/webp" };
const AT_ONCE = 6;

function setting(name) {
  const value = process.env[name];
  if (!value || value.includes("replace-with")) throw new Error(`${name} is not set in .env`);
  return value.replace(/\/+$/, "");
}

async function filesInSupabase() {
  const url = setting("SUPABASE_URL");
  const storage = `${url}/storage/v1/object/public/`;
  const supabase = createClient(url, setting("SUPABASE_ANON_KEY"), { auth: { persistSession: false } });
  const column = async (table, name) => {
    const values = [];
    for (;;) {
      const { data, error } = await supabase
        .from(table).select(name).order(name).range(values.length, values.length + 999);
      if (error) throw new Error(`${table}: ${error.message}`);
      if (!data.length) return values;
      values.push(...data.map((row) => row[name]));
    }
  };
  const audio = (await column("recordings", "url"))
    .filter((address) => address.startsWith(storage))
    .map((address) => address.slice(storage.length));
  const images = [
    ...(await column("printed_pages", "image_path")),
    ...(await column("volume_intro_pages", "image_path"))
  ].map((image) => `book-pages/${image}`);
  return [...new Set([...audio, ...images])].map((key) => ({
    key,
    size: async () => {
      const response = await fetch(storage + key, { method: "HEAD" });
      if (!response.ok) throw new Error(`Supabase answered ${response.status}`);
      return Number(response.headers.get("content-length"));
    },
    read: async () => {
      const response = await fetch(storage + key);
      if (!response.ok) throw new Error(`Supabase answered ${response.status}`);
      return Buffer.from(await response.arrayBuffer());
    }
  }));
}

async function filesInFolder(folder) {
  const entries = await fs.readdir(folder, { recursive: true, withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile() && TYPES[path.extname(entry.name).toLowerCase()])
    .map((entry) => {
      const file = path.join(entry.parentPath, entry.name);
      return {
        key: path.relative(folder, file).split(path.sep).join("/"),
        size: async () => (await fs.stat(file)).size,
        read: () => fs.readFile(file)
      };
    });
  const wrong = files.find(({ key }) => !/^(audio|book-pages)\/vol-\d+\//.test(key));
  if (wrong) throw new Error(`${wrong.key}: paths must begin with audio/vol-N/ or book-pages/vol-N/`);
  return files;
}

async function main() {
  const { values } = parseArgs({ options: { from: { type: "string" } } });
  const bucket = `${setting("R2_ENDPOINT")}/${setting("R2_BUCKET")}/`;
  const r2 = new AwsClient({
    accessKeyId: setting("R2_ACCESS_KEY_ID"),
    secretAccessKey: setting("R2_SECRET_ACCESS_KEY"),
    service: "s3",
    region: "auto"
  });
  const address = (key) => bucket + key.split("/").map(encodeURIComponent).join("/");

  const files = values.from ? await filesInFolder(values.from) : await filesInSupabase();
  if (!files.length) throw new Error("no files found");
  console.log(`${files.length} files`);

  const failed = [];
  let copied = 0;
  let skipped = 0;
  let bytes = 0;

  async function copy({ key, size, read }) {
    const there = await r2.fetch(address(key), { method: "HEAD" });
    if (there.status === 401 || there.status === 403) {
      throw new Error("R2 refused the key: check the R2_ values in .env");
    }
    if (there.ok && Number(there.headers.get("content-length")) === (await size())) {
      skipped++;
      return;
    }
    const body = await read();
    const saved = await r2.fetch(address(key), {
      method: "PUT",
      body,
      headers: {
        "content-type": TYPES[path.extname(key).toLowerCase()] ?? "application/octet-stream",
        "cache-control": "public, max-age=3600"
      }
    });
    if (!saved.ok) throw new Error(`R2 answered ${saved.status} ${await saved.text()}`);
    copied++;
    bytes += body.length;
  }

  // The first file alone, so that a wrong key or bucket name stops everything at once.
  await copy(files[0]);
  const queue = files.slice(1);
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let file = queue.shift(); file; file = queue.shift()) {
        await copy(file).catch((error) => failed.push(`${file.key}: ${error.message}`));
        const done = copied + skipped + failed.length;
        if (done % 50 === 0) console.log(`${done} / ${files.length}`);
      }
    })
  );

  console.log(`copied ${copied} (${(bytes / 1e6).toFixed(1)} MB), already there ${skipped}, failed ${failed.length}`);
  if (failed.length) {
    console.error(failed.slice(0, 20).join("\n"));
    console.error("run the same command again to retry");
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
