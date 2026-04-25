const fs = require('fs');
let rules = fs.readFileSync('firestore.rules', 'utf8');

rules = rules.replace(
  "data.status in ['open', 'closed'] &&",
  "data.status in ['pending', 'open', 'closed', 'rejected'] &&"
);

// We should also let Admin update P2P Ads. 
// "allow update: if isAuthenticated() && (isAdmin() || (resource.data.userId == request.auth.uid && request.resource.data.userId == resource.data.userId));" 
// This is already present.

// Also VirtualCard: "data.status in ['pending', 'active']"
rules = rules.replace(
  "data.status in ['pending', 'active'] &&",
  "data.status in ['pending', 'active', 'rejected'] &&"
);

fs.writeFileSync('firestore.rules', rules);
