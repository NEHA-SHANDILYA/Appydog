const mysql = require('mysql');
const fastCsv = require('fast-csv');
const express = require('express');
const nodemailer = require('nodemailer');
const connection = require('../config/connection');
const moment = require('moment');
const { log } = require('winston');

// const reportOwners = (req, res, next) => {
//   try {
//     const id = req.params.id;
//     const {start, end} = req.body;
//     connection.query(
      
//         `SELECT 
//         users.name AS Walker_Name, booking_master.dgBookingId AS Booking_ID,booking_details.bookingDate AS Date,
//        booking_details.serviceName AS Service, booking_details.numOfDogs AS No_Of_Dogs,booking_details.rate AS Rate,
//        booking_details.booking_discount AS Discount_Amendment,booking_details.booking_amt AS Price
//       FROM booking_details
//         INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId
//         INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId
//         INNER JOIN users  ON users.id = owner_walker_mapping.walkerId
//          WHERE  users.client_status = 'active' and users.isDeleted = 0 and owner_walker_mapping.ownerId = ${id} and booking_master.bookingStartDate >= '${start}' and booking_master.bookingEndDate <= '${end}' ;`,
//         (error, results) => {
//             if (error) {
//                 console.error(error);
//                 res.status(500).json({message:'Error fetching users'});
//             } else {
//                 res.json(results);
//             }
//         }
//     );
//   } catch (error) {
//     res.status(500).json({ message: error?.message });
//   }
// };


// walker-pdf



const queryDatabase = (query, params = []) => {
  return new Promise((resolve, reject) => {
    connection.query(query, params, (error, results) => {
      if (error) return reject(error);
      resolve(results);
    });
  });
};

