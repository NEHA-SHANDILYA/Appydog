const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const auth = require('../middleware/auth.middleware');
const Role = require('../utils/userRoles.utils');
const awaitHandlerFactory = require('../middleware/awaitHandlerFactory.middleware');
const fileOperation = require('../utils/helper/fileOperation')

const { createUserSchema, updateUserSchema,updateUserSchema1, validateLogin } = require('../middleware/validators/userValidator.middleware');

router.get('/', auth(), awaitHandlerFactory(userController.getAllUsers)); // localhost:3000/api/v1/users
router.get('/id/:id', auth(), awaitHandlerFactory(userController.getUserById)); // localhost:3000/api/v1/users/id/1
router.get('/username/:username', auth(), awaitHandlerFactory(userController.getUserByuserName)); // localhost:3000/api/v1/users/usersname/julia
router.get('/whoami', auth(), awaitHandlerFactory(userController.getCurrentUser)); // localhost:3000/api/v1/users/whoami
router.post('/', createUserSchema, awaitHandlerFactory(userController.createUser)); // localhost:3000/api/v1/users
router.patch('/id/:id', auth(), updateUserSchema1, awaitHandlerFactory(userController.updateUser)); // localhost:3000/api/v1/users/id/1 , using patch for partial update
router.patch('/ids/:id', auth(Role.Admin), updateUserSchema1, awaitHandlerFactory(userController.updateUserbyadmin)); // localhost:3000/api/v1/users/id/1 , using patch for partial update

//router.delete('/id/:id', auth(Role.Admin), awaitHandlerFactory(userController.deleteUser)); // localhost:3000/api/v1/users/id/1
router.post('/resetpassword',  awaitHandlerFactory(userController.restPassword)); // localhost:3000/api/v1/users/login
router.post('/updatepassword',  awaitHandlerFactory(userController.updatePassword)); // localhost:3000/api/v1/users/login
router.post('/updateisactive', auth(Role.Admin), awaitHandlerFactory(userController.updateisactive)); // localhost:3000/api/v1/users/login
router.post('/updateisverified', auth(Role.Admin), awaitHandlerFactory(userController.updateisverified)); // localhost:3000/api/v1/users/login
router.get('/useraudittrail', auth(Role.Admin), awaitHandlerFactory(userController.useraudittrail)); // localhost:3000/api/v1/users/login
router.get('/getallaudittrail', auth(Role.Admin), awaitHandlerFactory(userController.getallaudittrail)); // localhost:3000/api/v1/users/login

router.post('/login', validateLogin, awaitHandlerFactory(userController.userLogin)); // localhost:3000/api/v1/users/login
router.get('/getUserTree/id/:id', auth(), awaitHandlerFactory(userController.userTree)); // localhost:3000/api/v1/users/whoami

module.exports = router;
