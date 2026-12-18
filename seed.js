// Fills MongoDB with the starting data: 10 lessons (5 spaces each), 5 teachers, and an empty orders collection.
// Run with:  MONGODB_URI="mongodb+srv://..." npm run seed
// WARNING: this deletes the existing lessons, teachers and orders first.

const { MongoClient } = require("mongodb");

const MONGODB_URI = process.env.MONGODB_URI;
const DB_NAME = process.env.DB_NAME || "afterschool";

const lessons = [
    { topic: "Maths",    location: "Hendon",        price: 100, space: 5, icon: "fa-calculator",      image: "maths.svg" },
    { topic: "English",  location: "Colindale",     price: 80,  space: 5, icon: "fa-book",            image: "english.svg" },
    { topic: "Science",  location: "Brent Cross",   price: 90,  space: 5, icon: "fa-flask",           image: "science.svg" },
    { topic: "Music",    location: "Golders Green", price: 95,  space: 5, icon: "fa-music",           image: "music.svg" },
    { topic: "Art",      location: "Hendon",        price: 70,  space: 5, icon: "fa-palette",         image: "art.svg" },
    { topic: "Football", location: "Mill Hill",     price: 60,  space: 5, icon: "fa-futbol",          image: "football.svg" },
    { topic: "Coding",   location: "Colindale",     price: 120, space: 5, icon: "fa-laptop-code",     image: "coding.svg" },
    { topic: "Chess",    location: "Finchley",      price: 50,  space: 5, icon: "fa-chess",           image: "chess.svg" },
    { topic: "Swimming", location: "Barnet",        price: 110, space: 5, icon: "fa-person-swimming", image: "swimming.svg" },
    { topic: "French",   location: "Edgware",       price: 85,  space: 5, icon: "fa-language",        image: "french.svg" }
];

// Each teacher teaches one or more lessons (listed by topic here, turned into ids below)
const teachers = [
    { firstName: "Sarah",  lastName: "Ahmed",    teaches: ["Maths", "Coding"] },
    { firstName: "James",  lastName: "Wilson",   teaches: ["English", "French"] },
    { firstName: "Priya",  lastName: "Patel",    teaches: ["Science", "Chess"] },
    { firstName: "Daniel", lastName: "Okafor",   teaches: ["Music", "Art"] },
    { firstName: "Emma",   lastName: "Thompson", teaches: ["Football", "Swimming", "Maths"] }
];

async function seed() {
    if (!MONGODB_URI) throw new Error("MONGODB_URI environment variable is not set");
    const client = await MongoClient.connect(MONGODB_URI);
    const db = client.db(DB_NAME);

    await db.collection("lessons").deleteMany({});
    await db.collection("teachers").deleteMany({});
    await db.collection("orders").deleteMany({});

    const inserted = await db.collection("lessons").insertMany(lessons);
    // map topic -> new _id
    const idByTopic = {};
    lessons.forEach(function (lesson, i) { idByTopic[lesson.topic] = inserted.insertedIds[i]; });

    await db.collection("teachers").insertMany(teachers.map(function (t) {
        return { firstName: t.firstName, lastName: t.lastName, lessonIDs: t.teaches.map(function (topic) { return idByTopic[topic]; }) };
    }));

    console.log("Inserted " + lessons.length + " lessons and " + teachers.length + " teachers into '" + DB_NAME + "'");
    await client.close();
}

seed().catch(function (err) { console.error(err.message); process.exit(1); });
