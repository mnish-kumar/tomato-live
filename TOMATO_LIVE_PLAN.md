# Tomato Live: End to End Build Plan

Order dispatch and live tracking backend.
Deadline: **Sun 27 Dec 2026, 11:59 PM IST**

---

## 1. Stack

| Job | Tool |
|---|---|
| Runtime and API | Node.js, Express |
| Validation | express-validator |
| Database | MongoDB (replica set), Mongoose |
| Locations and pub/sub | Redis 7 |
| Queue and timers | BullMQ, ioredis |
| Live tracking | SSE |
| Auth | jsonwebtoken, bcryptjs |
| AI support | LLM API with tool calling |
| Tests | Jest, Supertest |
| Docs | swagger-ui-express (`/docs`) |
| Deploy | Docker Compose, EC2, Caddy |
| Frontend (optional) | React, Vite |

---

## 2. What to Install

### On your laptop and server

| Tool | Why |
|---|---|
| Node.js 24 LTS (comes with npm) | Run the app |
| Git | Repo |
| Docker and Docker Compose | Runs MongoDB and Redis, no separate install |
| Postman or curl | Test APIs |

### Project setup

```bash
mkdir tomato-live && cd tomato-live
git init
npm init -y

npm i express express-validator mongoose ioredis bullmq \
  jsonwebtoken bcryptjs dotenv helmet cors \
  express-rate-limit swagger-ui-express yaml pino pino-http openai

npm i -D nodemon jest supertest
```

| Package | Use |
|---|---|
| express | API server |
| express-validator | Input validation |
| mongoose | MongoDB models and transactions |
| ioredis | Redis GEO and pub/sub |
| bullmq | Queue, delayed jobs |
| jsonwebtoken, bcryptjs | Login tokens, password hash |
| dotenv | Load `.env` |
| helmet, cors | Basic security headers, browser access |
| express-rate-limit | Rate limiting (bonus) |
| swagger-ui-express, yaml | `/docs` page |
| pino, pino-http | Logs |
| openai | LLM calls with tools (works with OpenAI compatible providers) |
| nodemon, jest, supertest | Dev reload, tests |

`crypto`, used for webhook HMAC, is built into Node.

**package.json scripts**

```json
"scripts": {
  "dev": "nodemon src/server.js",
  "worker": "nodemon src/worker.js",
  "start": "node src/server.js",
  "start:worker": "node src/worker.js",
  "test": "jest --runInBand",
  "seed": "node scripts/seedAdmin.js",
  "simulate": "node scripts/simulate.js"
}
```

**React page (optional, last)**

```bash
npm create vite@latest client -- --template react
```

---

## 3. Architecture

```
Client ──> API (Express) ──> MongoDB
                │
                ├──> Redis GEO (rider locations)
                │
                └──> BullMQ queue ──> Worker (dispatch, expiry, sweeps)
                                          │
Customer <── SSE <── Redis pub/sub <──────┘
```

One codebase, two processes: `api` and `worker`.
Dispatch never runs inside an HTTP request.

---

## 4. Project Structure

```
tomato-live/
├── src/
│   ├── app.js
│   ├── server.js              # API entry
│   ├── worker.js              # worker entry
│   ├── config/env.js
│   ├── lib/
│   │   ├── mongo.js
│   │   ├── redis.js
│   │   ├── queue.js
│   │   ├── errors.js
│   │   └── geo.js             # distance and ETA
│   ├── middleware/
│   │   ├── auth.js
│   │   ├── validate.js
│   │   └── errorHandler.js
│   ├── models/
│   │   ├── User.js
│   │   ├── Rider.js
│   │   ├── Order.js
│   │   ├── Offer.js
│   │   └── PaymentEvent.js
│   ├── modules/
│   │   ├── auth/              # routes, service, validators
│   │   ├── orders/            # includes stateMachine.js
│   │   ├── riders/
│   │   ├── dispatch/
│   │   ├── payments/
│   │   ├── tracking/
│   │   ├── support/
│   │   └── eval/
│   └── workers/
│       ├── dispatch.worker.js
│       ├── expiry.worker.js
│       └── sweeper.js
├── scripts/
│   ├── seedAdmin.js
│   └── simulate.js
├── tests/
├── docs/openapi.yaml
├── docker-compose.yml
├── Dockerfile
├── Caddyfile
├── .env.example
└── README.md
```

