const mysql = require("mysql");
const axios = require("axios");
const connection = require("../config/connection");
const { log } = require("winston");
const { queryPromise } = require("../utils/helper/queryExec");
const moment = require("moment");

const updateTotalDiscounts = async (
  checkRes,
  discount_type,
  discount_value
) => {
  try {
    const modifiedSubtotal = checkRes.map((item) => {
      let subTotal;

      if (discount_type == "£") {
        subTotal =
          (parseInt(item?.rate) - parseInt(discount_value)) *
          parseInt(item?.numOfDogs);
      } else if (discount_type === "%") {
        subTotal =
          (item.rate - (item.rate * discount_value) / 100) * item?.numOfDogs;
      }
      return {
        id: item.uniqueId,
        bookingId: item.bookingId,
        userId: item.userId,
        serviceId: item.serviceId,
        rate: item.rate,
        numOfDogs: item.numOfDogs,
        bookingDate: item.bookingDate,
        Subtotal: subTotal,
      };
    });

    const bookingValue = modifiedSubtotal.reduce(
      (acc, item) => acc + item.Subtotal,
      0
    );

    return { details: modifiedSubtotal, value: bookingValue };
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

const alldiscounts = (req, res, next) => {
  try {
    connection.query(
      `SELECT 
  wc.id as id,
  users.name as Owner,
  service_master.serviceName,
  CONCAT(
      CASE 
          WHEN wc.date_to IS NOT NULL 
          THEN CONCAT('from(', wc.date_from, ') - to(', wc.date_to, ')')
          ELSE CONCAT('from(', wc.date_from, ')') 
      END
  ) AS Dates,
  CONCAT(wc.discount_type, wc.discount_value, '(Per Dog)') AS Discount,
  SUM(CASE WHEN booking_details.userId IS NOT NULL AND booking_details.isAccepted = 1 THEN 1 ELSE 0 END) AS Affected_Incompleted_Bookings,
  SUM(CASE WHEN booking_details.userId IS NOT NULL AND booking_details.is_completed = 1 THEN 1 ELSE 0 END) AS Completed_Bookings,
  SUM(CASE WHEN booking_details.userId IS NOT NULL AND booking_details.isFulfilled = 1 THEN 1 ELSE 0 END) AS Charged_Bookings
  
FROM booking_owners_discounts AS wc
INNER JOIN users   
ON users.id = wc.ownerId 
inner join service_master on service_master.serviceId = wc.serviceId
left join booking_details on booking_details.userId = wc.ownerId
WHERE 
  users.userType = 'dog-owner' 
  AND users.client_status = 'active' 
  AND wc.isDeleted = 0  
  and users.isDeleted = 0
group by
wc.id `,
      (error, results) => {
        if (error) {
          console.error(error);
          res.status(500).json({ message: "Error fetching discounts" });
        } else {
          res.json(results);
        }
      }
    );
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// Discount
const markAsDeleted = (req, res, next) => {
  try {
    const ids = req.params.ids.split(",");

    if (!Array.isArray(ids)) {
      res
        .status(400)
        .send(
          "Invalid input: bookingIds must be a comma-separated list of values"
        );
      return;
    }

    const sql =
      'UPDATE booking_owners_discounts SET isDeleted = "1" WHERE id IN (?)';
    connection.query(sql, [ids], (error, results, fields) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error updating bookings" });
        return;
      }

      const numUpdated = results.affectedRows;
      res.status(200).json({
        message: `${numUpdated} booking(s) marked as completed successfully`,
      });
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// ADD OWNER DISCOUNT

const insertOwnerdiscount = async (req, res) => {
  try {
    const {
      ownerId,
      serviceId,
      date_from,
      date_to,
      discount_type,
      discount_value,
      apply_uncompleted_bookings,
      apply_completed_bookings,
    } = req.body;

    const sql =
      "INSERT INTO booking_owners_discounts (ownerId,serviceId,date_from,date_to,discount_type,discount_value,apply_uncompleted_bookings,apply_completed_bookings)  VALUES (?, ?, ?, ?, ?, ?, ?, ?)";
    const values = [
      ownerId,
      serviceId,
      date_from,
      date_to,
      discount_type,
      discount_value,
      apply_uncompleted_bookings,
      apply_completed_bookings,
    ];

    let allRowsAffectedOne;
    const insertDetails = await queryPromise(sql, values);
    if (apply_completed_bookings === 1 || apply_uncompleted_bookings === 1) {
      // check if that combination has already any booking
      if (apply_completed_bookings === 1 && apply_uncompleted_bookings === 1) {
        const CheckBooking = `select * from booking_details where userId = ? and serviceId = ? and bookingDate >= ? and 
        bookingDate <= ?`;
        const values1 = [ownerId, serviceId, date_from, date_to];
        const checkRes = await queryPromise(CheckBooking, values1);

        // if (checkRes?.length > 0) {
        const discountDetails = await updateTotalDiscounts(
          checkRes,
          discount_type,
          discount_value
        );
        const updatePromises = discountDetails?.details?.map(async (info) => {
          const query = `UPDATE booking_details
            INNER JOIN booking_master ON booking_details.bookingId = booking_master.bookingId
            SET booking_details.subtotal = ?,
                booking_master.bookingValue = ?
            WHERE booking_details.uniqueId = ?
              AND booking_details.userId = ? 
              AND booking_details.serviceId = ? 
              AND booking_details.bookingDate BETWEEN ? AND ?;
            `;
          const values = [
            info.Subtotal,
            discountDetails?.value?.toFixed(2),
            info.id,
            ownerId,
            serviceId,
            date_from,
            date_to,
          ];
          const results = await queryPromise(query, values);

          return {
            message: "updated booking details successfully",
            insertId: results,
          };
        });

        const updateRes = await Promise.all(updatePromises);
        allRowsAffectedOne = updateRes.every(
          (item) => item?.insertId?.affectedRows > 1
        );
        // }else {
        //   res.status(200).json({
        //     message: "No bookings for the given date",

        //   });
        // }
        if (allRowsAffectedOne) {
          res.status(200).json({
            message: "Owner discount inserted successfully",
            userId: insertDetails?.insertId,
          });
        }
      } else if (apply_completed_bookings === 1) {
        const CheckBooking = `select * from booking_details where userId = ? and serviceId = ? and bookingDate >= ? and 
    bookingDate <= ? and is_completed = 1 and isFulfilled = 0`;
        const values1 = [ownerId, serviceId, date_from, date_to];
        const checkRes = await queryPromise(CheckBooking, values1);
        // if (checkRes?.length > 0) {
        const discountDetails = await updateTotalDiscounts(
          checkRes,
          discount_type,
          discount_value
        );

        const updatePromises = discountDetails?.details?.map(async (info) => {
          const query = `UPDATE booking_details
            INNER JOIN booking_master ON booking_details.bookingId = booking_master.bookingId
            SET booking_details.subtotal = ?,
                booking_master.bookingValue = ?
            WHERE booking_details.uniqueId = ?
              AND booking_details.userId = ? 
              AND booking_details.serviceId = ? 
              AND booking_details.bookingDate BETWEEN ? AND ? and is_completed = 1 and isFulfilled = 0;
            `;
          const values = [
            info.Subtotal,
            discountDetails?.value?.toFixed(2),
            info.id,
            ownerId,
            serviceId,
            date_from,
            date_to,
          ];
          const results = await queryPromise(query, values);

          return {
            message: "updated booking details successfully",
            insertId: results,
          };
        });
        const updateRes = await Promise.all(updatePromises);
        allRowsAffectedOne = updateRes.every(
          (item) => item?.insertId?.affectedRows > 1
        );
        // }
        if (allRowsAffectedOne) {
          res.status(200).json({
            message: "Owner discount inserted successfully",
            userId: insertDetails?.insertId,
          });
        }
      } else {
        const CheckBooking = `select * from booking_details where userId = ? and serviceId = ? and bookingDate >= ? and 
      bookingDate <= ? and is_completed = 0`;
        const values1 = [ownerId, serviceId, date_from, date_to];
        const checkRes = await queryPromise(CheckBooking, values1);
        // if (checkRes?.length > 0) {
        const discountDetails = await updateTotalDiscounts(
          checkRes,
          discount_type,
          discount_value
        );

        const updatePromises = discountDetails?.details?.map(async (info) => {
          const query = `UPDATE booking_details
              INNER JOIN booking_master ON booking_details.bookingId = booking_master.bookingId
              SET booking_details.subtotal = ?,
                  booking_master.bookingValue = ?
              WHERE booking_details.uniqueId = ?
                AND booking_details.userId = ? 
                AND booking_details.serviceId = ? 
                AND booking_details.bookingDate BETWEEN ? AND ? and is_completed = 0;
              `;
          const values = [
            info.Subtotal,
            discountDetails?.value?.toFixed(2),
            info.id,
            ownerId,
            serviceId,
            date_from,
            date_to,
          ];
          const results = await queryPromise(query, values);

          return {
            message: "updated booking details successfully",
            insertId: results,
          };
        });
        const updateRes = await Promise.all(updatePromises);
        allRowsAffectedOne = updateRes.every(
          (item) => item?.insertId?.affectedRows > 1
        );
        // }
        if (allRowsAffectedOne) {
          res.status(200).json({
            message: "Owner discount inserted successfully",
            userId: insertDetails?.insertId,
          });
        }
      }
    } else {
      res.status(200).json({
        message: "Owner discount inserted successfully",
        userId: insertDetails?.insertId,
      });
    }
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// owner dropdown
const ownerUsers = (req, res, next) => {
  try {
    connection.query(
      "SELECT id,CONCAT(name, ' (ID:', id, ')') AS owners FROM users WHERE userType = 'dog-owner' AND client_status = 'active' and isDeleted = 0",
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

// DASHBOARD APIS

const PendingCounts = (req, res, next) => {
  try {
    const query = `SELECT 
    count( distinct booking_details.bookingId) AS COUNT
 FROM 
     booking_details 
     INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId 
     INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
     INNER JOIN users AS ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id 
     INNER JOIN users AS walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id,
     (SELECT @row_number := 0) AS t 
 WHERE 
     booking_details.isDeleted = "0" 
     AND booking_master.isCancelled = "0" 
     AND booking_details.isAccepted = "0" `;
    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error fetching users" });
      } else {
        res.json(results[0]);
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// Complete Bookings

const CompletedCounts = (req, res, next) => {
  try {
    const query = `SELECT COUNT(*)
 AS count FROM (
      SELECT 
          booking_details.uniqueId as id, 
          booking_details.bookingId as bookingId,
          CONCAT(booking_details.bookingDate, " ", booking_details.serviceName, " Service") as Booking_detail, 
          ownerinfo.name as Dog_Owner_Detail, 
          walkerinfo.name as Dog_Walker_Detail,
          booking_details.subTotal as amount, 
          booking_payments.paymentStatus as Payment_Status
      FROM 
          booking_details 
      INNER JOIN 
          booking_master ON booking_master.bookingId = booking_details.bookingId 
      INNER JOIN 
          owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
      INNER JOIN 
          users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id 
      INNER JOIN 
          users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id
      INNER JOIN 
          booking_payments ON booking_payments.bookingId = booking_details.bookingId 
      WHERE 
          booking_details.isDeleted = 0 
          AND booking_details.is_completed = 1 
          AND isFulfilled = 0 
          AND booking_details.isAccepted = 1 GROUP BY id
) AS subquery;  `;
    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error fetching users" });
      } else {
        res.json(results[0]);
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// Incomplete Bookings

const IncompletedCounts = (req, res, next) => {
  try {
    const query = `SELECT COUNT(*)
 AS count FROM (
      SELECT booking_details.uniqueId as id, 
                      CONCAT(booking_details.bookingDate, " ", booking_details.serviceName, " Service") as Booking_detail, 
                      ownerinfo.name as Dog_Owner_Detail, 
                      walkerinfo.name as Dog_Walker_Detail,
                      booking_details.subTotal as Booking_Amount
                      FROM booking_details 
                      INNER JOIN booking_master ON booking_master.bookingId= booking_details.bookingId 
                      INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
                      INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id 
                      INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id
                      WHERE booking_details.isDeleted = 0 AND booking_details.is_completed = 0 and booking_details.isAccepted = 1 and booking_details.bookingDate <= current_date()
 ORDER BY booking_details.bookingDate ASC) as subquery  `;
    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error fetching users" });
      } else {
        res.json(results[0]);
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// dashboard
// const dashboard = async (req, res, next) => {
//   try {
//     const today_date = moment().format('YYYY-MM-DD');
//     const month = moment().month() + 1;
//     const year = moment().year();

//     const p_month = month === 1 ? 12 : month - 1;
//     const p_year = month === 1 ? year - 1 : year;

//     connection.query(
//         `SELECT SUM(subTotal) AS total
//          FROM booking_details
//          WHERE MONTH(bookingDate) = ?
//          AND YEAR(bookingDate) = ?
//          AND bookingDate <= ?
//          AND isDeleted = 0
//          AND is_completed = 1`,
//         [month, year, today_date],
//         (error, results) => {
//             if (error) {
//                 return res.status(500).json({ error: error.message });
//             }
//             const total_this_month = results[0].total || 0;

//             connection.query(
//                 `SELECT SUM(subTotal) AS total
//                  FROM booking_details
//                  WHERE MONTH(bookingDate) = ?
//                  AND YEAR(bookingDate) = ?
//                  AND isDeleted = 0
//                  AND is_completed = 1`,
//                 [p_month, p_year],
//                 (error, results) => {
//                     if (error) {
//                         return res.status(500).json({ error: error.message });
//                     }
//                     const total_prev_month = results[0].total || 0;

//                     // Calculating Predicted Income
//                     const maxDays = 21;
//                     const startDate = moment().startOf('month');
//                     const endDate = moment();
//                     const days = endDate.diff(startDate, 'days') + 1;
//                     const no_full_weeks = Math.floor(days / 7);
//                     let no_remaining_days = days % 7;

//                     let workingDays = no_full_weeks * 5;
//                     const the_first_day_of_week = startDate.isoWeekday();
//                     const the_last_day_of_week = endDate.isoWeekday();

//                     if (the_first_day_of_week <= the_last_day_of_week) {
//                         if (the_first_day_of_week <= 6 && 6 <= the_last_day_of_week) workingDays--;
//                         if (the_first_day_of_week <= 7 && 7 <= the_last_day_of_week) workingDays--;
//                     } else {
//                         if (the_first_day_of_week === 7) {
//                             workingDays--;
//                             if (the_last_day_of_week === 6) {
//                                 workingDays--;
//                             }
//                         } else {
//                             workingDays -= 2;
//                         }
//                     }

//                     if (no_remaining_days > 0) {
//                         workingDays += no_remaining_days;
//                     }

//                     let total_future_predicted;
//                     if (workingDays > 0) {
//                         total_future_predicted = (total_this_month / workingDays) * maxDays;
//                     } else {
//                         total_future_predicted = total_this_month;
//                     }

//                     // Formatting totals
//                     const formattedTotalThisMonth = `£ ${total_this_month.toFixed(2)}`;
//                     const formattedTotalPrevMonth = `£ ${total_prev_month.toFixed(2)}`;
//                     const formattedTotalFuturePredicted = `£ ${total_future_predicted.toFixed(2)}`;

//                     res.json({
//                         total_this_month: formattedTotalThisMonth,
//                         total_prev_month: formattedTotalPrevMonth,
//                         total_future_predicted: formattedTotalFuturePredicted
//                     });
//                 }
//             );
//         }
//     );
//   } catch (error) {
//     console.error("Error occurred:", error);
//     res.status(500).json({ error: "Internal server error" });
//   }
// };

// dashboard
const dashboard = async (req, res, next) => {
  try {
    const todayDate = moment().format("YYYY-MM-DD");
    const month = moment().month() + 1;
    const year = moment().year();

    // Helper function to execute a query and handle errors
    const executeQuery = (query, params) => {
      return new Promise((resolve, reject) => {
        connection.query(query, params, (error, results) => {
          if (error) return reject(error);
          resolve(results);
        });
      });
    };

    // Get financial stats for this month
    const totalThisMonthResults = await executeQuery(
      `
      SELECT SUM(booking_amt) as total
      FROM booking_details
       INNER JOIN dogs AS doginfo ON booking_details.dogsid = doginfo.id
      WHERE MONTH(bookingDate) = ?
        AND YEAR(bookingDate) = ?
        AND bookingDate <= ?
        AND booking_details.isDeleted = 0
        AND is_completed = 1
           AND booking_details.isFulfilled = 0
    and booking_details.isAccepted = 1
       AND doginfo.isDeleted = 0
        AND doginfo.is_dead = 0
    `,
      [month, year, todayDate]
    );

    // Check if results are valid
    if (!totalThisMonthResults || totalThisMonthResults.length === 0) {
      throw new Error("No results found for this month");
    }

    const totalThisMonth = totalThisMonthResults[0].total || 0;

    // Get financial stats for the previous month
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;

    const totalPrevMonthResults = await executeQuery(
      `
      SELECT SUM(booking_amt) as total
      FROM booking_details
       INNER JOIN dogs AS doginfo ON booking_details.dogsid = doginfo.id
      WHERE MONTH(bookingDate) = ?
        AND YEAR(bookingDate) = ?
        AND booking_details.isDeleted = 0
        AND is_completed = 1
           AND doginfo.isDeleted = 0
        AND doginfo.is_dead = 0
    `,
      [prevMonth, prevYear]
    );

    // Check if results are valid
    if (!totalPrevMonthResults || totalPrevMonthResults.length === 0) {
      throw new Error("No results found for the previous month");
    }

    const totalPrevMonth = totalPrevMonthResults[0].total || 0;

    // Calculate predicted income
    const maxDays = 21;
    const endDate = moment(todayDate);
    const startDate = moment().startOf("month");
    const days = endDate.diff(startDate, "days") + 1;
    const noFullWeeks = Math.floor(days / 7);
    const noRemainingDays = days % 7;

    const theFirstDayOfWeek = startDate.isoWeekday();
    const theLastDayOfWeek = endDate.isoWeekday();
    let workingDays = noFullWeeks * 5;

    if (theFirstDayOfWeek <= theLastDayOfWeek) {
      if (theFirstDayOfWeek <= 6 && 6 <= theLastDayOfWeek) workingDays--;
      if (theFirstDayOfWeek <= 7 && 7 <= theLastDayOfWeek) workingDays--;
    } else {
      if (theFirstDayOfWeek == 7) {
        workingDays--;
        if (theLastDayOfWeek == 6) {
          workingDays--;
        }
      } else {
        workingDays -= 2;
      }
    }

    workingDays += noRemainingDays;

    let totalFuturePredicted =
      workingDays > 0
        ? (totalThisMonth / workingDays) * maxDays
        : totalThisMonth;

    totalFuturePredicted = totalFuturePredicted.toFixed(2);

    // Format financial stats
    const formattedTotalThisMonth = `£ ${totalThisMonth.toFixed(2)}`;
    const formattedTotalPrevMonth = `£ ${totalPrevMonth.toFixed(2)}`;
    const formattedTotalFuturePredicted = `£ ${totalFuturePredicted}`;

    const response = {
      total_this_month: formattedTotalThisMonth,
      total_prev_month: formattedTotalPrevMonth,
      total_future_predicted: formattedTotalFuturePredicted,
    };

    res.json(response);
  } catch (err) {
    console.error(err);
    res.status(500).send("Server Error");
  }
};

// Monthly serviceName count

const serviceMonthly = (req, res, next) => {
  try {
    const month = new Date().getMonth() + 1;
    const year = new Date().getFullYear();
    const query = `  SELECT service_master.colorCode,booking_details.serviceName, COUNT(*) AS service_count
    FROM booking_details
    inner join service_master on service_master.serviceId = booking_details.serviceId
    WHERE MONTH(bookingDate) = ${month}
        AND YEAR(bookingDate) = ${year}
    AND booking_details.isDeleted = 0
    and service_master.isDeleted = 0
    GROUP BY serviceName; `;
    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error fetching data" });
      } else {
        res.json(results);
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// Weekly SeviceType counts
const weeklyService = async (req, res) => {
  try {
    const currentDate = new Date();
    const startOfWeek = new Date(currentDate);

    startOfWeek.setDate(currentDate.getDate() - currentDate.getDay()); // Start of the current week (Sunday)
    const endOfWeek = new Date(currentDate);
    endOfWeek.setDate(startOfWeek.getDate() + 6);

    const startDateString = startOfWeek.toISOString().split("T")[0];
    const endDateString = endOfWeek.toISOString().split("T")[0];

    const query = `SELECT 
    serviceName,
    SUM(CASE WHEN bookingDay like 'Mon%' THEN 1 ELSE 0 END) AS Monday,
    SUM(CASE WHEN bookingDay like 'Tue%' THEN 1 ELSE 0 END) AS Tuesday,
    SUM(CASE WHEN bookingDay like 'Wed%' THEN 1 ELSE 0 END) AS Wednesday,
    SUM(CASE WHEN bookingDay like 'Thu%' THEN 1 ELSE 0 END) AS Thursday,
    SUM(CASE WHEN bookingDay like 'Fri%' THEN 1 ELSE 0 END) AS Friday,
    SUM(CASE WHEN bookingDay like 'Sat%' THEN 1 ELSE 0 END) AS Saturday,
    SUM(CASE WHEN bookingDay like 'Sun%' THEN 1 ELSE 0 END) AS Sunday
FROM 
    booking_details
WHERE 
    bookingDate >= '${startDateString}' AND bookingDate <= '${endDateString}'
    AND isDeleted = 0
GROUP BY 
    serviceName; `;

    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error fetching data" });
      } else {
        res.json(results);
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

const weeklyWalkerUtility = async (req, res) => {
  try {
    const currentDate = new Date();
    const startOfWeek = new Date(currentDate);

    startOfWeek.setDate(currentDate.getDate() - currentDate.getDay());
    const endOfWeek = new Date(currentDate);
    endOfWeek.setDate(startOfWeek.getDate() + 6);

    const startDateString = startOfWeek.toISOString().split("T")[0];
    const endDateString = endOfWeek.toISOString().split("T")[0];
    // console.log("startDateString",startDateString)
    // console.log("endDateString",endDateString)

    const query = `SELECT 
    owner_walker_mapping.walkerId,
    users.name,
    SUM(CASE WHEN bookingDay LIKE 'Mon%' THEN numOfDogs * 
              (CASE serviceName
                  WHEN 'Am' THEN 1
                  WHEN 'Double Walk' THEN 2
                  WHEN 'Triple Walk' THEN 3
                  WHEN 'Pm' THEN 1
                  WHEN 'Dedicated Daycare' THEN 2
                  WHEN 'Overnight' THEN 2
                  ELSE 1
              END )
        ELSE 0 END) AS Monday,
    SUM(CASE WHEN bookingDay LIKE 'Tue%' THEN numOfDogs * 
              (CASE serviceName
                  WHEN 'Am' THEN 1
                  WHEN 'Double Walk' THEN 2
                  WHEN 'Triple Walk' THEN 3
                  WHEN 'Pm' THEN 1
                  WHEN 'Dedicated Daycare' THEN 2
                  WHEN 'Overnight' THEN 2
                  ELSE 1
              END )
        ELSE 0 END) AS Tuesday,
    SUM(CASE WHEN bookingDay LIKE 'Wed%' THEN numOfDogs * 
              (CASE serviceName
                  WHEN 'Am' THEN 1
                  WHEN 'Double Walk' THEN 2
                  WHEN 'Triple Walk' THEN 3
                  WHEN 'Pm' THEN 1
                  WHEN 'Dedicated Daycare' THEN 2
                  WHEN 'Overnight' THEN 2
                  ELSE 1
              END )
        ELSE 0 END) AS Wednesday,
    SUM(CASE WHEN bookingDay LIKE 'Thu%' THEN numOfDogs * 
             ( CASE serviceName
                   WHEN 'Am' THEN 1
                  WHEN 'Double Walk' THEN 2
                  WHEN 'Triple Walk' THEN 3
                  WHEN 'Pm' THEN 1
                  WHEN 'Dedicated Daycare' THEN 2
                  WHEN 'Overnight' THEN 2
                  ELSE 1
              END )
        ELSE 0 END) AS Thursday,
    SUM(CASE WHEN bookingDay LIKE 'Fri%' THEN numOfDogs * 
             ( CASE serviceName
                 WHEN 'Am' THEN 1
                  WHEN 'Double Walk' THEN 2
                  WHEN 'Triple Walk' THEN 3
                  WHEN 'Pm' THEN 1
                  WHEN 'Dedicated Daycare' THEN 2
                  WHEN 'Overnight' THEN 2
                  ELSE 1
              END )
        ELSE 0 END) AS Friday,
    SUM(CASE WHEN bookingDay LIKE 'Sat%' THEN numOfDogs * 
            (  CASE serviceName
                  WHEN 'Am' THEN 1
                  WHEN 'Double Walk' THEN 2
                  WHEN 'Triple Walk' THEN 3
                  WHEN 'Pm' THEN 1
                  WHEN 'Dedicated Daycare' THEN 2
                  WHEN 'Overnight' THEN 2
                  ELSE 1
              END )
        ELSE 0 END) AS Saturday,
    SUM(CASE WHEN bookingDay LIKE 'Sun%' THEN numOfDogs * 
             ( CASE serviceName
                  WHEN 'Am' THEN 1
                  WHEN 'Double Walk' THEN 2
                  WHEN 'Triple Walk' THEN 3
                  WHEN 'Pm' THEN 1
                  WHEN 'Dedicated Daycare' THEN 2
                  WHEN 'Overnight' THEN 2
                  ELSE 1
              END )
        ELSE 0 END) AS Sunday
FROM
    booking_details
    INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_details.bookingId
    INNER JOIN users ON users.id = owner_walker_mapping.walkerId
    Inner join booking_master on booking_master.bookingId = booking_details.bookingId
WHERE
    bookingDate >= '${startDateString}' AND bookingDate <= '${endDateString}'
    AND booking_details.isDeleted = 0 and users.isDeleted = 0 and booking_master.isCancelled = 0
GROUP BY
    walkerId;`;

    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error fetching users" });
      } else {
        res.json(results);
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// past 30 days not used app users

const inactiveUsers = (req, res, next) => {
  try {
    const query = `SELECT DISTINCT bd.userId, u.name,u.deviceToken
    FROM booking_details bd
    INNER JOIN users u ON u.id = bd.userId
    WHERE bd.bookingDate < NOW() - INTERVAL 30 DAY 
    AND bd.isDeleted = 0 
    AND u.isDeleted = 0
    AND NOT EXISTS (
        SELECT 1
        FROM booking_details
        WHERE userId = bd.userId
        AND bookingDate >= NOW() - INTERVAL 30 DAY
    )`;
    connection.query(query, (error, results) => {
      if (error) {
        console.log(error);
        res.status(500).json({ message: "Error fetching data" });
      } else {
        res.json(results);
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// notification to oldUsers
const fireNotification1 = async (req, res, error) => {
  try {
    const { uniqueId, reg_ids, title, body, sound, image } = req.body;

    const message = {
      registration_ids: reg_ids,
      notification: {
        title,
        body,
        image,
        sound,
      },
    };

    const serverKey = process.env.FCM_TOKEN;
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${serverKey}`,
    };

    const fcmEndpoint = process.env.FCM_ENDPOINT;

    const response = await axios.post(fcmEndpoint, message, { headers });

    if (response.status === 200) {
      res.status(200).json({
        success: true,
        message: `Notification sent successfully`,
      });
    } else {
      throw new Error(`Failed to send notification: ${response.statusText}`);
    }
  } catch (error) {
    console.error("Error sending message:", error.message);
    res.status(500).json({
      success: false,
      message: `Error sending notification: ${error.message}`,
    });
  }
};

module.exports = {
  alldiscounts,
  markAsDeleted,
  insertOwnerdiscount,
  ownerUsers,

  PendingCounts,
  CompletedCounts,
  IncompletedCounts,
  dashboard,
  serviceMonthly,
  weeklyService,
  weeklyWalkerUtility,
  inactiveUsers,
  fireNotification1,
};
