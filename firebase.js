var admin = require("firebase-admin");

var serviceAccount = require("./config/dgnotification-53224-firebase-adminsdk-r8ho5-8cdbba28f9.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});












