// Exports every collection in the database to a JSON file (same format as MongoDB Compass "Export Collection" -> JSON).
// Run with:  MONGODB_URI="mongodb+srv://..." npm run export
// Files are written to ./exports/<collection>.json

const fs = require("fs");
const path = require("path");
const { MongoClient, BSON } = require("mongodb");
const EJSON = BSON.EJSON;

const MONGODB_URI = process.env.MONGODB_URI;
const DB_NAME = process.env.DB_NAME || "afterschool";

async function run() {
    if (!MONGODB_URI) throw new Error("MONGODB_URI environment variable is not set");
    const client = await MongoClient.connect(MONGODB_URI);
    const db = client.db(DB_NAME);
    const outDir = path.join(__dirname, "exports");
    fs.mkdirSync(outDir, { recursive: true });

    const collections = await db.listCollections().toArray();
    for (const c of collections) {
        const docs = await db.collection(c.name).find({}).toArray();
        // EJSON keeps ObjectIds and dates as {"$oid": ...} / {"$date": ...} like Compass does
        fs.writeFileSync(path.join(outDir, DB_NAME + "." + c.name + ".json"), EJSON.stringify(docs, null, 2, { relaxed: false }));
        console.log("Exported " + docs.length + " documents from " + c.name);
    }
    await client.close();
}

run().catch(function (err) { console.error(err.message); process.exit(1); });
