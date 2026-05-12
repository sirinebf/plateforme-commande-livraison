const path = require('path');
const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const db = require('./database');
const { v4: uuidv4 } = require('uuid');

const PROTO_PATH = path.join(__dirname, 'user.proto');
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});
const userProto = grpc.loadPackageDefinition(packageDefinition).user;

const userService = {
  CreateUser: (call, callback) => {
    const { name, email, role } = call.request;
    const id = uuidv4();
    db.run('INSERT INTO users (id, name, email, role) VALUES (?,?,?,?)',
      [id, name, email, role], (err) => {
        if (err) return callback({ code: grpc.status.ALREADY_EXISTS, message: err.message });
        callback(null, { id, name, email, role });
      });
  },
  GetUser: (call, callback) => {
    db.get('SELECT * FROM users WHERE id = ?', [call.request.id], (err, row) => {
      if (err) return callback(err);
      if (!row) return callback({ code: grpc.status.NOT_FOUND, message: 'User not found' });
      callback(null, row);
    });
  },
  UpdateUser: (call, callback) => {
    const { id, name, email } = call.request;
    db.run('UPDATE users SET name = ?, email = ? WHERE id = ?', [name, email, id], function(err) {
      if (err) return callback(err);
      if (this.changes === 0) return callback({ code: grpc.status.NOT_FOUND, message: 'User not found' });
      db.get('SELECT * FROM users WHERE id = ?', [id], (err, row) => callback(err, row));
    });
  },
  DeleteUser: (call, callback) => {
    db.run('DELETE FROM users WHERE id = ?', [call.request.id], function(err) {
      if (err) return callback(err);
      callback(null, {});
    });
  },
  ListUsers: (call, callback) => {
    db.all('SELECT * FROM users', (err, rows) => {
      if (err) return callback(err);
      callback(null, { users: rows });
    });
  }
};

function main() {
  const server = new grpc.Server();
  server.addService(userProto.UserService.service, userService);
  server.bindAsync('0.0.0.0:50051', grpc.ServerCredentials.createInsecure(), (err, port) => {
    if (err) {
      console.error('Failed to bind user service:', err);
      return;
    }
    console.log(`User microservice running on port ${port}`);
  });
}
main();