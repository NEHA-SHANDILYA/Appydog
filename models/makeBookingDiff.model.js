const mysql = require("mysql");
const connection = require("../config/connection");
const { notificationHelper } = require("../utils/helper/notification");
const {sendGlobalNotification} = require("../utils/helper/notification")
const moment = require("moment-timezone");

function queryPromise(query, values = []) {
  return new Promise((resolve, reject) => {
    connection.query(query, values, (error, results) => {
      if (error) {
        reject(error);
      } else {
        resolve(results);
      }
    });
  });
}

function getNextDayDate(date) {
  const daysOfWeek = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  const occurrences = [];
  const updatedDate = date.sort((a, b) => new Date(a.date) - new Date(b.date));
  const currentDate = new Date(updatedDate[0]?.date);
  const endDateTime = new Date(updatedDate[date?.length - 1]?.date);

  while (currentDate <= endDateTime) {
    const currentDay = daysOfWeek[currentDate.getDay()];

    const matchingDay = date.find(
      (obj) => obj?.date === currentDate.toISOString().slice(0, 10)
    );

    if (matchingDay) {
      occurrences.push({
        date: currentDate.toISOString().slice(0, 10), // Format to YYYY-MM-DD
        day: currentDay,
        serviceId: matchingDay.serviceId,
      });
    }

    currentDate.setDate(currentDate.getDate() + 1);
  }
  return occurrences;
}

// const makeBookingDiffr = (req, res) => {
//   const {
//     owner_id,
//     walker_id,
//     dog_id,
//     bookingStartDate,
//     serviceNames,
//     bookingType,
//   } = req.body;

//   const getMaxBookingIdQuery =
//     "SELECT MAX(bookingId) AS maxBookingId FROM Make_bookings";

//   connection.query(getMaxBookingIdQuery, (error, results) => {
//     if (error) {
//       console.error("Error getting maximum bookingId:", error);
//       res.status(500).json({ message: "Error getting maximum bookingId" });
//       return;
//     }

//     let maxBookingId = results[0].maxBookingId;

//     const nextBookingId = (maxBookingId + 1).toString();

//     const valuesArray = dog_id.map((dogId, index) => [
//       nextBookingId,
//       owner_id,
//       walker_id,
//       dog_id?.join(","),
//       bookingStartDate[index],
//       serviceNames[index],
//       bookingType,
//     ]);

//     const sql =
//       "INSERT INTO Make_bookings (bookingId, owner_id, walker_id, dog_id, bookingStartDate, serviceName, bookingType) VALUES ?";

//     connection.query(sql, [valuesArray], (error, results) => {
//       if (error) {
//         console.error("Error inserting data:", error);
//         res.status(500).json({ message: "Error inserting data" });
//       } else {
//         res.json({
//           message: "Data inserted successfully",
//           uniqueId: nextBookingId,
//         });
//       }
//     });
//   });
// };

// const makeBookOvernight = (req, res) => {
//   const {
//     owner_id,
//     walker_id,
//     dog_id,
//     bookingStartDate,
//     bookingEndDate,
//     serviceNames,
//     bookingType,
//   } = req.body;

//   const getMaxBookingIdQuery =
//     "SELECT MAX(bookingId) AS maxBookingId FROM Make_bookings";

//   connection.query(getMaxBookingIdQuery, (error, results) => {
//     if (error) {
//       console.error("Error getting maximum bookingId:", error);
//       res.status(500).json({ message: "Error getting maximum bookingId" });
//       return;
//     }

//     let maxBookingId = results[0].maxBookingId;

//     const nextBookingId = (maxBookingId + 1).toString();

//     const valuesArray = dog_id.map((dogId, index) => [
//       nextBookingId,
//       owner_id,
//       walker_id,
//       dog_id?.join(","),
//       bookingStartDate,
//       bookingEndDate,
//       serviceNames,
//       bookingType,
//     ]);

//     const sql =
//       "INSERT INTO Make_bookings (bookingId, owner_id, walker_id, dog_id, bookingStartDate,bookingEndDate, serviceName, bookingType) VALUES ?";

//     connection.query(sql, [valuesArray], (error, results) => {
//       if (error) {
//         console.error("Error inserting data:", error);
//         res.status(500).json({ message: "Error inserting data" });
//       } else {
//         res.json({
//           message: "Data inserted successfully",
//           uniqueId: nextBookingId,
//         });
//       }
//     });
//   });
// };

