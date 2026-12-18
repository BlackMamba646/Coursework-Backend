# After School Lessons – Back-End (CST3144)

Express.js REST API running on Node.js. Data is stored in MongoDB Atlas and accessed with the native `mongodb` driver (no Mongoose).

## Routes

| Method | Route | What it does |
|---|---|---|
| GET | `/lessons` | All lessons as JSON |
| POST | `/orders` | Saves a new order (`name`, `phone`, `lessonIDs`, `spaces`, `lessons[{lessonId, quantity}]`) |
| PUT | `/lessons/:id` | Sets any attribute(s) of a lesson, e.g. `{ "space": 3 }` |
| GET | `/search?q=text` | *(Challenge)* Server-side search in topic, location, price and space |
| GET | `/teachers` | *(Challenge)* All teachers |
| GET | `/teachers/:id/lessons` | *(Challenge)* Lessons taught by one teacher |
| GET | `/enrolment/:lessonid` | *(Challenge)* Spaces bought for a lesson across all orders |
| GET | `/images/:file` | Static lesson image, or a 404 JSON error if it does not exist |

## Middleware

1. `express.json()` – reads JSON request bodies.
2. CORS headers, so the GitHub Pages front-end can call the API.
3. **Logger** – prints `[time] METHOD url -> status (ms) body` for every request (visible in the render.com logs).
4. **Static images** – `fs.stat` checks the file in `static/images`; it sends the file or a 404 error message.

## Collections (database `afterschool`)

- `lessons`: `topic`, `location`, `price`, `space`, `icon`, `image`
- `orders`: `name`, `phone`, `lessonIDs`, `spaces`, `lessons[{lessonId, quantity}]`, `createdAt`
- `teachers`: `firstName`, `lastName`, `lessonIDs`

## Running

```bash
npm install
# put the MongoDB Atlas connection string in a .env file (git-ignored, never committed):
#   MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/
npm run seed     # loads 10 lessons and 5 teachers (wipes existing data)
npm run dev      # http://localhost:3000/lessons (npm start on render.com)
npm run export   # writes every collection to ./exports/*.json
```

### Deploying on render.com

New → Web Service → this repository. Build command `npm install`, start command `npm start`.
Add the environment variable `MONGODB_URI`. Name the service `M01033229-after-school` (your student number).
In MongoDB Atlas → Network Access, allow `0.0.0.0/0` so render.com can connect.

`postman_collection.json` contains Postman requests for every route.