---

### What goes in each file

| File | What you build |
|---|---|
| `src/app.js` | Express app, middleware, all routes, `/docs`, `/health` |
| `src/server.js` | Connect DB and Redis, start API |
| `src/worker.js` | Connect DB and Redis, start workers and sweeper |
| `config/env.js` | Read and check env variables |
| `lib/mongo.js` | Mongoose connection |
| `lib/redis.js` | Redis client and subscriber |
| `lib/queue.js` | BullMQ queues and add job helpers |
| `lib/errors.js` | `AppError(status, code, message)` |
| `lib/geo.js` | Distance and ETA |
| `middleware/auth.js` | Check JWT and role |
| `middleware/validate.js` | express-validator result check |
| `middleware/errorHandler.js` | One error format |
| `models/*.js` | One schema per file, with indexes |
| `modules/auth/` | `routes.js`, `service.js`, `validators.js`: register, login |
| `modules/orders/` | `routes.js`, `service.js`, `validators.js`, `stateMachine.js` |
| `modules/riders/` | `routes.js`, `service.js`, `validators.js`: location, offers, accept |
| `modules/dispatch/` | `service.js`: find rider, make offer, accept, expire |
| `modules/payments/` | `routes.js`, `service.js`, `signature.js` |
| `modules/tracking/` | `routes.js`, `sse.js`, `publisher.js` |
| `modules/support/` | `routes.js`, `validators.js`, `tools.js`, `delayRules.js`, `llm.js` |
| `modules/eval/` | `routes.js`, `validators.js`: create test actors |
| `workers/dispatch.worker.js` | Calls dispatch service for READY orders |
| `workers/expiry.worker.js` | Expires offers after 30 s |
| `workers/sweeper.js` | Every 10 s: recover jobs, mark riders offline |
| `scripts/seedAdmin.js` | Create the admin user |
| `scripts/simulate.js` | 100 riders, 300 orders load test |
| `tests/` | Race, state machine, webhook tests |
| `docs/openapi.yaml` | API docs |
| `Dockerfile`, `docker-compose.yml` | Containers |
| `Caddyfile` | HTTPS proxy |

---

## 5. Data Models

| Model | Main fields |
|---|---|
| User | name, email, passwordHash, role, location (restaurant) |
| Rider | userId, capacity, load |
| Order | customerId, restaurantId, riderId, items, total, dropLocation, status, paymentStatus, idempotencyKey, requestHash, statusHistory |
| Offer | orderId, riderId, status, expiresAt |
| PaymentEvent | eventId, orderId, amount |

**Indexes (do not skip)**

```js
orderSchema.index({ customerId: 1, idempotencyKey: 1 }, { unique: true });

offerSchema.index(
  { orderId: 1 },
  { unique: true, partialFilterExpression: { status: "PENDING" } }
);

paymentEventSchema.index({ eventId: 1 }, { unique: true });
```

Offer status: `PENDING`, `ACCEPTED`, `EXPIRED`, `CANCELLED`.

---

## 6. API

Auth header: `Authorization: Bearer <token>`.
JSON always returns `id`, not `_id`.

| # | Method and path | Who | Folder |
|---|---|---|---|
| 1 | POST `/api/auth/register` | Public | auth |
| 2 | POST `/api/auth/login` | Public | auth |
| 3 | POST `/api/orders` | Customer | orders |
| 4 | GET `/api/orders/:id` | Owner, restaurant, rider, admin | orders |
| 5 | POST `/api/orders/:id/status` | Restaurant, rider, customer, admin | orders |
| 6 | GET `/api/orders/:id/track` | Same as 4 | tracking |
| 7 | POST `/api/riders/:id/location` | That rider | riders |
| 8 | GET `/api/riders/:id/offers` | That rider | riders |
| 9 | POST `/api/riders/:id/offers/:offerId/accept` | That rider | riders, dispatch |
| 10 | POST `/api/payments/webhook` | Signature only | payments |
| 11 | POST `/api/support/ask` | Customer | support |
| 12 | GET `/api/admin/delays` | Admin | support |
| 13 | POST `/api/eval/actors` | Only if `EVAL_ENABLED=true` | eval |
| 14 | GET `/health`, GET `/docs` | Public | app.js |

