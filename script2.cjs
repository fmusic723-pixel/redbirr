const fs = require('fs');
let bp = JSON.parse(fs.readFileSync('firebase-blueprint.json', 'utf8'));

bp.entities.VirtualCard = {
  "title": "VirtualCard",
  "description": "Virtual card for users",
  "type": "object",
  "properties": {
    "userId": { "type": "string" },
    "userName": { "type": "string" },
    "type": { "type": "string" },
    "status": { "type": "string" },
    "createdAt": { "type": "string" }
  },
  "required": ["userId", "userName", "type", "status", "createdAt"]
};

bp.entities.P2PTrade = {
  "title": "P2PTrade",
  "description": "P2P trade records",
  "type": "object",
  "properties": {
    "adId": { "type": "string" },
    "sellerId": { "type": "string" },
    "buyerId": { "type": "string" },
    "status": { "type": "string" },
    "createdAt": { "type": "string" }
  },
  "required": ["adId", "sellerId", "buyerId", "status", "createdAt"]
};

bp.entities.P2PMessage = {
  "title": "P2PMessage",
  "description": "P2P trade chat message",
  "type": "object",
  "properties": {
    "senderId": { "type": "string" },
    "senderName": { "type": "string" },
    "text": { "type": "string" },
    "createdAt": { "type": "string" }
  },
  "required": ["senderId", "senderName", "text", "createdAt"]
};

bp.firestore["/virtual_cards/{cardId}"] = {
  "schema": { "$ref": "#/entities/VirtualCard" },
  "description": "Virtual cards."
};

bp.firestore["/p2p_trades/{tradeId}"] = {
  "schema": { "$ref": "#/entities/P2PTrade" },
  "description": "P2P trades."
};

bp.firestore["/p2p_trades/{tradeId}/messages/{messageId}"] = {
  "schema": { "$ref": "#/entities/P2PMessage" },
  "description": "P2P trade chat messages."
};

fs.writeFileSync('firebase-blueprint.json', JSON.stringify(bp, null, 2));
