export default function KafkaInfo() {
  const concepts = [
    {
      icon: "📤",
      title: "Producer",
      color: "#ff6b35",
      code: `await producer.send({
  topic: "orders",
  messages: [{
    key: orderId,     // Routes to same partition
    value: JSON.stringify(orderEvent)
  }]
});`,
      explain: "When you place an order, Express acts as the Kafka Producer. It sends the order data as a JSON message to the 'orders' topic. The key (orderId) ensures all messages for the same order go to the same partition — guaranteeing order of processing.",
    },
    {
      icon: "📥",
      title: "Consumer Groups",
      color: "#3b82f6",
      code: `// Consumer Group A
const consumer = kafka.consumer({
  groupId: "order-service"
});

// Consumer Group B — independent!
const consumer2 = kafka.consumer({
  groupId: "notification-service"
});`,
      explain: "Two separate consumer groups both receive every message independently. 'order-service' saves to MongoDB. 'notification-service' sends emails. If you add a third service (analytics), it gets all messages too — zero changes to existing code.",
    },
    {
      icon: "🗂️",
      title: "Topics & Partitions",
      color: "#22c55e",
      code: `await admin.createTopics({
  topics: [{
    topic: "orders",
    numPartitions: 3,     // Parallel processing
    replicationFactor: 1  // Fault tolerance
  }]
});`,
      explain: "Topics are like categories. 'orders' topic has 3 partitions — meaning 3 consumers can process orders simultaneously (horizontal scaling). In production, replicationFactor > 1 means data is copied across multiple brokers for fault tolerance.",
    },
    {
      icon: "🔁",
      title: "Offset & Replay",
      color: "#a855f7",
      code: `// fromBeginning: true means
// consume all messages ever sent,
// even if consumer was offline

await consumer.subscribe({
  topic: "orders",
  fromBeginning: true
});`,
      explain: "Unlike Redis pub/sub, Kafka STORES messages (default: 7 days). Each consumer tracks its 'offset' — where it last read up to. If a consumer goes down and comes back up, it resumes from exactly where it stopped. No messages are lost.",
    },
    {
      icon: "⚡",
      title: "Real-time with Socket.io",
      color: "#0891b2",
      code: `// In orderConsumer.js, after MongoDB save:
io.emit("order:new", order);
io.emit("order:updated", { orderId, status });

// In React frontend:
socket.on("order:updated", ({ orderId, status }) => {
  setOrders(prev => prev.map(o =>
    o.orderId === orderId ? {...o, status} : o
  ));
});`,
      explain: "The Order Consumer, after processing each Kafka message and saving to MongoDB, broadcasts via Socket.io to all connected React clients. This is what makes the order status update on screen instantly without polling.",
    },
  ];

  const whyKafka = [
    { vs: "Direct API calls", kafka: "Decoupled — services don't know about each other" },
    { vs: "Redis Pub/Sub", kafka: "Persistent — messages survive restarts" },
    { vs: "RabbitMQ", kafka: "Ordered, replay-able, higher throughput" },
    { vs: "Database polling", kafka: "Push-based, real-time, no DB overhead" },
  ];

  return (
    <div>
      <div style={styles.pageHeader}>
        <h1 style={styles.pageTitle}>How It Works</h1>
        <p style={styles.pageSubtitle}>
          A deep-dive into every Kafka concept used in this project
        </p>
      </div>

      {/* Concepts */}
      <div style={styles.conceptsGrid}>
        {concepts.map((c) => (
          <div key={c.title} style={styles.conceptCard}>
            <div style={styles.conceptHeader}>
              <span style={{ ...styles.conceptIcon, background: c.color + "20", color: c.color }}>
                {c.icon}
              </span>
              <h3 style={{ ...styles.conceptTitle, color: c.color }}>{c.title}</h3>
            </div>
            <p style={styles.conceptExplain}>{c.explain}</p>
            <pre style={styles.codeBlock}><code>{c.code}</code></pre>
          </div>
        ))}
      </div>

      {/* Why Kafka */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>Why Kafka over alternatives?</h2>
        <div style={styles.compareGrid}>
          {whyKafka.map((row) => (
            <div key={row.vs} style={styles.compareCard}>
              <div style={styles.compareVs}>
                <span style={styles.vsLabel}>vs</span>
                <span style={styles.vsName}>{row.vs}</span>
              </div>
              <div style={styles.compareKafka}>✅ {row.kafka}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Architecture Diagram */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>System Architecture</h2>
        <div style={styles.archDiagram}>
          <div style={styles.archRow}>
            <div style={styles.archBox1}>
              <div style={styles.boxIcon}>⚛️</div>
              <div style={styles.boxTitle}>React + Vite</div>
              <div style={styles.boxSub}>Frontend UI</div>
              <div style={styles.boxDetail}>Port 5173</div>
            </div>
            <div style={styles.arrow}>→ HTTP POST /api/orders →</div>
            <div style={styles.archBox1}>
              <div style={styles.boxIcon}>🚂</div>
              <div style={styles.boxTitle}>Express.js</div>
              <div style={styles.boxSub}>REST API + Producer</div>
              <div style={styles.boxDetail}>Port 5000</div>
            </div>
            <div style={styles.arrow}>→ produce() →</div>
            <div style={{ ...styles.archBox1, ...styles.kafkaBox }}>
              <div style={styles.boxIcon}>⚡</div>
              <div style={styles.boxTitle}>Apache Kafka</div>
              <div style={styles.boxSub}>Topic: orders (3 partitions)</div>
              <div style={styles.boxDetail}>Port 9092 · Docker</div>
            </div>
          </div>

          <div style={styles.kafkaToConsumers}>↓ consumed by 2 independent consumer groups ↓</div>

          <div style={styles.consumersRow}>
            <div style={styles.consumerBox}>
              <div style={styles.boxIcon}>🗄️</div>
              <div style={styles.boxTitle}>Order Service</div>
              <div style={styles.boxSub}>groupId: order-service</div>
              <div style={styles.boxDetail}>Saves to MongoDB · Emits Socket.io</div>
            </div>
            <div style={styles.consumerBox}>
              <div style={styles.boxIcon}>📧</div>
              <div style={styles.boxTitle}>Notification Service</div>
              <div style={styles.boxSub}>groupId: notification-service</div>
              <div style={styles.boxDetail}>Logs simulated emails/SMS</div>
            </div>
          </div>

          <div style={styles.socketArrow}>↑ Socket.io real-time events ↑ (Order Service → React UI on port 5001)</div>

          <div style={styles.mongoBox}>
            <div style={styles.boxIcon}>🍃</div>
            <div style={styles.boxTitle}>MongoDB</div>
            <div style={styles.boxSub}>Persistent order storage with status history</div>
          </div>
        </div>
      </div>
    </div>
  );
}

const styles = {
  pageHeader: { marginBottom: 32 },
  pageTitle: {
    fontFamily: "var(--font-display)",
    fontSize: 32,
    fontWeight: 800,
    letterSpacing: "-1px",
    marginBottom: 8,
  },
  pageSubtitle: { color: "var(--text-muted)", fontSize: 15 },
  conceptsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(460px, 1fr))",
    gap: 16,
    marginBottom: 32,
  },
  conceptCard: {
    background: "var(--bg-card)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius-lg)",
    padding: 24,
  },
  conceptHeader: { display: "flex", alignItems: "center", gap: 12, marginBottom: 12 },
  conceptIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 18,
    flexShrink: 0,
  },
  conceptTitle: {
    fontFamily: "var(--font-display)",
    fontSize: 17,
    fontWeight: 700,
  },
  conceptExplain: {
    fontSize: 13,
    color: "var(--text-muted)",
    lineHeight: 1.7,
    marginBottom: 16,
  },
  codeBlock: {
    background: "#0d0d14",
    border: "1px solid var(--border)",
    borderRadius: 8,
    padding: 14,
    fontSize: 11.5,
    color: "#a3e635",
    overflowX: "auto",
    lineHeight: 1.7,
    fontFamily: "'Courier New', monospace",
    margin: 0,
  },
  section: {
    background: "var(--bg-card)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius-lg)",
    padding: 24,
    marginBottom: 24,
  },
  sectionTitle: {
    fontFamily: "var(--font-display)",
    fontSize: 18,
    fontWeight: 700,
    marginBottom: 20,
  },
  compareGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
    gap: 12,
  },
  compareCard: {
    background: "var(--bg-elevated)",
    border: "1px solid var(--border)",
    borderRadius: 10,
    padding: 14,
  },
  compareVs: { display: "flex", alignItems: "center", gap: 6, marginBottom: 8 },
  vsLabel: {
    background: "var(--border)",
    borderRadius: 4,
    padding: "1px 6px",
    fontSize: 9,
    fontWeight: 700,
    color: "var(--text-muted)",
    textTransform: "uppercase",
    letterSpacing: "0.5px",
  },
  vsName: { fontSize: 13, fontWeight: 600, color: "var(--text)" },
  compareKafka: { fontSize: 12, color: "var(--green)", lineHeight: 1.5 },
  archDiagram: {
    background: "var(--bg-elevated)",
    border: "1px solid var(--border)",
    borderRadius: 12,
    padding: 24,
    textAlign: "center",
  },
  archRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    flexWrap: "wrap",
    marginBottom: 16,
  },
  archBox1: {
    background: "var(--bg-card)",
    border: "1px solid var(--border)",
    borderRadius: 10,
    padding: "14px 18px",
    minWidth: 140,
  },
  kafkaBox: {
    borderColor: "var(--accent)",
    boxShadow: "0 0 16px var(--accent-glow)",
  },
  boxIcon: { fontSize: 22, marginBottom: 4 },
  boxTitle: { fontFamily: "var(--font-display)", fontSize: 13, fontWeight: 700, marginBottom: 2 },
  boxSub: { fontSize: 10, color: "var(--text-muted)", marginBottom: 4 },
  boxDetail: {
    fontSize: 9,
    color: "var(--text-dim)",
    background: "var(--bg-elevated)",
    borderRadius: 4,
    padding: "1px 6px",
    display: "inline-block",
  },
  arrow: { fontSize: 11, color: "var(--text-dim)", whiteSpace: "nowrap" },
  kafkaToConsumers: { fontSize: 11, color: "var(--accent)", marginBottom: 16 },
  consumersRow: { display: "flex", gap: 16, justifyContent: "center", marginBottom: 16, flexWrap: "wrap" },
  consumerBox: {
    background: "var(--bg-card)",
    border: "1px solid var(--blue)",
    borderRadius: 10,
    padding: "14px 18px",
    minWidth: 200,
    boxShadow: "0 0 12px var(--blue-glow)",
  },
  socketArrow: { fontSize: 11, color: "var(--blue)", marginBottom: 16 },
  mongoBox: {
    background: "var(--bg-card)",
    border: "1px solid var(--green)",
    borderRadius: 10,
    padding: "12px 20px",
    display: "inline-block",
    boxShadow: "0 0 12px var(--green-glow)",
  },
};
