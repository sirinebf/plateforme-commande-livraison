const { Kafka } = require('kafkajs');
const { initDatabase } = require('./database');

let consumerStarted = false;

async function startConsumer() {
  if (consumerStarted) return;
  const db = await initDatabase();
  const deliveriesCollection = db.deliveries;

  const kafka = new Kafka({
    clientId: 'delivery-service',
    brokers: ['localhost:9092']
  });
  const consumer = kafka.consumer({ groupId: 'delivery-group' });
  await consumer.connect();
  await consumer.subscribe({ topic: 'order.created', fromBeginning: true });
  await consumer.run({
    eachMessage: async ({ message }) => {
      const order = JSON.parse(message.value.toString());
      console.log('Received order.created event:', order.id);
      // Vérifier si une livraison existe déjà
      const existing = await deliveriesCollection.findOne(order.id).exec();
      if (!existing) {
        const delivery = {
          order_id: order.id,
          customer_id: order.customer_id,
          address: "Address to be filled later", // En réalité serait demandé au service User
          status: "pending",
          assigned_delivery_person_id: "",
          updated_at: new Date().toISOString()
        };
        await deliveriesCollection.insert(delivery);
        console.log(`Delivery created for order ${order.id}`);
      } else {
        console.log(`Delivery already exists for order ${order.id}`);
      }
    }
  });
  consumerStarted = true;
  console.log('Kafka consumer started, listening on topic order.created');
}

module.exports = { startConsumer };