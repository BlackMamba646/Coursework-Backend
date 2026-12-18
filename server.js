// After School Lessons - Express.js REST API
// Runs on Node.js, stores data in MongoDB Atlas using the NATIVE MongoDB driver (no Mongoose).

const express = require("express");
const path = require("path");
const fs = require("fs");
const { MongoClient, ObjectId } = require("mongodb");

const PORT = process.env.PORT || 3000;
// The connection string is read from an environment variable so the password is never committed to GitHub.
// On render.com it is set in the "Environment" tab of the service.
const MONGODB_URI = process.env.MONGODB_URI;
const DB_NAME = process.env.DB_NAME || "afterschool";

if (!MONGODB_URI) {
    console.error("MONGODB_URI environment variable is not set");
    process.exit(1);
}

const app = express();
let db; // set once we have connected to MongoDB

// ---------------------------------------------------------------------------
// MIDDLEWARE
// ---------------------------------------------------------------------------

// 1. Parse JSON request bodies (so req.body works for POST and PUT)
app.use(express.json());

// 2. CORS: the front-end is on GitHub Pages (a different domain) so the browser
//    needs these headers before it will let fetch() read our responses.
app.use(function (req, res, next) {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    if (req.method === "OPTIONS") {
        return res.sendStatus(204); // browser "preflight" check before a POST/PUT
    }
    next();
});

// 3. LOGGER middleware: prints every request to the server console (visible in render.com logs).
//    Format: [time] METHOD url -> status (duration ms) body
app.use(function (req, res, next) {
    const start = Date.now();
    // 'finish' fires after the response has been sent, so we know the status code
    res.on("finish", function () {
        let line = "[" + new Date().toISOString() + "] " + req.method + " " + req.originalUrl +
            " -> " + res.statusCode + " (" + (Date.now() - start) + " ms)";
        if (req.method === "POST" || req.method === "PUT") {
            line += " body=" + JSON.stringify(req.body);
        }
        console.log(line);
    });
    next();
});

// 4. STATIC FILE middleware for lesson images.
//    GET /images/maths.svg -> sends the file if it exists, otherwise a 404 error message.
app.use("/images", function (req, res) {
    // path.basename stops someone requesting "../server.js" to escape the folder
    const fileName = path.basename(decodeURIComponent(req.path));
    const filePath = path.join(__dirname, "static", "images", fileName);

    fs.stat(filePath, function (err, fileInfo) {
        if (err || !fileInfo.isFile()) {
            return res.status(404).json({ error: "Image not found: " + fileName });
        }
        res.sendFile(filePath);
    });
});

// ---------------------------------------------------------------------------
// HELPERS
// ---------------------------------------------------------------------------

// Turns a string into a MongoDB ObjectId, or returns null if it is not a valid id.
function toObjectId(id) {
    return ObjectId.isValid(id) ? new ObjectId(id) : null;
}

