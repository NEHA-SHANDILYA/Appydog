const winston = require('winston');
const assert = require('assert');
const expect = require('chai').expect;
const mysql = require('mysql2/promise');
const winstonMysql = require('winston-mysql/lib/mysql_transport');

const options_default = {
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_DATABASE,
    table: 'sys_logs_default'
};

//custom log table fields
const options_custom = {
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_DATABASE,
    table: 'sys_logs_custom',
  
    fields: {level: 'mylevel', meta: 'metadata', message: 'source', timestamp: 'addDate'}
};

//meta json log table fields
const options_json = {
    host: 'grandview.cstqyql88jq2.us-west-1.rds.amazonaws.com',
    user: 'grandviewuser1',
    password: 'grandviewuser1',
    database: 'grandview',
    table: 'sys_logs_custom',
    table: 'sys_logs_json'
};

const logger = winston.createLogger({
    level: 'debug',
    format: winston.format.json(),
    defaultMeta: { service: 'user-service' },
    
     transports: [
        new winston.transports.Console({
            format: winston.format.simple(),
        }),
        
        new winstonMysql(options_custom ),
    ],
});


module.exports =logger