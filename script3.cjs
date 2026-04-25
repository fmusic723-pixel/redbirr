const fs = require('fs');
let rules = fs.readFileSync('firestore.rules', 'utf8');

rules = rules.replace(
  "      allow update: if isAdmin();",
  "      allow update: if isAuthenticated() && (isAdmin() || (resource.data.userId == request.auth.uid && request.resource.data.userId == resource.data.userId));"
);

fs.writeFileSync('firestore.rules', rules);