// Escapes characters that have a special meaning in regular expressions (e.g. "." or "+"),
// so a search for "1.5" looks for the text "1.5" literally.
function escapeRegex(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// ---------------------------------------------------------------------------
// REST API ROUTES
// ---------------------------------------------------------------------------

app.get("/", function (req, res) {
    res.send("After School Lessons API. Try GET /lessons");
});

// GET /lessons -> all lessons as JSON
app.get("/lessons", async function (req, res, next) {
    try {
        const lessons = await db.collection("lessons").find({}).toArray();
        res.json(lessons);
    } catch (err) { next(err); }
});

// [Challenge] GET /search?q=text -> lessons where topic, location, price OR space contains the text.
// The search is done by MongoDB on the server, not in the browser.
app.get("/search", async function (req, res, next) {
    try {
        const q = (req.query.q || "").trim();
        if (q === "") {
            return res.json(await db.collection("lessons").find({}).toArray());
        }
        const regex = escapeRegex(q);
        // $regexMatch only works on strings, so price and space (numbers) are converted with $toString
        const query = {
            $expr: {
                $or: [
                    { $regexMatch: { input: "$topic", regex: regex, options: "i" } },
                    { $regexMatch: { input: "$location", regex: regex, options: "i" } },
                    { $regexMatch: { input: { $toString: "$price" }, regex: regex } },
                    { $regexMatch: { input: { $toString: "$space" }, regex: regex } }
                ]
            }
        };
        const lessons = await db.collection("lessons").find(query).toArray();
        res.json(lessons);
    } catch (err) { next(err); }
});

// POST /orders -> save a new order in the "orders" collection
// Expected body: { name, phone, lessonIDs: [...], spaces: 3, lessons: [{ lessonId, quantity }] }
app.post("/orders", async function (req, res, next) {
    try {
        const order = req.body;
        if (!/^[A-Za-z\s]+$/.test(order.name || "") || !/^[0-9]+$/.test(order.phone || "")) {
            return res.status(400).json({ error: "Name must be letters only and phone must be numbers only" });
        }
        if (!Array.isArray(order.lessonIDs) || order.lessonIDs.length === 0) {
            return res.status(400).json({ error: "Order must contain at least one lesson" });
        }
        const newOrder = {
            name: order.name,
            phone: order.phone,
            lessonIDs: order.lessonIDs.map(toObjectId),
            spaces: Number(order.spaces),
            // per-lesson quantities, used by the /enrolment route
            lessons: (order.lessons || []).map(function (l) {
                return { lessonId: toObjectId(l.lessonId), quantity: Number(l.quantity) };
            }),
            createdAt: new Date()
        };
        const result = await db.collection("orders").insertOne(newOrder);
        res.status(201).json({ message: "Order saved", insertedId: result.insertedId });
    } catch (err) { next(err); }
});

// PUT /lessons/:id -> update ANY attribute(s) of a lesson, e.g. { "space": 3 } or { "price": 90, "location": "Hendon" }
// The value is SET to whatever is sent (not just increased/decreased).
app.put("/lessons/:id", async function (req, res, next) {
    try {
        const id = toObjectId(req.params.id);
        if (!id) return res.status(400).json({ error: "Invalid lesson id" });

        const updates = Object.assign({}, req.body);
        delete updates._id; // the _id can never be changed
        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ error: "Send at least one attribute to update" });
        }

        const result = await db.collection("lessons").updateOne({ _id: id }, { $set: updates });
        if (result.matchedCount === 0) return res.status(404).json({ error: "Lesson not found" });

        const updated = await db.collection("lessons").findOne({ _id: id });
        res.json({ message: "Lesson updated", lesson: updated });
    } catch (err) { next(err); }
});

// [Challenge] GET /teachers -> all teachers
app.get("/teachers", async function (req, res, next) {
    try {
        res.json(await db.collection("teachers").find({}).toArray());
    } catch (err) { next(err); }
});

// [Challenge] GET /teachers/:id/lessons -> every lesson taught by one teacher
app.get("/teachers/:id/lessons", async function (req, res, next) {
    try {
        const id = toObjectId(req.params.id);
        if (!id) return res.status(400).json({ error: "Invalid teacher id" });

        const teacher = await db.collection("teachers").findOne({ _id: id });
        if (!teacher) return res.status(404).json({ error: "Teacher not found" });

        // the teacher document stores the ids of the lessons they teach
        const lessons = await db.collection("lessons").find({ _id: { $in: teacher.lessonIDs } }).toArray();
        res.json(lessons);
    } catch (err) { next(err); }
});

// [Challenge] GET /enrolment/:lessonid -> how many spaces have been bought for a lesson (from all orders)
app.get("/enrolment/:lessonid", async function (req, res, next) {
    try {
        const id = toObjectId(req.params.lessonid);
        if (!id) return res.status(400).json({ error: "Invalid lesson id" });

        // Aggregation pipeline:
        //  $unwind   - one document per lesson inside each order
        //  $match    - keep only this lesson
        //  $group    - add up the quantities
        const result = await db.collection("orders").aggregate([
            { $unwind: "$lessons" },
            { $match: { "lessons.lessonId": id } },
            { $group: { _id: "$lessons.lessonId", enrolment: { $sum: "$lessons.quantity" } } }
        ]).toArray();

        res.json({ lessonId: id, enrolment: result.length ? result[0].enrolment : 0 });
    } catch (err) { next(err); }
});

// ---------------------------------------------------------------------------
// ERROR HANDLING
// ---------------------------------------------------------------------------

// Any route not matched above
app.use(function (req, res) {
    res.status(404).json({ error: "Route not found: " + req.method + " " + req.originalUrl });
});

// Any error passed to next(err)
app.use(function (err, req, res, next) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
});

// ---------------------------------------------------------------------------
// START: connect to MongoDB first, then start listening
// ---------------------------------------------------------------------------
MongoClient.connect(MONGODB_URI)
    .then(function (client) {
        db = client.db(DB_NAME);
        console.log("Connected to MongoDB database: " + DB_NAME);
        app.listen(PORT, function () {
            console.log("Server running on port " + PORT);
        });
    })
    .catch(function (err) {
        console.error("Could not connect to MongoDB:", err.message);
        process.exit(1);
    });
