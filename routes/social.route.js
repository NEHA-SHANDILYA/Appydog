const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth.middleware');
const socialController = require('../controllers/social.controller');

router.post('/generate', socialController.socialgen);
router.get('/allBlog', socialController.allsocial);
router.post('/editBlog/:id', socialController.updatesocial);
router.get('/removeBlog/:id', socialController.removesocial);

module.exports = router