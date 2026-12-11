// const request = require('request');
// const express = require('express');
// const mysql = require('mysql');
// const app = express();
// const connection = require('../config/connection');
// const bodyParser = require('body-parser');
// app.use(bodyParser.json());

// // const port = process.env.PORT || 4000;


// app.use(express.json());


// // const allbookings = (req, res, next) => {
// //     connection.query('SELECT ownerinfo.name,doginfo.dogName,booking_details.serviceName,booking_master.bookingType,booking_details.bookingDate,walkerinfo.name,booking_master.bookingStartDate FROM `booking_details`INNER JOIN `booking_master` ON `booking_master`.`bookingId`= `booking_details`.`bookingId`INNER JOIN `owner_walker_mapping` ON `owner_walker_mapping`.`bookingId` = `booking_master`.`bookingId`INNER JOIN `users` as `ownerinfo` ON `owner_walker_mapping`.`ownerId` = `ownerinfo`.`id`INNER JOIN `users` as `walkerinfo` ON `owner_walker_mapping`.`walkerId` = `walkerinfo`.`id`INNER JOIN `dogs` as `doginfo`  ON `booking_details`.dogsid = `doginfo`.`id`LEFT JOIN (SELECT `id`, GROUP_CONCAT(`dogName`) as `dogsname`FROM `dogs`GROUP BY `id`) AS `subquery` ON `subquery`.`id`=`booking_details`.`dogsid`WHERE `booking_details`.`isDeleted` = "0" AND`booking_details`.`is_completed` = "0"', (error, results) => {
// //         if (error) {
// //           console.error(error);
// //           res.status(500).send('Error fetching users');
// //         } else {
// //           res.json(results);
// //         }
// //       });
// // }

// // module.exports = {
// //     allbookings
// // }
