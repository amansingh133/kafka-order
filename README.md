# ⚡ KafkaEats — Real-Time Order Tracking Demo

A full-stack demo project showcasing Apache Kafka for real-time event streaming,
built with Node.js, Express, MongoDB, React + Vite, and Socket.io.

---

## 🗂️ Project Structure

```
kafka-order-demo/
├── docker-compose.yml          ← Starts Kafka + Zookeeper + Kafka UI
├── backend/
│   ├── server.js               ← Express API (Kafka Producer) + Socket.io
│   ├── kafka/
│   │   ├── kafkaClient.js      ← Shared KafkaJS instance
│   │   └── admin.js            ← Creates Kafka topics on startup
│   ├── models/
│   │   └── Order.js            ← Mongoose schema
│   ├── consumers/
│   │   ├── orderConsumer.js    ← Consumer Group: order-service
│   │   └── notificationConsumer.js ← Consumer Group: notification-service
│   ├── .env
│   └── package.json
└── frontend/
    ├── src/
    │   ├── App.jsx             ← Root component + socket connection
    │   ├── components/
    │   │   ├── PlaceOrder.jsx  ← Menu + order form
    │   │   ├── OrderList.jsx   ← Live orders + event log
    │   │   └── KafkaInfo.jsx   ← Architecture explanation tab
    │   ├── main.jsx
    │   └── index.css
    ├── index.html
    ├── vite.config.js
    └── package.json
```

---

## ✅ Prerequisites

Make sure these are installed before starting:

| Tool        | Version  | Download                        |
|-------------|----------|---------------------------------|
| Node.js     | 18+      | https://nodejs.org              |
| Docker      | 20+      | https://www.docker.com/desktop  |
| Docker Compose | v2+   | Included with Docker Desktop    |
| MongoDB     | 6+       | https://www.mongodb.com/try/download/community |

Check versions:
```bash
node -v
docker -v
docker compose version
mongod --version
```

---

## 🐳 STEP 1 — Install & Run Kafka with Docker

### 1.1 Start Kafka

From the root of the project (where docker-compose.yml is):

```bash
docker compose up -d
```

This starts 3 containers:
- **zookeeper** — Manages Kafka cluster metadata (port 2181)
- **kafka** — The Kafka broker (port 9092)
- **kafka-ui** — Visual dashboard for Kafka (port 8080)

### 1.2 Verify Kafka is running

```bash
docker compose ps
```

Expected output — all 3 should show "Up" or "running":
```
NAME         STATUS
zookeeper    Up
kafka        Up
kafka-ui     Up
```

### 1.3 Check Kafka logs (optional)

```bash
docker logs kafka
```

Look for this line near the end — it means Kafka is ready:
```
[KafkaServer id=1] started
```

### 1.4 Open Kafka UI Dashboard

Open your browser: http://localhost:8080

You should see:
- A "local" cluster listed
- 0 topics initially (topics will be created when backend starts)
- Broker status = green/healthy

This dashboard is GREAT for demo — you can show messages arriving in Kafka in real-time!

### 1.5 Test Kafka manually (optional but good for demo)

Open a shell inside the Kafka container:
```bash
docker exec -it kafka bash
```

Create a test topic:
```bash
kafka-topics --create --topic test --bootstrap-server localhost:9092 --partitions 1 --replication-factor 1
```

List all topics:
```bash
kafka-topics --list --bootstrap-server localhost:9092
```

Produce a test message:
```bash
kafka-console-producer --topic test --bootstrap-server localhost:9092
# Type anything and press Enter — that's a Kafka message!
# Press Ctrl+C to exit
```

Consume test messages:
```bash
kafka-console-consumer --topic test --bootstrap-server localhost:9092 --from-beginning
# You'll see the messages you just produced
# Press Ctrl+C to exit
```

Exit the container:
```bash
exit
```

---

## ⚙️ STEP 2 — Set Up the Backend

### 2.1 Install dependencies

```bash
cd backend
npm install
```

### 2.2 Verify .env file

The `.env` file should already exist with these values:
```
PORT=5000
MONGODB_URI=mongodb://localhost:27017/kafka-orders
KAFKA_BROKER=localhost:9092
```

Make sure MongoDB is running locally. If using a different MongoDB URI, update it here.

### 2.3 Start MongoDB (if not already running)

