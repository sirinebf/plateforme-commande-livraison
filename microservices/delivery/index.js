const path = require('path');
const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const { initDatabase } = require('./database');
const { startConsumer } = require('./kafka-consumer');

const PROTO_PATH = path.join(__dirname, 'delivery.proto');
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});
const deliveryProto = grpc.loadPackageDefinition(packageDefinition).delivery;

let deliveriesCollection;

const deliveryService = {
  CreateDelivery: async (call, callback) => {
    const { order_id, customer_id, address } = call.request;
    const db = await initDatabase();
    const collection = db.deliveries;
    const existing = await collection.findOne(order_id).exec();
    if (existing) {
      return callback({ code: grpc.status.ALREADY_EXISTS, message: 'Delivery already exists' });
    }
    const delivery = {
      order_id,
      customer_id,
      address,
      status: 'pending',
      assigned_delivery_person_id: '',
      updated_at: new Date().toISOString()
    };
    await collection.insert(delivery);
    callback(null, delivery);
  },
  GetDelivery: async (call, callback) => {
    const { order_id } = call.request;
    const db = await initDatabase();
    const doc = await db.deliveries.findOne(order_id).exec();
    if (!doc) {
      return callback({ code: grpc.status.NOT_FOUND, message: 'Delivery not found' });
    }
    callback(null, doc.toJSON());
  },
  UpdateDeliveryStatus: async (call, callback) => {
    const { order_id, status } = call.request;
    const db = await initDatabase();
    const doc = await db.deliveries.findOne(order_id).exec();
    if (!doc) {
      return callback({ code: grpc.status.NOT_FOUND, message: 'Delivery not found' });
    }
    await doc.incrementalModify(d => {
      d.status = status;
      d.updated_at = new Date().toISOString();
    });
    callback(null, doc.toJSON());
  }
};

async function main() {
  await initDatabase();
  // Démarrer le consommateur Kafka
  await startConsumer();

  const server = new grpc.Server();
  server.addService(deliveryProto.DeliveryService.service, deliveryService);
  server.bindAsync('0.0.0.0:50053', grpc.ServerCredentials.createInsecure(), (err, port) => {
    if (err) {
      console.error('Failed to bind delivery service:', err);
      return;
    }
    console.log(`Delivery microservice running on port ${port}`);
  });
}
main();