### Details

**1. Register** (role: `customer`, `restaurant` or `rider`, never `admin`)

```json
// body
{ "name": "Asha", "email": "a@x.com", "password": "secret123", "role": "customer" }
// 201
{ "id": "...", "role": "customer", "token": "..." }
```

Restaurant also sends `location`. Errors: 400, 409 email taken.

**2. Login**

```json
// body
{ "email": "a@x.com", "password": "secret123" }
// 200
{ "id": "...", "role": "customer", "token": "..." }
```

Errors: 401.

**3. Create order** (header `Idempotency-Key`)

```json
// body
{ "restaurantId": "...", "items": [{ "name": "Pizza", "qty": 1, "price": 250 }],
  "dropLocation": { "lat": 23.25, "lng": 77.41 } }
// 201
{ "id": "...", "status": "PLACED", "total": 250, "paymentStatus": "PENDING" }
```

Same key again: 200 with the old order. Errors: 400, 404 restaurant, 409 same key with a different body.

**4. Get order**

```json
// 200
{ "id": "...", "status": "READY", "total": 250, "paymentStatus": "PAID",
  "riderId": null, "statusHistory": [{ "status": "PLACED", "at": "..." }] }
```

Errors: 403, 404.

**5. Change status**

```json
// body
{ "status": "READY" }
// 200: the updated order
```

Errors: 403 wrong role, 409 `ILLEGAL_TRANSITION` or `PAYMENT_REQUIRED`.

**6. Track (SSE)**

```
event: snapshot
data: {"status":"PICKED_UP","rider":{"lat":23.25,"lng":77.41},"etaSeconds":420}

event: location
data: {"rider":{"lat":23.251,"lng":77.411},"etaSeconds":400}

event: status
data: {"status":"DELIVERED"}
```

**7. Rider location** (every 5 s)

```json
// body
{ "lat": 23.25, "lng": 77.41 }
// 200
{ "ok": true }
```

**8. Rider offers** (only pending and not expired)

```json
// 200
{ "offers": [{ "offer_id": "...", "order_id": "..." }] }
```

**9. Accept offer** (no body)

```json
// 200
{ "offer_id": "...", "order_id": "...", "status": "ACCEPTED" }
```

Errors: 404, 409 `OFFER_EXPIRED` or `ORDER_TAKEN`.

**10. Payment webhook**

```
X-Signature: t=<unix seconds>,v1=<hex hmac>
```

```json
// body
{ "id": "evt_1", "type": "payment.succeeded",
  "data": { "order_id": "...", "amount": 250 } }
// 200
{ "received": true }
```

Errors: 401 bad signature or old timestamp, 400 amount mismatch, 404 order, 409 repeated event.

**11. Support**

```json
// body
{ "orderId": "...", "question": "why is it late?" }
// 200
{ "answer": "...", "status": "READY", "delayReason": "NO_RIDER_AVAILABLE" }
```

**12. Delay report**

```json
// 200
{ "delays": [{ "orderId": "...", "status": "READY", "reason": "NO_RIDER_AVAILABLE" }] }
```

**13. Test actors**

```json
// body
{ "riders": 100, "restaurants": 10, "customers": 50,
  "near": { "lat": 23.25, "lng": 77.41 }, "rider_capacity": 2 }
// 201
{ "riders": [{ "id": "...", "token": "...", "capacity": 2 }],
  "restaurants": [{ "id": "...", "token": "..." }],
  "customers": [{ "id": "...", "token": "..." }] }
```

The rider `id` here must work in `/api/riders/:id/...`.

**Validation (express-validator)**

```js
// middleware/validate.js
const { validationResult, matchedData } = require("express-validator");

module.exports = (req, res, next) => {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    return res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid input",
        details: result.array().map((e) => ({ field: e.path, message: e.msg })),
      },
    });
  }
  req.data = matchedData(req); // only validated fields
  next();
};
```

```js
// modules/riders/validators.js
const { param, body } = require("express-validator");

exports.location = [
  param("id").isMongoId(),
  body("lat").isFloat({ min: -85, max: 85 }).toFloat(),
  body("lng").isFloat({ min: -180, max: 180 }).toFloat(),
];
```