// new booking_master
const booking_master = async (userId, bookingStartDate, bookingType) => {
  try {
    const modifiedCreatedOn = new Date();
    const unixTimestamp = Math.floor(modifiedCreatedOn.getTime() / 1000);
    const modifiedDgBookingId = "dg" + unixTimestamp?.toString();
    const updatedDate = bookingStartDate.sort(
      (a, b) => new Date(a.date) - new Date(b.date)
    );
    const startDate = new Date(updatedDate[0]?.date);
    const endDate = new Date(updatedDate[updatedDate?.length - 1]?.date);
    // const bookingEndDate = new Date(bookingStartDate);

    const query = `
      INSERT INTO booking_master (
        dgBookingId,
        userId,
        bookingType,
        isEveryWeek,
        bookingStartDate,
        bookingEndDate,
        status,
        bookingValue,
        createdOn
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;

    const values = [
      modifiedDgBookingId,
      userId,
      bookingType,
      0,
      startDate,
      endDate,
      1,
      0,
      unixTimestamp,
    ];

    const results = await queryPromise(query, values);

    return {
      message: "Inserted successfully",
      insertId: results?.insertId,
      unixDate: unixTimestamp,
    };
  } catch (error) {
    console.error(error);
    throw { message: "Error inserting booking master", error };
  }
};

// booking_details
const booking_details = async (
  bookingId,
  userId,
  dogsid,
  bookingStartDate,
  serviceDetails,
  date,
  discountResults
) => {
  try {
    const bookingDates = getNextDayDate(bookingStartDate);

    const modifiedBookingDates = bookingDates?.map((booking) => {
      const services = serviceDetails?.find(
        (service) => service?.id == booking?.serviceId
      );
      if (services) {
        return {
          ...booking,
          serviceName: services?.serviceName,
          rate: services?.rate,
        };
      } else {
        return booking;
      }
    });

    const modifiedSubtotal = modifiedBookingDates.map((item) => {
      const matchingDiscount = discountResults.find((discount) => {
        const fromDate = new Date(discount.date_from);
        const toDate = new Date(discount.date_to);
        const currentDate = new Date(item.date);
        return (
          currentDate >= fromDate &&
          currentDate <= toDate &&
          discount.serviceId === item.serviceId
        );
      });
      if (matchingDiscount) {
        let subTotal;

        if (matchingDiscount?.discount_type == "£") {
          subTotal =
            (parseInt(item?.rate) - parseInt(matchingDiscount.discount_value)) *
            parseInt(dogsid?.length);
        } else if (matchingDiscount?.discount_type === "%") {
          subTotal =
            (item.rate - (item.rate * matchingDiscount.discount_value) / 100) *
            dogsid?.length;
        }
        return { ...item, Subtotal: subTotal };
      } else {
        return { ...item, Subtotal: item?.rate * dogsid?.length };
      }
    });

    const bookingValue = modifiedSubtotal.reduce(
      (acc, item) => acc + item.Subtotal,
      0
    );

    const bookingMasterUpdateQuery = `UPDATE booking_master SET bookingValue = ? where bookingId = ?`;
    const masterValues = [parseFloat(bookingValue.toFixed(2)), bookingId];

    const insertPromises = modifiedSubtotal.map(async (bookingDateObj) => {
      const query = `
        INSERT INTO booking_details (
          bookingId,
          userId,
          serviceId,
          serviceName,
          rate,
          numOfDogs,
          dogsid,
          subTotal,
          bookingDate,
          bookingDay,
          createdOn
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

      const values = [
        bookingId,
        userId,
        bookingDateObj.serviceId,
        bookingDateObj?.serviceName,
        bookingDateObj?.rate,
        dogsid?.length,
        dogsid?.join(","),
        bookingDateObj?.Subtotal,
        bookingDateObj.date,
        bookingDateObj.day,
        date,
      ];

      const results = await queryPromise(query, values);

    // booking_payments 
    const query1 = `
    insert into booking_payments (bookingId,userId,amount,bookingStartDate,bookingEndDate,createdOn)
    VALUES (?, ?, ?, ? ,?, ?)`;
    
    const values1 = [
      bookingId,
      userId,
      bookingDateObj?.Subtotal,
      bookingDateObj.date,
      bookingDateObj.date,
      date,
    ];
    
    const results1 = await queryPromise(query1, values1);

      return {
        message: "Inserted successfully",
        insertId: results?.insertId,
      };
    });

    await queryPromise(bookingMasterUpdateQuery, masterValues);

    const insertResults = await Promise.all(insertPromises);
    // const payments = await booking_payments(
    //   bookingStartDate,
    //   userId,
    //   masterValues,
    //   date
    // );

    return insertResults;
  } catch (error) {
    console.error(error);
    throw { message: "Error inserting booking details", error };
  }
};

// booking_mapping
const booking_mapping = async (ownerId, walkerId, bookingId) => {
  const createdDate = new Date();
  const query = `
    INSERT INTO owner_walker_mapping (
      ownerId, walkerId, bookingId, status, created_at
   ) VALUES (?, ?, ?, ? ,?)`;

  const values = [ownerId, walkerId, bookingId, 1, createdDate];

  try {
    const results = await queryPromise(query, values);
    return {
      message: "Inserted successfully",
      insertId: results?.insertId,
    };
  } catch (error) {
    console.error(error);
    throw { message: "Error inserting booking mapping", error };
  }
};