```bash
# macOS (Homebrew)
brew services start mongodb-community

# Ubuntu/Debian
sudo systemctl start mongod

# Windows — start MongoDB service from Services panel or:
net start MongoDB
```

---

## 🚀 STEP 3 — Run Everything

You need **4 terminal windows** open simultaneously. This is intentional — it shows the distributed nature of Kafka during the demo!

### Terminal 1 — Express API Server (Producer)
```bash
cd backend
npm run dev
```

Expected output:
```
✅ MongoDB connected
✅ Kafka Admin connected
✅ Created Kafka topics: orders, order-status-updates
✅ Kafka Producer connected
🚀 Server running on http://localhost:5000
📡 Socket.io ready for real-time connections
```

### Terminal 2 — Order Consumer (Consumer Group: order-service)
```bash
cd backend
npm run consumer:order
```

Expected output:
```
✅ [OrderConsumer] MongoDB connected
✅ [OrderConsumer] Kafka Consumer connected
👂 [OrderConsumer] Listening on topics: orders, order-status-updates
🔌 [OrderConsumer] Socket.io running on port 5001
```

### Terminal 3 — Notification Consumer (Consumer Group: notification-service)
```bash
cd backend
npm run consumer:notification
```

Expected output:
```
✅ [NotificationConsumer] Kafka Consumer connected
👂 [NotificationConsumer] Listening on topics: orders, order-status-updates
🔔 Consumer Group: notification-service (INDEPENDENT from order-service)
```

### Terminal 4 — React Frontend
```bash
cd frontend
npm install
npm run dev
```

Expected output:
```
  VITE v5.x.x  ready in xxx ms
  ➜  Local:   http://localhost:5173/
```

---

## 🎮 STEP 4 — Test It Works

1. Open http://localhost:5173 in your browser
2. Check the top-right corner shows **"Live" (green dot)** — Socket.io connected
3. Go to "🛒 Place Order" tab
4. Add items to cart, fill in your details, click **"🚀 Place Order via Kafka"**

Watch all 4 terminals simultaneously:
- **Terminal 1** shows: `📤 Produced ORDER_PLACED event`
- **Terminal 2** shows: `📨 Received from topic="orders"` → saves to MongoDB
- **Terminal 3** shows: `📧 NOTIFICATION SERVICE — ORDER_PLACED` (simulated email)
- **Browser** auto-switches to "📦 Live Orders" showing your order in real-time

5. Click on the order → Expand it → Click **"Advance to ✅ Confirmed"**
6. Watch all terminals update again + status changes live in the UI

---

## 🔍 STEP 5 — Verify Everything is Working

### Check Kafka Topics
Open http://localhost:8080 → Topics → You should see:
- `orders` (3 partitions)
- `order-status-updates` (3 partitions)

Click on "orders" → Messages tab → You can see your actual Kafka messages!

### Check MongoDB
```bash
mongosh
use kafka-orders
db.orders.find().pretty()
```

You should see your orders stored with full status history.

### Check REST API directly
```bash
# Get all orders
curl http://localhost:5000/api/orders

# Health check
curl http://localhost:5000/health
```

---

## 🛑 Stopping Everything

```bash
# Stop Docker containers
docker compose down

# To also delete all Kafka data (topics, messages):
docker compose down -v
```

---

## 🎯 Demo Script (What to Show)

1. **Show the architecture diagram** — "How It Works" tab in the UI
2. **Show 4 terminals** side by side + browser
3. **Place an order** — show all terminals reacting simultaneously
4. **Open Kafka UI** (localhost:8080) — show the message in the topic
5. **Advance the order status** through all stages
6. **Kill Terminal 3 (Notification Consumer)** — show orders still work
7. **Restart Terminal 3** — it replays all missed messages from its offset
8. **Open MongoDB** — show the full status history stored

Step 7 is the most impressive — it proves Kafka's durability advantage over Redis pub/sub.

---

## 🔧 Troubleshooting

| Problem | Solution |
|---------|----------|
| `Connection refused :9092` | Kafka not ready yet — wait 30s after `docker compose up` |
| `MongoServerError` | MongoDB not running — start it first |
| Frontend shows "Offline" | Consumer not running on port 5001 |
| Topics not created | Restart backend — it auto-creates them |
| Port 8080 already in use | Change kafka-ui port in docker-compose.yml |
