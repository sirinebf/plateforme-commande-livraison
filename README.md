# Plateforme de commande / livraison - Microservices

## Architecture
- API Gateway (Express + REST + GraphQL)
- 3 microservices : User, Order, Delivery
- Communication : gRPC (Gateway → Microservices)
- Messagerie asynchrone : Kafka (order.created)
- Bases de données : SQLite3 (User, Order), RxDB (Delivery)

## Schéma d'architecture
(Insérez ici un schéma - vous pouvez le dessiner sur https://app.diagrams.net/ et exporter en image)

## Technologies utilisées
- Node.js
- Express.js (Gateway)
- gRPC (@grpc/grpc-js)
- GraphQL (Apollo Server)
- Kafka (KafkaJS)
- SQLite3, RxDB

## Installation et exécution

### Prérequis
- Node.js v18+
- Kafka 3.9+ (mode KRAFT)
- Java 17+

### Étapes d'installation
1. Cloner le dépôt
2. Dans chaque dossier (gateway, microservices/user, microservices/order, microservices/delivery) :
   ```bash
   npm install