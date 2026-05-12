const { createRxDatabase } = require('rxdb');
const { getRxStorageMemory } = require('rxdb/plugins/storage-memory');
const { wrappedValidateAjvStorage } = require('rxdb/plugins/validate-ajv');

let dbInstance = null;

const deliverySchema = {
  title: 'delivery schema',
  version: 0,
  type: 'object',
  primaryKey: 'order_id',
  properties: {
    order_id: {
      type: 'string',
      maxLength: 100
    },
    customer_id: {
      type: 'string'
    },
    address: {
      type: 'string'
    },
    status: {
      type: 'string'
    },
    assigned_delivery_person_id: {
      type: 'string'
    },
    updated_at: {
      type: 'string'
    }
  },
  required: ['order_id', 'customer_id', 'status']
};

async function initDatabase() {
  if (dbInstance) return dbInstance;
  
  const storage = wrappedValidateAjvStorage({ storage: getRxStorageMemory() });
  const db = await createRxDatabase({
    name: 'deliverydb',
    storage,
    multiInstance: false
  });
  
  await db.addCollections({
    deliveries: {
      schema: deliverySchema
    }
  });
  
  dbInstance = db;
  return dbInstance;
}

module.exports = { initDatabase };