// Report owners function
const reportOwners = async (req, res) => {
  try {
    const id = req.params.id;
    const { start, end } = req.body; // Changed to req.query for GET request

    if (!id) {
      return res.status(400).json({ error: 'Owner is required' });
    }

    // Check if the owner has walkers
    const [walkerExist] = await queryDatabase('SELECT COUNT(*) AS count FROM owner_walker_mapping WHERE ownerId = ?', [id]);
    if (walkerExist.count === 0) {
      return res.status(404).json({ error: 'No walkers found for the specified owner' });
    }

    // Fetch booking data
    const bookingData = await queryDatabase('SELECT * FROM owner_walker_mapping WHERE ownerId = ?', [id]);
    const bookingIds = bookingData.map(booking => `'${booking.bookingId}'`).join(',');

    // console.log(bookingIds)
    if (!bookingIds) {
      return res.status(404).json({ error: 'No bookings found' });
    }

    const bookingDetails = await queryDatabase(`
      SELECT bd.bookingId, bd.bookingDate, bd.serviceName, bd.numOfDogs, bd.rate, bd.booking_amt AS price,users.name as walker,
             COALESCE(bd.booking_discount, 0) AS booking_discount,
             COALESCE(bd.discount_type, '') AS discount_type
      FROM booking_details bd
      inner join owner_walker_mapping on owner_walker_mapping.bookingId = bd.bookingId
      inner join users on users.id = owner_walker_mapping.walkerId
      WHERE bd.bookingId IN (${bookingIds}) 
        AND bd.bookingDate BETWEEN ? AND ?
        AND bd.is_completed = 1 AND bd.isDeleted = 0 order by bd.bookingDate asc
    `, [start, end]);

 

    // Fetch owner details
    const [ownerData] = await queryDatabase('SELECT * FROM users WHERE id = ?', [id]);
    const ownerName = ownerData ? ownerData.name : '';

    // Prepare response data
    const dataInfo = bookingDetails.map(detail => ({
      walker_name: detail.walker, // Placeholder, replace with actual fetching logic if needed
      bookingId: detail.bookingId,
      bookingDate: new Date(detail.bookingDate).toLocaleDateString(),
      serviceName: detail.serviceName,
      numOfDogs: detail.numOfDogs,
      rate: detail.rate,
      discount_price: detail.booking_discount ? `£ ${detail.booking_discount}` : '',
      price: detail.price
    }));

    res.json({
      owner_name: ownerName,
      total: dataInfo.reduce((acc, item) => acc + parseFloat(item.price), 0).toFixed(2),
      start_date: start,
      end_date: end,
      data: dataInfo
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
};


const reportWalkers = async (req, res, next) => {
  try {
    const id = req.params.id;
    const { start, end } = req.body;

    let total = 0;
    let total_commission_amounts = 0;
    let data_info = [];

    // Check if the walker exists
    const walkerExistQuery = 'SELECT COUNT(*) AS count FROM owner_walker_mapping WHERE walkerId = ?';
    const walkerExistResult = await queryAsync(walkerExistQuery, [id]);

    if (walkerExistResult[0].count === 0) {
      return res.json({ data: [], total, total_commission_amounts });
    }

    // Fetch walker band details
    const walkerQuery = `
      SELECT u.walkerband, p.am_commission, p.pm_commission, p.day_commission, p.night_commission, p.double_commission, p.triple_commission
      FROM users u
      LEFT JOIN perference p ON u.walkerband = p.id
      WHERE u.id = ?
    `;
    const walkerResult = await queryAsync(walkerQuery, [id]);
    const walker = walkerResult[0];

    const am_commission = walker.am_commission || 0;
    const pm_commission = walker.pm_commission || 0;
    const daycare_commission = walker.day_commission || 0;
    const overnight_commission = walker.night_commission || 0;
    const doublewalk_commission = walker.double_commission || 0;
    const triplewalk_commission = walker.triple_commission || 0;

    // Fetch all booking details for the walker in the given date range
    const bookingDataQuery = `
      SELECT om.bookingId, om.ownerId, bm.dgBookingId, bm.discount_type, ud.name AS owner_name, bd.*
      FROM owner_walker_mapping om
      JOIN booking_master bm ON bm.bookingId = om.bookingId
      JOIN users ud ON ud.id = om.ownerId
      JOIN booking_details bd ON bd.bookingId = bm.bookingId
      WHERE om.walkerId = ? AND bd.bookingDate >= ? AND bd.bookingDate <= ? AND bd.isDeleted = 0 AND bd.is_completed = 1
    `;
    const bookingDataResult = await queryAsync(bookingDataQuery, [id, start, end]);

    for (let info of bookingDataResult) {
      let commission = 0;
      switch (info.serviceId) {
        case 1: commission = am_commission; break;
        case 2: commission = pm_commission; break;
        case 3: commission = doublewalk_commission; break;
        case 4: commission = overnight_commission; break;
        case 5: commission = daycare_commission; break;
        case 6: commission = triplewalk_commission; break;
      }

      let actual_price = info.booking_amt || 0;
      let discount_price = info.booking_discount || 0;
      let commission_amount_for_booking = (commission * actual_price) / 100;
      let price = actual_price - commission_amount_for_booking;

      total_commission_amounts += commission_amount_for_booking;
      total += price;

      data_info.push({
        owner_name: info.owner_name,
        bookingId: info.bookingId,
        bookingDate: new Date(info.bookingDate), // Store as Date object
        serviceName: info.serviceName,
        numOfDogs: info.numOfDogs,
        rate: info.rate,
        discount_price: discount_price ? `£ ${discount_price}` : '',
        commission_amount: commission_amount_for_booking.toFixed(2),
        price: price.toFixed(2)
      });
    }

    // Sort the data by bookingDate
    data_info.sort((a, b) => a.bookingDate - b.bookingDate);

    // Format the bookingDate for output
    data_info = data_info.map(item => ({
      ...item,
      bookingDate: moment(item.bookingDate).format('DD-MM-YYYY')
    }));

    res.json({
      data: data_info,
      total,
      total_commission_amounts
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
};



// Helper function to convert MySQL queries to promises
function queryAsync(query, values) {
return new Promise((resolve, reject) => {
    connection.query(query, values, (error, results) => {
        if (error) {
            return reject(error);
        }
        resolve(results);
    });
});
}

// const reportWalkers = (req, res, next) => {
//   try {
//     const id = req.params.id;
//     const {start, end} = req.body;
//     connection.query(
      
//         `  SELECT 
//         users.name AS Owner_Name, booking_master.dgBookingId AS Booking_ID,booking_details.bookingDate AS Date,
//         booking_details.serviceName AS Service, booking_details.numOfDogs AS No_Of_Dogs,booking_details.rate AS Rate,
//        " " AS Discount_Amendment," " AS Commission,
//        " " AS Net_For_Walker FROM booking_details
//          INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId
//          INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId
//          INNER JOIN users  ON users.id = owner_walker_mapping.ownerId
//          WHERE  users.client_status = 'active' and owner_walker_mapping.walkerId = ${id} and users.isDeleted = 0 and booking_master.bookingStartDate >= '${start}' and booking_master.bookingEndDate <= '${end}';`,
//         (error, results) => {
//             if (error) {
//                 console.error(error);
//                 res.status(500).json({message:'Error fetching users'});
//             } else {
//                 res.json(results);
//             }
//         }
//     );
//   } catch (error) {
//     res.status(500).json({ message: error?.message });
//   }
// };
// walker dropdown
const walkerdrps = (req, res, next) => {
  try {
    connection.query(
      "SELECT id,CONCAT(name, ' (ID:', id, ')', '(',(email),')') AS walkers FROM users WHERE userType = 'dog-walker' AND client_status = 'active' and isDeleted = 0 order by name asc",
      (error, results) => {
        if (error) {
          console.error(error);
          res.status(500).json({ message: "Error fetching users" });
        } else {
          res.json(results);
        }
      }
    );
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
  };

//   owner dropdown
const ownerdrps = (req, res, next) => {
  try {
    connection.query(
      "SELECT id,CONCAT(name, ' (ID:', id, ')', '(',(email),')') AS owners FROM users WHERE userType = 'dog-owner' AND client_status = 'active' and  isDeleted = 0 order by name asc",
      (error, results) => {
        if (error) {
          console.error(error);
          res.status(500).json({ message: "Error fetching users" });
        } else {
          res.json(results);
        }
      }
    );
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
  };

module.exports = {
    reportOwners,
    reportWalkers,
    walkerdrps,
    ownerdrps
}