// booking_payments
// const booking_payments = async (
//   bookingStartDate,
//   ownerId,
//   masterValues,
//   unixTimestamp
// ) => {
//   const startDate = new Date(bookingStartDate[0]?.date);
//   const endDate = new Date(
//     bookingStartDate[bookingStartDate?.length - 1]?.date
//   );
  
//   const query = `
//   insert into booking_payments (bookingId,userId,amount,bookingStartDate,bookingEndDate,createdOn)
//   VALUES (?, ?, ?, ? ,?, ?)`;

//   const values = [
//     masterValues[1],
//     ownerId,
//     masterValues[0],
//     startDate,
//     endDate,
//     unixTimestamp,
//   ];

//   try {
//     const results = await queryPromise(query, values);
//     return {
//       message: "Inserted successfully",
//       insertId: results?.insertId,
//     };
//   } catch (error) {
//     console.error(error);
//     throw { message: "Error inserting booking mapping", error };
//   }
// };

const makeBookingDiff = async (req, res) => {
  try {
    const {
      owner_id,
      walker_id,
      dog_id,
      bookingStartDate,
      //   serviceId,
      bookingType,
    } = req.body;
    const serviceId = bookingStartDate?.map((booking) => booking?.serviceId);
    const getServiceQuery = `SELECT * FROM service_master WHERE serviceId in (${serviceId?.join(
      ","
    )})`;
    const serviceResults = await queryPromise(getServiceQuery);
    const discountQuery = `select * from booking_owners_discounts where ownerId = ${owner_id} and serviceId in (${serviceId?.join(
      ","
    )}) `;
    const discountResults = await queryPromise(discountQuery);

    if (serviceResults.length === 0) {
      console.error("Service not found");
      res.status(404).json({ message: "Service not found" });
      return;
    }
    const serviceDetails = serviceResults?.map((service) => {
      return {
        id: service?.serviceId,
        serviceName: service?.serviceName,
        rate: service?.rate,
      };
    });
    const bookingMasterRes = await booking_master(
      owner_id,
      bookingStartDate,
      bookingType
    );

    const bookingDetailsRes = await booking_details(
      bookingMasterRes?.insertId,
      owner_id,
      dog_id,
      bookingStartDate,
      serviceDetails,
      bookingMasterRes?.unixDate,
      discountResults
    );

    const bookingMappingRes = await booking_mapping(
      owner_id,
      walker_id,
      bookingMasterRes?.insertId
    );

    const walkerCheckQuery = `select deviceToken,userType from users where id = ?`;

    const ownerCheckQuery = `select deviceToken,userType from users where id = ?`;

    const walkerValues = [walker_id];

    const ownerValues = [owner_id];

    const walkerRes = await queryPromise(walkerCheckQuery, walkerValues);
    // console.log("walkerRes>>>", walkerRes);
    const ownerRes = await queryPromise(ownerCheckQuery, ownerValues);
    // console.log("ownerRes>>>", ownerRes);
    const regOwnerId = [ownerRes[0]?.deviceToken];
        const ownerPayload = {
      "notification": {
        "title": "Booking Submission",
        "body": "Your booking has successfully submitted. A dog walker will soon accept your booking.",
        "mutable_content": true,
        "sound": "Tri-tone",
        "image": ""
      },
      "data": {
        "url": "",
        "dl": ""
      }
    };
    
    sendGlobalNotification(regOwnerId, ownerPayload,owner_id,walker_id, bookingMasterRes?.insertId,"owner");



    const regWalkerId = [walkerRes[0]?.deviceToken];
 
    const walkerPayload = {
      "notification": {
        "title": "New Booking Invitation.",
        "body":"You have been invited for a new booking. Please check the details & confirm.",
        "mutable_content": true,
        "sound": "Tri-tone",
        "image": ""
      },
      "data": {
        "url": "",
        "dl": ""
      }
    };
    
    sendGlobalNotification(regWalkerId, walkerPayload,owner_id,walker_id,bookingMasterRes?.insertId,"walker");


    res.json({
      message: "Booking details inserted successfully",
      bookingId: bookingMasterRes?.insertId,
      // bookingDetailsUniqueId: bookingDetailsRes?.insertId,
      // bookingMappinguniqueId: bookingMappingRes?.insertId,
    });
  } catch (error) {
    console.error("Error while inserting the booking details:", error?.message);
    res.status(500).json({
      message: "Error while inserting the booking details:" + error?.message,
    });
  }
};

module.exports = {
  makeBookingDiff,
  booking_master,
  booking_details,
  booking_mapping,
};
