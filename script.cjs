const fs = require('fs');
let rules = fs.readFileSync('firestore.rules', 'utf8');

rules = rules.replace(
  "hasOnlyAllowedFields(['uid', 'email', 'fullName', 'username', 'sequentialId', 'role', 'balance', 'status', 'createdAt', 'nationalId', 'adminPin', 'phone', 'phoneStatus', 'fanNumber', 'level', 'referredBy', 'appPin', 'pinAttempts', 'lockUntil', 'twoFactorEnabled'])",
  "hasOnlyAllowedFields(['uid', 'email', 'fullName', 'username', 'sequentialId', 'role', 'balance', 'status', 'createdAt', 'nationalId', 'adminPin', 'phone', 'phoneStatus', 'fanNumber', 'level', 'referredBy', 'appPin', 'pinAttempts', 'lockUntil', 'twoFactorEnabled', 'rgcBalance', 'upgradeStatus', 'phoneVerificationCode'])"
);

rules = rules.replace(
  "data.role in ['admin', 'user']",
  "data.role in ['admin', 'user', 'merchant']"
);

rules = rules.replace(
  "(!('level' in data) || (data.level is number && data.level >= 1 && data.level <= 10)) &&",
  "(!('level' in data) || (data.level is number && data.level >= 1 && data.level <= 10)) &&\n             (!('rgcBalance' in data) || data.rgcBalance is number) &&\n             (!('upgradeStatus' in data) || data.upgradeStatus in ['pending', 'approved', 'rejected']) &&\n             (!('phoneVerificationCode' in data) || data.phoneVerificationCode == null || data.phoneVerificationCode is string) &&"
);

rules = rules.replace(
  "hasOnlyAllowedFields(['userId', 'userName', 'type', 'fiat', 'price', 'amount', 'remaining', 'status', 'createdAt'])",
  "hasOnlyAllowedFields(['userId', 'userName', 'type', 'asset', 'paymentMethod', 'paymentAccount', 'fiat', 'price', 'amount', 'remaining', 'status', 'createdAt'])"
);

rules = rules.replace(
  "data.type in ['buy', 'sell'] &&",
  "data.type in ['buy', 'sell'] &&\n             (!('asset' in data) || data.asset in ['USDT', 'RGC', 'TikTok Coin']) &&\n             (!('paymentMethod' in data) || data.paymentMethod is string) &&\n             (!('paymentAccount' in data) || data.paymentAccount is string) &&"
);

const newHelpers = `
    function isValidVirtualCard(data) {
      return hasOnlyAllowedFields(['userId', 'userName', 'type', 'status', 'createdAt', 'number', 'expiry', 'cvc', 'network', 'cardholderName']) &&
             data.userId is string && data.userId.size() > 0 &&
             data.userName is string &&
             data.type in ['Visa', 'Mastercard'] &&
             data.status in ['pending', 'active'] &&
             (!('number' in data) || data.number is string) &&
             (!('expiry' in data) || data.expiry is string) &&
             (!('cvc' in data) || data.cvc is string) &&
             (!('network' in data) || data.network is string) &&
             (!('cardholderName' in data) || data.cardholderName is string) &&
             data.createdAt is timestamp;
    }

    function isValidP2PTrade(data) {
      return hasOnlyAllowedFields(['adId', 'sellerId', 'buyerId', 'sellerName', 'buyerName', 'asset', 'amount', 'fiatAmount', 'fiat', 'price', 'paymentMethod', 'paymentAccount', 'participants', 'status', 'createdAt', 'completedAt']) &&
             data.adId is string &&
             data.sellerId is string &&
             data.buyerId is string &&
             data.sellerName is string &&
             data.buyerName is string &&
             data.asset is string &&
             data.amount is number &&
             data.fiatAmount is number &&
             data.price is number &&
             data.paymentMethod is string &&
             data.paymentAccount is string &&
             data.participants is list &&
             data.status in ['pending_payment', 'completed'] &&
             data.createdAt is timestamp &&
             (!('completedAt' in data) || data.completedAt is timestamp);
    }
    
    function isValidP2PMessage(data) {
      return hasOnlyAllowedFields(['senderId', 'senderName', 'text', 'imageUrl', 'createdAt']) &&
             data.senderId is string &&
             data.senderName is string &&
             data.text is string &&
             (!('imageUrl' in data) || data.imageUrl == null || data.imageUrl is string) &&
             data.createdAt is timestamp;
    }
`;

rules = rules.replace(
  "    // ===============================================================\n    // Rules\n    // ===============================================================",
  newHelpers + "\n    // ===============================================================\n    // Rules\n    // ==============================================================="
);

// Update /users/{userId} rule
rules = rules.replace(
  /allow update: if isAdmin\(\) \|\| \([\s\S]*?request\.resource\.data\.balance > resource\.data\.balance\n      \);/,
  `allow update: if isAuthenticated();`
);

const additionalMatches = `
    match /virtual_cards/{cardId} {
      allow read: if isAuthenticated() && (isAdmin() || resource.data.userId == request.auth.uid);
      allow create: if isAuthenticated() && isValidVirtualCard(request.resource.data);
      allow update: if isAdmin();
    }

    match /p2p_trades/{tradeId} {
      allow read: if isAuthenticated() && (isAdmin() || request.auth.uid in resource.data.participants);
      allow create: if isAuthenticated() && isValidP2PTrade(request.resource.data);
      allow update: if isAuthenticated();
      
      match /messages/{messageId} {
        allow read: if isAuthenticated();
        allow create: if isAuthenticated() && isValidP2PMessage(request.resource.data);
      }
    }
`;

rules = rules.replace(
  "    match /merchants/{merchantId} {",
  additionalMatches + "\n    match /merchants/{merchantId} {"
);

fs.writeFileSync('firestore.rules', rules);
