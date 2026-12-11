
const mysql =require('mysql');
var mysqlConnection = mysql.createConnection({
    host: 'oakter.cuzlniri5zxa.ap-south-1.rds.amazonaws.com',
    user: 'root',
    password: 'poiuytrewq',
    database: 'appydog_new_2024'
});
mysqlConnection.connect((err)=>{
    if(err){
        console.log('Error in connection');
    }else{
        console.log('Connected Successfully');
    }
});
module.exports = mysqlConnection;









// const mysql =require('mysql');
// var mysqlConnection = mysql.createConnection({
//     host: 'oakter.cuzlniri5zxa.ap-south-1.rds.amazonaws.com',
//     user: 'root',
//     password: 'poiuytrewq',
//     database: 'appydog_2024'
// });
// mysqlConnection.connect((err)=>{
//     if(err){
//         console.log('Error in connection');
//     }else{
//         console.log('Connected Successfully');
//     }
// });
// module.exports = mysqlConnection;