Route: `router.post("/:id/location", auth("rider"), rules.location, validate, handler);`

**Error format (same everywhere)**

```json
{ "error": { "code": "ILLEGAL_TRANSITION", "message": "...", "details": [] } }
```

---

## 7. Core Logic

### 7.1 State machine

| From | To | Who |
|---|---|---|
| PLACED | ACCEPTED | Restaurant, only if paid |
| ACCEPTED | READY | Restaurant |
| READY | PICKED_UP | Assigned rider |
| PICKED_UP | DELIVERED | Assigned rider |
| PLACED, ACCEPTED | CANCELLED | Customer |
| PLACED, ACCEPTED, READY | CANCELLED | Restaurant |
| Any before DELIVERED | CANCELLED | Admin |

Update with the old status in the filter:

```js
Order.findOneAndUpdate({ _id: id, status: from }, { status: to, ... })
```

No result means `409`.

On DELIVERED or CANCELLED: cancel any pending offer and free the rider's load, in the same transaction.

### 7.2 Idempotent order creation

1. Require the `Idempotency-Key` header.
2. Save the key and a hash of the body on the order.
3. On duplicate key error, fetch the old order.
4. Same hash: return the old order. Different hash: `409`.

### 7.3 Dispatch

1. Order becomes READY. API adds a job to the queue.
2. Worker runs `GEOSEARCH` (5 km, nearest first).
3. Skip riders who were offered this order in the last 2 minutes.
4. For each rider, try this transaction:

```js
await session.withTransaction(async () => {
  const order = await Order.findOne(
    { _id: orderId, status: "READY", riderId: null }
  ).session(session);
  if (!order) return;

  const r = await Rider.updateOne(
    { _id: riderId, $expr: { $lt: ["$load", "$capacity"] } },
    { $inc: { load: 1 } },
    { session }
  );
  if (r.modifiedCount === 0) throw new RiderFull();

  await Offer.create(
    [{ orderId, riderId, status: "PENDING",
       expiresAt: new Date(Date.now() + 30000) }],
    { session }
  );
});
```

5. Add an expiry job with 30 s delay.
6. No rider found: retry after 5 s.

The unique index blocks a second pending offer for the same order.
`load` counts both pending and accepted orders.

### 7.4 Accept

One transaction:

1. Offer: `{ _id, riderId, status: "PENDING", expiresAt: { $gt: now } }` to `ACCEPTED`.
2. Order: `{ _id, status: "READY", riderId: null }` set `riderId`.
3. If either matches nothing, abort and return `409`.

### 7.5 Expiry

1. Offer: `PENDING` to `EXPIRED`.
2. Only if that update matched: `load - 1` (same transaction).
3. Queue dispatch again.

Accept after timeout returns `409 OFFER_EXPIRED`.

### 7.6 Sweeper (every 10 s)

- Expire old `PENDING` offers.
- Re-queue READY orders with no rider and no pending offer.
- Remove riders silent for 60 s.

This recovers lost jobs.

**BullMQ notes:** set `maxRetriesPerRequest: null` on ioredis. Do not use `:` in custom job IDs. Set Redis to `noeviction`.

### 7.7 Locations

```js
await redis.geoadd("riders:geo", lng, lat, riderId);   // lng comes first
await redis.zadd("riders:seen", Date.now(), riderId);
```

- Offline: `ZRANGEBYSCORE riders:seen 0 (now - 60000)`, then `ZREM` from both keys.
- Keep `rider:{id}:orders` (a set) to know which channels to publish to.
- Do not write each ping to MongoDB.

### 7.8 Tracking and ETA

- On connect: send current status and location first.
- Then forward messages from Redis channel `order:{id}`.
- Use one shared Redis subscriber. Send a heartbeat every 15 s.
- ETA = distance / average speed (start with 20 km/h).
  - Before pickup: rider to restaurant to customer.
  - After pickup: rider to customer.
- Browser `EventSource` cannot send headers. In React, read the stream with `fetch`.

### 7.9 Payment webhook

1. Read the **raw body** (`express.raw`, mounted before `express.json`).
2. Check `HMAC-SHA256(secret, "<t>.<rawBody>")` with `timingSafeEqual`.
3. Reject if `t` is older than 5 minutes.
4. In one transaction: save `eventId`, check amount equals total, set `paymentStatus: PAID`.
5. Repeated `eventId`: no change, return `409`.
6. Payment for a cancelled order: record it and mark for refund.

