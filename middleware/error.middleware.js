function errorMiddleware(error, req, res, next) {
    let { status = 500, message, data } = error;

    console.log(`[Error] ${error}`);

    // If status code is 500 - change the message to Intrnal server error
    message = status === 500 || !message ? 'Internal server error' : message;
console.log(data)

if(data !=undefined && (data['errors']!=undefined && data['errors'][0]['msg'] )){
    var result = {
        "IsSuccess": 0,
        "ReturnMesssage": data['errors'][0]['msg'] +" "+ data['errors'][0]['param']
    }
    res.status(status).send(result);
}else{
    error = {
        type: 'error',
        status,
        message,
        ...(data) && data
    }
   // console.log("in error"+JSON.stringify(data['errors'][0]));
    res.status(status).send(error);
}
   
    
}

module.exports = errorMiddleware;
/*
{
    type: 'error',
    status: 404,
    message: 'Not Found'
    data: {...} // optional
}
*/
