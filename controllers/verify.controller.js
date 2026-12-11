const verifyModel = require('../models/verify.model');
const verifyEmail = async (req, res, next) => {
    const param = {
        email:req.query.Token
    };
    const result = await verifyModel.verifyEmails(param);
    if (result) {
        const response = {
            IsSuccess: true,
            ReturnMesssage: "Verified successfully"
        }
        res.redirect('http://portal.grandviewfinancialcorp.com/');
    } else {
        const response = {
            IsSuccess: false,
            ReturnMesssage: "Unable To Verify"
        }
    
        res.send(response)
    }

}


module.exports = {
    verifyEmail
}