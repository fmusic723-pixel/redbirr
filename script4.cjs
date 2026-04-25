const fs = require('fs');
let rules = fs.readFileSync('firestore.rules', 'utf8');

rules = rules.replace(
  "    match /products/{productId} {\n      allow read: if isAuthenticated();\n      allow create: if isAuthenticated() && isValidProduct(request.resource.data) &&\n                    request.resource.data.sellerId == request.auth.uid &&\n                    request.resource.data.status == 'pending';\n      allow update: if isAuthenticated() && (isAdmin() || (resource.data.userId == request.auth.uid && request.resource.data.userId == resource.data.userId));\n    }",
  "    match /products/{productId} {\n      allow read: if isAuthenticated();\n      allow create: if isAuthenticated() && isValidProduct(request.resource.data) &&\n                    request.resource.data.sellerId == request.auth.uid &&\n                    request.resource.data.status == 'pending';\n      allow update: if isAdmin();\n    }"
);

rules = rules.replace(
  "    match /p2p_ads/{adId} {\n      allow read: if isAuthenticated();\n      allow create: if isAuthenticated() && isValidP2PAd(request.resource.data);\n      allow update: if isAdmin();\n    }",
  "    match /p2p_ads/{adId} {\n      allow read: if isAuthenticated();\n      allow create: if isAuthenticated() && isValidP2PAd(request.resource.data);\n      allow update: if isAuthenticated() && (isAdmin() || (resource.data.userId == request.auth.uid && request.resource.data.userId == resource.data.userId));\n    }"
);

fs.writeFileSync('firestore.rules', rules);