### 7.10 AI support

- Tools: `get_order(orderId)`, `get_order_timeline(orderId)`.
- Server checks that the order belongs to the caller.
- Delay reason comes from code rules, not from the LLM:
  `PAYMENT_PENDING`, `RESTAURANT_SLOW`, `NO_RIDER_AVAILABLE`, `OFFERS_EXPIRED`, `RIDER_DELAY`, `ON_TIME`.
- Return the real `status` field with the answer.
- If the LLM fails, return a template answer from the same data.

---

## 8. Step by Step

### Day 1, 22 Dec: Base

- [ ] Public GitHub repo, `.gitignore`, `.env.example`
- [ ] Express app, env check, error handler
- [ ] Docker Compose: app, worker, mongo, redis
- [ ] User and Rider models, register, login, role middleware
- [ ] `POST /api/eval/actors`
- [ ] Deploy to EC2 with HTTPS

**Done when:** actors endpoint works on the live link.

### Day 2, 23 Dec: Orders

- [ ] Order model and create with idempotency
- [ ] State machine and status endpoint
- [ ] Payment webhook
- [ ] Location ping and offline sweep

**Done when:** a paid order reaches READY, and forged webhooks fail.

### Day 3, 24 Dec: Dispatch

- [ ] Queue and dispatch worker
- [ ] Offers list, accept, expiry, sweeper
- [ ] Race tests (below)

**Done when:** race tests pass many times in a row.

### Day 4, 25 Dec: Tracking and AI

- [ ] SSE endpoint and ETA
- [ ] Support endpoint and delay reasons

**Done when:** status and location show up live with `curl -N`.

### Day 5, 26 Dec: Prove it

- [ ] `simulate.js`: 100 riders, 300 orders in 2 minutes
- [ ] `/docs` and README
- [ ] Rate limit on login and support (bonus)
- [ ] React tracking page, only if time is left

**Done when:** simulator shows zero double assignment and zero over capacity.

### 27 Dec: Submit

- [ ] Test every endpoint on the live link
- [ ] Practice walkthrough answers
- [ ] Submit early, not at night

---

## 9. Tests

| Test | Expected |
|---|---|
| Same order dispatched 20 times in parallel | One pending offer |
| Rider with capacity 2 gets 10 parallel orders | Load stays 2 |
| Same offer accepted twice together | One success |
| Accept after 30 s | 409 |
| Same idempotency key sent 10 times | One order |
| DELIVERED from PLACED | 409 |
| Bad signature, old timestamp, repeated event | Rejected |

---

## 10. Deployment

Start MongoDB as a single node replica set:

```yaml
mongo:
  image: mongo:7
  command: ["mongod", "--replSet", "rs0", "--bind_ip_all"]
  healthcheck:
    test: >
      mongosh --quiet --eval "try { rs.status().ok } catch (e)
      { rs.initiate({_id:'rs0',members:[{_id:0,host:'mongo:27017'}]}).ok }"
    interval: 5s
    retries: 20
```

- Connection string: `mongodb://mongo:27017/tomato?replicaSet=rs0`
- Do not expose MongoDB or Redis ports to the internet.
- Caddy needs a domain or subdomain for HTTPS.

**Env variables**

```
PORT, MONGO_URL, REDIS_URL, JWT_SECRET,
PAYMENT_WEBHOOK_SECRET=whsec_aiopen_r2_test,
EVAL_ENABLED=true, LLM_API_KEY, LLM_BASE_URL, LLM_MODEL
```

---

## 11. Walkthrough Answers

**How do you prevent double assignment?**
Transaction with conditional updates, a unique index for one pending offer per order, and `riderId: null` in the accept filter.

**What if a rider accepts after the timeout?**
The accept filter needs `status: PENDING` and `expiresAt > now`. It matches nothing, so the rider gets 409.

**How do location writes scale?**
Pings go to Redis memory only. 5,000 riders at one ping per 5 s is about 1,000 pings per second. To grow further, split Redis keys by city or zone.

**Why MongoDB?**
Multi document transactions, conditional updates and unique indexes give the safety this project needs.
