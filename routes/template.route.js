const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth.middleware');
const templateController = require('../controllers/template.controller');

router.post('/create', templateController.createtemplate);
router.get('/getAllTemplate', templateController.getAllTemplate);
router.get('/getPageTemplate', templateController.getPageTemplate);
router.post('/addPage', templateController.createPage);
router.post('/updatePage', templateController.updatePage);
router.get('/removePage/:id', templateController.deletePage);
router.post('/update', templateController.updatetemplate);
router.get('/remove/:id', templateController.deleteTemplate);

module.exports = router