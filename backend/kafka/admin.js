const kafka = require("./kafkaClient");

const TOPICS = [
  {
    topic: "orders",
    numPartitions: 3,       // 3 partitions = 3 consumers can run in parallel
    replicationFactor: 1,   // 1 because we only have 1 broker in dev
  },
  {
    topic: "order-status-updates",
    numPartitions: 3,
    replicationFactor: 1,
  },
];

async function createTopics() {
  const admin = kafka.admin();

  try {
    await admin.connect();
    console.log("✅ Kafka Admin connected");

    // Check existing topics
    const existingTopics = await admin.listTopics();
    const topicsToCreate = TOPICS.filter(
      (t) => !existingTopics.includes(t.topic)
    );

    if (topicsToCreate.length === 0) {
      console.log("✅ All Kafka topics already exist");
    } else {
      await admin.createTopics({ topics: topicsToCreate });
      console.log(
        `✅ Created Kafka topics: ${topicsToCreate.map((t) => t.topic).join(", ")}`
      );
    }
  } catch (error) {
    console.error("❌ Failed to create Kafka topics:", error.message);
    throw error;
  } finally {
    await admin.disconnect();
  }
}

module.exports = { createTopics };
