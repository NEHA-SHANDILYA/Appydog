const templateModel = require('../models/template.model');
const createtemplate = async (req, res, next) => {
    const result = await templateModel.createTemplate(req.body);
    if (result) {
        const template = await templateModel.getTemplateById(result.insertId);
        const response = {
            IsSuccess: true,
            ReturnMesssage: "Template created successfully"
        }
        res.send(response)
    } else {
        throw 'Sql Error'
    }

}

const updatetemplate = async (req, res, next) => {
    const result = await templateModel.updateTemplates(req.body);
    if (result) {
        const response = {
            IsSuccess: true,
            ReturnMesssage: "Template updated successfully"
        }
        res.send(response)
    } else {
        const response = {
            IsSuccess: false,
            ReturnMesssage: "Unable To Update"
        }
    
        res.send(response)
    }

}

const getAllTemplate = async (req, res, next) => {
    const result = await templateModel.getAllTemplates();
    if (result) {
        const template = await templateModel.getAllTemplates(result);
        const response = {
            IsSuccess: true,
            ReturnMesssage: "Template Fetched",
            data: template
        }
    
        res.send(response)
    } else {
        // throw 'Sql Error'
        const response = {
            IsSuccess: false,
            ReturnMesssage: "Unable To Fetch"
        }
    
        res.send(response)
    }
}
const deleteTemplate = async (req, res) => {
    const id = req.params.id
    const dlt = await templateModel.deleteTemplates(id);
    if (dlt) {
        const response = {
            IsSuccess: true,
            ReturnMesssage: "Template removed",
        }
        res.send(response)
    } else {
        throw 'Sql Error'
    }
}

const getPageTemplate = async (req, res, next) => {
    const result = await templateModel.getPageTemplates();
    if (result) {
        const template = await templateModel.getPageTemplates(result);
        const response = {
            IsSuccess: true,
            ReturnMesssage: "Page Fetched",
            data: template
        }
    
        res.send(response)
    } else {
        // throw 'Sql Error'
        const response = {
            IsSuccess: false,
            ReturnMesssage: "Unable To Fetch Pages"
        }
    
        res.send(response)
    }
}

//create page
const createPage = async (req, res, next) => {
    const result = await templateModel.createTemplateCat(req.body);
    if (result) {
        const response = {
            IsSuccess: true,
            ReturnMesssage: "Template Category created successfully"
        }
        res.send(response)
    } else {
        throw 'Sql Error'
    }

}
//update page
const updatePage = async (req, res, next) => {
    const result = await templateModel.updatePages(req.body);
    if (result) {
        const response = {
            IsSuccess: true,
            ReturnMesssage: "Page updated successfully"
        }
        res.send(response)
    } else {
        const response = {
            IsSuccess: false,
            ReturnMesssage: "Unable To Update"
        }
    
        res.send(response)
    }

}
//delete page
const deletePage = async (req, res) => {
    const id = req.params.id
    const dlt = await templateModel.deletePages(id);
    if (dlt) {
        const response = {
            IsSuccess: true,
            ReturnMesssage: "Page removed",
        }
        res.send(response)
    } else {
        throw 'Sql Error'
    }
}




module.exports = {
    createtemplate,
    getAllTemplate,
    updatetemplate,
    deleteTemplate,
    getPageTemplate,
    createPage,
    updatePage,
    deletePage
}