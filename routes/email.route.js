const express = require ('express');
const router = express.Router();
const emailController = require('../controllers/email.controller');
const auth = require('../middleware/auth.middleware');
const Role = require('../utils/userRoles.utils');
const awaitHandlerFactory = require('../middleware/awaitHandlerFactory.middleware');
const fileOperation = require('../utils/helper/fileOperation')
router.post('/', auth(), awaitHandlerFactory(emailController.emailUser));// localhost:3000/api/v1/email



module.exports = router;