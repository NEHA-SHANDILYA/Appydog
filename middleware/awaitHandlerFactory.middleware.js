const logger = require('../logger');

const awaitHandlerFactory = (middleware) => {
    return async (req, res, next) => {
        try {
           var header=JSON.stringify(req.headers)
           var body=JSON.stringify(req.body)
           var query=JSON.stringify(req.query)
           var param=JSON.stringify(req.params)
           var route=JSON.stringify(req.route)
           
           logger.info(req.originalUrl, {header: header,body: body,query: query,param: param,route:route,type: 'req'});

      

            await middleware(req, res, next)
        } catch (err) {
            next(err)
        }
    }
}

module.exports = awaitHandlerFactory;
