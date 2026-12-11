const mysql = require("mysql");
const fastCsv = require("fast-csv");
const express = require("express");
const connection = require("../config/connection");
const { queryPromise } = require("../utils/helper/queryExec");
const moment = require("moment");
const { log } = require("winston");

const walkers = (req, res, next) => {
  try {
    connection.query(
      `  SELECT 
    walker.id AS ID,
    walker.name AS Name,
    walker.email AS Email,
    walker.mobileNumber AS Mobile,
    COALESCE(band.category, '') AS Walker_Band,
    COALESCE(band.am_commission, '') AS Walker_Commission,
    walker.client_status AS Status,
    walker.walker_login_status AS Can_Login 
FROM 
    users AS walker 
LEFT JOIN 
    perference AS band ON walker.walkerband = band.id 
WHERE 
    walker.userType = 'dog-walker' and walker.isDeleted = 0 order by id;`,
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
// Get by id
const getWalkerById = (req, res, next) => {
  try {
    const walkerId = req.params.id; 

    connection.query(
      `SELECT  walker.name AS Name, walker.email AS Email, walker.mobileNumber AS Mobile, band.category AS Walker_Band, band.am_commission AS Walker_Commission, walker.client_status AS Status, walker.walker_login_status AS Can_Login 
     FROM users AS walker 
     INNER JOIN perference AS band ON walker.walkerband = band.id 
     
     WHERE walker.userType = 'dog-walker' AND walker.id = ?`,
      [walkerId], 
      (error, results) => {
        if (error) {
          console.error(error);
          res.status(500).json({ message: "Error fetching user" });
        } else {
          if (results.length === 0) {
            res.status(404).json({ message: "User not found" });
          } else {
            res.json(results);
          }
        }
      }
    );
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};
// Delete by id
// const dltWalkerDetls = (req, res, next) => {
//   try {
//     const id = req.params.id;
//     connection.query(
//       `UPDATE users SET isDeleted = "1" WHERE id = ? and userType = 'dog-walker'`,
//       [id],
//       (error, results, fields) => {
//         if (error) {
//           console.error(error);
//           res.status(500).json({ message: "Error updating booking" });
//           return;
//         }

        // res
        //   .status(200)
        //   .json({ message: "Booking marked as deleted successfully" });
//       }
//     );
//   } catch (error) {
//     res.status(500).json({ message: error?.message });
//   }
// };

const dltWalkerDetls = async(req, res, next) => {
  const id = req.params.id;

  try {
    await queryPromise("START TRANSACTION");

    const [user] = await queryPromise("SELECT * FROM users WHERE id = ?", [id]);

    if (!user || user.length === 0) {
      await queryPromise("ROLLBACK");
      return res
        .status(404)
        .json({ code: 404, status: false, message: "User Not Found" });
    }

    const columns = [
      "id",
      "name",
      "email",
      "password",
      "mobileNumber",
      "whatsupNumber",
      "thumbProfilePicture",
      "profilePicture",
      "identityNumber",
      "identityImage",
      "isDeleted",
      "api_token",
      "remember_token",
      "userType",
      "isDogWalker",
      "latitude",
      "longitude",
      "address_line",
      "address",
      "address_line1",
      "address_line2",
      "house_number",
      "street_name",
      "posttown",
      "country",
      "postcode",
      "walkerband",
      "ownerDiscount",
      "discount_from",
      "discount_to",
      "gcmId",
      "gcmUpdatedAt",
      "fcm_token",
      "fcm_token_updated_at",
      "appVersion",
      "deviceToken",
      "tokenUpdatedAt",
      "badgeCount",
      "web_player_id",
      "client_status",
      "walker_login_status",
      "hide_in_walkers_list",
    ];

    const values = columns.map((col) => user[col] || null);
    values[columns.indexOf("isDeleted")] = 1;

    const sql = `
      INSERT INTO deletedUsers (${columns.join(", ")})
      VALUES (${columns.map(() => "?").join(", ")})
    `;

    await queryPromise(sql, values);

    await queryPromise("DELETE FROM users WHERE id = ?", [id]);

    await queryPromise("COMMIT");

    res
    .status(200)
    .json({ message: "Walker marked as deleted successfully" });
  } catch (error) {
    await queryPromise("ROLLBACK");
    console.error(error);
    res
      .status(500)
      .json({ code: 500, status: false, message: "Error processing request" });
  }
};

// Update walker by id
const updateWalker = async (req, res, next) => {
  try {
    const ID = req.params.walkerId;

    const {
      name,
      email,
      mobileNumber,
      whatsupNumber,
      thumbProfilePicture,
      profilePicture,
      address_line1,
      address_line2,
      posttown,
      country,
      postcode,
      walker_login_status,
    } = req.body;
    const address = [address_line1, address_line2, posttown, country, postcode]
      .filter(Boolean)
      .join(", ");
    const sql = `UPDATE users SET name=?, email=?, mobileNumber=?, whatsupNumber=?, thumbProfilePicture=?, profilePicture=?,address = '${address}', address_line1=?, address_line2=?, posttown=?, country=?, postcode=?, walker_login_status=? WHERE ID=? and userType = 'dog-walker' `;
    const values = [
      name,
      email,
      mobileNumber,
      whatsupNumber,
      thumbProfilePicture,
      profilePicture,
      address_line1,
      address_line2,
      posttown,
      country,
      postcode,
      walker_login_status,
      ID, // Add user ID to the end of the values array
    ];

    connection.query(sql, values, (error, results) => {
      if (error) {
        console.error("Error updating data:", error);
        res.status(500).json({ message: "Error updating data" });
      } else {
        res.json({
          message: "Data updated successfully",
        });
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};
//  insert data

const insertWalker = async (req, res) => {
  try {
    const {
      name,
      email,
      mobileNumber,
      whatsupNumber,
      thumbProfilePicture,
      profilePicture,
      address_line1,
      address_line2,
      posttown,
      country,
      postcode,
      userType,
    } = req.body;
    const query = `select count(*) as count from users where email = ?`;
    const val = [email];
    const queryRes = await queryPromise(query, val);
    if (queryRes[0]?.count > 0) {
      res.status(500).json({ message: `Email-${email} already exists` });
    } else {
      const address = [
        address_line1,
        address_line2,
        posttown,
        country,
        postcode,
      ]
        .filter(Boolean)
        .join(", ");
      const sql =
        "INSERT INTO users (name, email, mobileNumber, whatsupNumber, thumbProfilePicture, profilePicture,address, address_line1, address_line2,  posttown, country, postcode,userType)  VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)";
      const values = [
        name,
        email,
        mobileNumber,
        whatsupNumber,
        thumbProfilePicture,
        profilePicture,
        address,
        address_line1,
        address_line2,
        posttown,
        country,
        postcode,
        userType,
      ];

      connection.query(sql, values, (error, results) => {
        if (error) {
          console.error("Error inserting data:", error);
          res.status(500).json({ message: "Error inserting data" });
        } else {
          res.json({
            message: "Data inserted successfully",
            userId: results.insertId,
          });
        }
      });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

//   pdf
const pdf = (req, res, next) => {
  try {
    const bookingId = req.params.id;

    // Execute the SQL query
    const query = `
      SELECT ownerinfo.name AS Owner_Name,
             booking_details.bookingId AS Booking_ID,
             booking_master.bookingType AS Booking_Type,
             "######" AS Walk_Date,
             booking_details.serviceName AS Service,
             doginfo.dogName AS Dog
      FROM booking_details
      INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId
      INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId
      INNER JOIN users AS ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id
      INNER JOIN users AS walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id
      INNER JOIN dogs AS doginfo ON booking_details.dogsid = doginfo.id
      LEFT JOIN (SELECT id, GROUP_CONCAT(dogName) AS dogsname FROM dogs GROUP BY id) AS subquery ON subquery.id = booking_details.dogsid
      WHERE booking_details.isDeleted = '0'
        AND booking_details.is_completed = '0'
        AND booking_details.bookingId = ?
    `;

    connection.query(query, [bookingId], (err, rows) => {
      if (err) {
        console.error(err);
        res.status(500).send("Internal Server Error");
        return;
      }

      // Convert the result set to CSV
      const csvStream = fastCsv.format({ headers: true });
      csvStream.pipe(res);
      rows.forEach((row) => csvStream.write(row));
      csvStream.end();
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

//  MANAGE CATEGORIES
const getCategory = (req, res, next) => {
  try {
    connection.query(
      `SELECT id as ID , category as Walker_Category,am_commission as AM_Commision,pm_commission as PM_Commission, day_commission 
        as Dedicated_Daycare_Commision ,double_commission as Doublewalk_Commission,triple_commission as Triplewalk_Commission,
        night_commission as Overnight_Commission from perference where is_Deleted = 0 ;
 `,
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
// Edit by id
// Update a category in the perference table
const updateCategory = (req, res, next) => {
  try {
    const {
      category,
      amCommission,
      pmCommission,
      dayCommission,
      doubleCommission,
      tripleCommission,
      nightCommission,
    } = req.body;
    const id = req.params.id; // get the id parameter from the request URL

    const query = `
      UPDATE perference SET
        category = ?,
        am_commission = ?,
        pm_commission = ?,
        day_commission = ?,
        double_commission = ?,
        triple_commission = ?,
        night_commission = ?
      WHERE id = ?
    `;

    connection.query(
      query,
      [
        category,
        amCommission,
        pmCommission,
        dayCommission,
        doubleCommission,
        tripleCommission,
        nightCommission,
        id,
      ],
      (error, results) => {
        if (error) {
          console.error(error);
          res.status(500).json({ message: "Error updating category" });
        } else {
          res.json({ message: "Category updated successfully" });
        }
      }
    );
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};
// insert into perference
const insertCategory = (req, res, next) => {
  try {
    const {
      category,
      amCommission,
      pmCommission,
      dayCommission,
      doubleCommission,
      tripleCommission,
      nightCommission,
    } = req.body;

    const query = `
      INSERT INTO perference (category, am_commission, pm_commission, day_commission, double_commission, triple_commission, night_commission)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;

    connection.query(
      query,
      [
        category,
        amCommission,
        pmCommission,
        dayCommission,
        doubleCommission,
        tripleCommission,
        nightCommission,
      ],
      (error, results) => {
        if (error) {
          console.error(error);
          res.status(500).json({ message: "Error inserting category" });
        } else {
          res.json({ message: "Category inserted successfully" });
        }
      }
    );
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};
// Delete by id
const deleteCategory = (req, res, next) => {
  try {
    const id = req.params.id;
    connection.query(
      'UPDATE perference SET is_Deleted = "1" WHERE id = ?',
      [id],
      (error, results, fields) => {
        if (error) {
          console.error(error);
          res.status(500).json({ message: "Error updating booking" });
          return;
        }

        res
          .status(200)
          .json({ message: "Booking marked as deleted successfully" });
      }
    );
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

const walkerCommission = (req, res, next) => {
  try {
    connection.query(
      `select wc.Walker_Id as ID, walker.name AS Walker_Name, walker.email AS Walker_Email, wc.commission_category as Walker_Band from walker_commission as wc inner join users as walker
      on wc.Walker_Id = walker.id where wc.is_deleted = 0 and walker.isDeleted = 0; `,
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

// get by id
const walkerComById = (req, res) => {
  try {
    const id = req.params.id;
    connection.query(
      `select wc.Walker_Id as ID, walker.name AS Walker_Name, walker.email AS Walker_Email, wc.commission_category as Walker_Band from walker_commission as wc inner join users as walker
      on wc.Walker_Id = walker.id where wc.is_deleted = 0 and Walker_Id = ${id} ; `,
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

// submit

const submitCommission = (req, res) => {
  const { Walker_Id, commission_category } = req.body;
  const insertQuery = `INSERT INTO walker_commission (Walker_Id, commission_category) VALUES (?, ?)`;

  // Use parameterized queries to prevent SQL injection
  connection.query(
    insertQuery,
    [Walker_Id, commission_category],
    async (error, results) => {
      if (error) {
        console.error(error);
        return res.status(500).json({ message: "Error submitting commission" });
      }

      try {
        const selectQuery = `SELECT id FROM perference WHERE category = ?`;
        const selectValues = [commission_category];
        const result3 = await queryPromise(selectQuery, selectValues);

        if (result3.length === 0) {
          return res.status(404).json({ message: "Category not found" });
        }

        const updateQuery = `UPDATE users SET walkerband = ? WHERE id = ?`;
        const updateValues = [result3[0].id, Walker_Id];
        await queryPromise(updateQuery, updateValues);

        res.json({ message: "Submitted successfully" });
      } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error processing commission" });
      }
    }
  );
};

// const submitCommission = (req, res) => {
//   try{
//   const { Walker_Id, commission_category } = req.body;
//   const query = `INSERT INTO walker_commission (Walker_Id, commission_category) VALUES (${Walker_Id},'${commission_category}')`;

//   connection.query(query, (error, results) => {
//     if (error) {
//       console.error(error);
//       res.status(500).json({ message: "Error submitting commission" });
//     } else {
//       res.json({ message: "Submitted successfully" });
//     }
//   });
// } catch (error) {
//   res.status(500).json({ message: error?.message });
// }
// };

// update walkerband AND submit
const updateCommission = (req, res) => {
  try {
    const Walker_Id = req.params.Walker_Id;
    const walkerband = req.body.walkerband;

    const query = `update walker_commission set commission_category = '${walkerband}' where Walker_Id = ${Walker_Id}  `;
    // console.log(query);
    connection.query(query, async (err, result) => {
      const selectQuery = `SELECT id FROM perference WHERE category = ?`;
      const selectValues = [walkerband];
      const result3 = await queryPromise(selectQuery, selectValues);

      if (result3.length === 0) {
        return res.status(404).json({ message: "Category not found" });
      }

      const updateQuery = `UPDATE users SET walkerband = ? WHERE id = ?`;
      const updateValues = [result3[0].id, Walker_Id];
      await queryPromise(updateQuery, updateValues);
      if (err) {
        console.error(err.message);
        return res
          .status(500)
          .send({ message: "Error updating user walkerband" });
      }
      if (result.affectedRows === 0) {
        return res
          .status(404)
          .send({ message: "User not found or userType is not dog-walker" });
      }
      return res.send({
        id: Walker_Id,
        walkerband,
        message: "User walkerband updated successfully",
      });
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// delete by id(make walkerband null)
const deleteCommision = async (req, res) => {
  const id = req.params.id;

  // Use parameterized queries to prevent SQL injection
  const updateWalkerCommissionQuery = `UPDATE walker_commission SET is_deleted = 1 WHERE Walker_Id = ?`;
  const updateUserQuery = `UPDATE users SET walkerband = NULL WHERE id = ?`;

  try {
    // Update the walker_commission table
    const result = await queryPromise(updateWalkerCommissionQuery, [id]);

    // Update the users table
    await queryPromise(updateUserQuery, [id]);

    if (result.affectedRows === 0) {
      return res
        .status(404)
        .send({ message: "User not found or userType is not dog-walker" });
    }

    return res.send({ message: "User walkerband deleted successfully" });
  } catch (error) {
    console.error(error.message);
    return res.status(500).json({ message: "Error processing request" });
  }
};
// const deleteCommision = (req, res, next) => {
//   try {
//   const id = req.params.id;
//   const query =
//     ` update walker_commission set is_deleted = 1 where Walker_Id = ${id}  `;
//     // console.log(query);
//   connection.query(query, (err, result) => {
//     if (err) {
//       console.error(err.message);
//       return res
//         .status(500)
//         .send({ message: "Error updating user walkerband" });
//     }
//     if (result.affectedRows === 0) {
//       return res
//         .status(404)
//         .send({ message: "User not found or userType is not dog-walker" });
//     }
//     return res.send({ message: "User walkerband deleted successfully" });
//   });
// } catch (error) {
//   res.status(500).json({ message: error?.message });
// }
// };

// Commission category
const category = (req, res, next) => {
  try {
    connection.query("SELECT category FROM `perference` ", (error, results) => {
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

const walkerusers = (req, res, next) => {
  try {
    connection.query(
      "SELECT id,CONCAT(name, ' (ID:', id, ')') AS walkers FROM users WHERE userType = 'dog-walker' AND client_status = 'active' and users.isDeleted = 0 order by name asc",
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

// ADD WALKER HOLIDAY
const insertHoliday = async (req, res) => {
  const { walker_id, start, end } = req.body;
  const query = `INSERT INTO walkers_holidays (walker_id, holiday_date) VALUES (?, ?)`;

  try {
    const dates = getDatesBetweenDates(new Date(start), new Date(end));
    const promises = dates.map((date) =>
      connection.query(query, [walker_id, date])
    );

    await Promise.all(promises);

    res
      .status(200)
      .json({ success: true, message: "Holidays inserted successfully" });
  } catch (error) {
    console.error("Error inserting holidays:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

function getDatesBetweenDates(startDate, endDate) {
  const dates = [];
  let currentDate = startDate;

  while (currentDate <= endDate) {
    dates.push(currentDate.toISOString().split("T")[0]);
    currentDate.setDate(currentDate.getDate() + 1);
  }

  return dates;
}

//  VIEW RECENT HOLIDAY REQUEST
const walkersRequest = (req, res, next) => {
  try {
    connection.query(
      `SELECT walkers_holidays.hol_id AS ID, walker.name AS Walker, walkers_holidays.holiday_date AS Holiday, walkers_holidays.created AS Created_On
        FROM walkers_holidays
        INNER JOIN users AS walker ON walkers_holidays.walker_id = walker.id
        WHERE walker.userType = 'dog-walker' and walkers_holidays.isDeleted = 0 order by walkers_holidays.hol_id
             `,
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
// and walkers_holidays.created >= '2023-11-27'
// delete marked request deleted
const markDeletedrequest = (req, res, next) => {
  try {
    const holIds = req.params.holIds.split(",");

    if (!Array.isArray(holIds)) {
      res
        .status(400)
        .send("Invalid input: holIds must be a comma-separated list of values");
      return;
    }

    const sql =
      'UPDATE walkers_holidays SET isDeleted = "1" WHERE hol_id IN (?)';
    connection.query(sql, [holIds], (error, results, fields) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error updating bookings" });
        return;
      }

      const numUpdated = results.affectedRows;
      res.status(200).json({
        message: `${numUpdated} booking(s) marked as deleted successfully`,
      });
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// Holiday calender
const holiday = (req, res, next) => {
  try {
    const date = req.params.date;
    let query = `SELECT walkers_holidays.hol_id AS ID, walker.name AS Walker, walkers_holidays.holiday_date AS Holiday, walkers_holidays.created AS Created_On
    FROM walkers_holidays
    INNER JOIN users AS walker ON walkers_holidays.walker_id = walker.id
    WHERE walker.userType = 'dog-walker' AND walkers_holidays.isDeleted = 0  AND walkers_holidays.holiday_date = '${date}'`;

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
// holiday calender get api
const holidayGet = (req, res) => {
  try {
    let query = `SELECT walkers_holidays.hol_id AS ID, walker.name AS Walker, walkers_holidays.holiday_date AS Holiday, walkers_holidays.created AS Created_On
  FROM walkers_holidays
  INNER JOIN users AS walker ON walkers_holidays.walker_id = walker.id
  WHERE walker.userType = 'dog-walker' AND walkers_holidays.isDeleted = 0`;

    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error fetching users" });
      } else {
        const updatedRes = results?.map((item) => {
          return {
            ...item,
            Holiday: moment(item.Holiday).format("YYYY-MM-DD"),
          };
        });

        res.json(updatedRes);
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// holiday calender count
const holidayCount = (req, res, next) => {
  try {
    const { date } = req.body;
    let query = `SELECT COUNT(*) as count
  FROM walkers_holidays
    INNER JOIN users AS walker ON walkers_holidays.walker_id = walker.id
    WHERE walker.userType = 'dog-walker' AND walkers_holidays.isDeleted = 0`;

    if (date) {
      query += ` AND walkers_holidays.holiday_date = '${date}'`;
    }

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

// delete by id and date
const holidayDel = (req, res) => {
  try {
    const date = req.params.date;
    const id = req.params.id;
    connection.query(
      `UPDATE walkers_holidays SET isDeleted = "1" WHERE hol_id IN (${id})and walkers_holidays.holiday_date = '${date}' `,
      (error, results) => {
        if (error) {
          console.error(error);
          res.status(500).json({ message: "Error fetching users" });
        } else {
          const row = results.affectedRows;
          res.json({ message: `${row} rows delted successfully` });
        }
      }
    );
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

const walkerById = (req, res) => {
  try {
    const { id } = req.params;
    connection.query(
      `select name, email, mobileNumber, whatsupNumber, thumbProfilePicture, profilePicture, address ,walker_login_status from users where id = ? and userType = 'dog-walker'`,
      [id],
      (error, results) => {
        if (error) {
          console.error(error);
          res.status(500).json({ message: "Error fetching user" });
        } else {
          if (results.length === 0) {
            res.status(404).json({ message: "User not found" });
          } else {
            res.json(results);
          }
        }
      }
    );
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// category by id
const getCategoryById = (req, res, next) => {
  try {
    const id = req.params.id;
    connection.query(
      `SELECT category as Walker_Category,am_commission as AM_Commision,pm_commission as PM_Commission, day_commission 
        as Dedicated_Daycare_Commision ,double_commission as Doublewalk_Commission,triple_commission as Triplewalk_Commission,
        night_commission as Overnight_Commission from perference where is_Deleted = 0 and id = ${id} ;
 `,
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

// revenue
// const walkerRevenue = (req, res) => {
//   try {
//    connection.query(
//      `SELECT
//      users.id,
//      users.name,
//      users.email,
//      DATE_FORMAT(booking_master.bookingStartDate, '%Y-%m-%d') AS bookingStartDate,
//      (SUM(booking_details.rate) - SUM(booking_details.subTotal)) AS commission,
//      SUM(booking_details.subTotal) AS revenue,
//      DATE_FORMAT(booking_master.bookingEndDate, '%Y-%m-%d') AS bookingEndDate
//  FROM
//      users
//  INNER JOIN owner_walker_mapping ON owner_walker_mapping.walkerId = users.id
//  INNER JOIN booking_master ON booking_master.bookingId = owner_walker_mapping.bookingId
//  INNER JOIN booking_details ON booking_details.bookingId = owner_walker_mapping.bookingId
//  WHERE
//      users.userType = 'dog-walker' AND booking_details.isDeleted = 0 AND booking_details.is_completed = 1
//  GROUP BY
//      users.id;`,
//      (error, results) => {
//        if (error) {
//          console.error(error);
//          res.status(500).json({ message: "Error fetching users" });
//        } else {
//          res.json(results);
//        }
//      }
//    );
//  } catch (error) {
//    res.status(500).json({ message: error?.message });
//  }
//  };

async function walker_commission(commissionId, subTotal, service) {
  try {
    const query = `SELECT * FROM perference WHERE id = ?`;
    const value = [commissionId];
    const data = await queryPromise(query, value);

    if (!data.length) return 0; // No commission data found

    const commissionRates = {
      1: "am_commission",
      2: "pm_commission",
      3: "double_commission",
      4: "night_commission",
      5: "day_commission",
      6: "triple_commission",
    };

    const commissionField = commissionRates[service];
    if (!commissionField) return 0;

    const commission = data[0][commissionField] || 0;
    const commissionValue = (commission * (subTotal || 0)) / 100;
    return commissionValue;
  } catch (error) {
    console.error("Error in walker_commission:", error.message);
    return 0;
  }
}

async function walkerRevenue(req, res, next) {
  try {
    const { walkerId, startDate, endDate } = req.body;

    const todayDate = moment().format("YYYY-MM-DD");

    let walkerQuery = `SELECT id, name, email, walkerband FROM users WHERE userType = 'dog-walker' AND walker_login_status = 'enabled'`;
    let walkerParams = [];

    if (walkerId) {
      walkerQuery += ` AND id = ?`;
      walkerParams.push(walkerId);
    }

    const walkers = await queryPromise(walkerQuery, walkerParams);

    if (!walkers.length) {
      return res.status(200).json({
        code: 200,
        status: false,
        message: "No walkers found",
      });
    }

    const walkerRevenues = await Promise.all(
      walkers.map(async (walker) => {
        // Construct the query based on whether walkerId is provided
        const query1 = `SELECT booking_master.bookingId, booking_details.serviceId, booking_details.booking_amt
                        FROM booking_master
                        JOIN owner_walker_mapping ON booking_master.bookingId = owner_walker_mapping.bookingId
                        JOIN booking_details ON booking_master.bookingId = booking_details.bookingId
                        WHERE owner_walker_mapping.walkerId = ? 
                          AND owner_walker_mapping.status = '1'
                          AND booking_details.isDeleted = 0 
                          AND booking_details.is_completed = 1 
                          AND booking_details.bookingDate BETWEEN ? AND ?`;
        const value1 = [walker.id, startDate, endDate];
        const bookings = await queryPromise(query1, value1);

        let totalRevenue = 0;

        if (bookings.length) {
          for (const booking of bookings) {
            const commissionId = walker.walkerband;
            const subTotal = booking.booking_amt;
            const serviceId = booking.serviceId;

            const commissionAmt = await walker_commission(
              commissionId,
              subTotal,
              serviceId
            );

            totalRevenue += subTotal - commissionAmt;
          }
        }

        // Only include walkers with non-zero revenue
        if (totalRevenue > 0) {
          return {
            id: walker.id,
            name: walker.name,
            email: walker.email,
            revenue: totalRevenue.toFixed(2),
          };
        }
        return null;
      })
    );

    // Filter out null results and send response
    const filteredRevenues = walkerRevenues.filter(
      (revenue) => revenue !== null
    );

    res.status(200).json({
      code: 200,
      status: true,
      walkerRevenues: filteredRevenues,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
}

// walker revenue by date
const walkerRevenueDate = (req, res) => {
  try {
    const { start, end } = req.body;
    const query = `
      SELECT
        users.id,
        users.name,
        users.email,
        DATE_FORMAT(booking_master.bookingStartDate, '%Y-%m-%d') AS bookingStartDate,
        (SUM(booking_details.rate) - SUM(booking_details.subTotal)) AS commission,
        SUM(booking_details.subTotal) AS revenue,
        DATE_FORMAT(booking_master.bookingEndDate, '%Y-%m-%d') AS bookingEndDate
      FROM
        users
      INNER JOIN owner_walker_mapping ON owner_walker_mapping.walkerId = users.id
      INNER JOIN booking_master ON booking_master.bookingId = owner_walker_mapping.bookingId
      INNER JOIN booking_details ON booking_details.bookingId = owner_walker_mapping.bookingId
      WHERE
        users.userType = 'dog-walker' AND
        booking_details.isDeleted = 0 AND
        booking_details.is_completed = 1 AND
        bookingStartDate >= '${start}' AND
        bookingStartDate <= '${end}' AND
        bookingEndDate >= '${start}' AND
        bookingEndDate <= '${end}'
      GROUP BY
        users.id;`;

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

module.exports = {
  walkers,
  getWalkerById,
  dltWalkerDetls,
  updateWalker,
  insertWalker,
  pdf,
  getCategory,
  updateCategory,
  insertCategory,
  deleteCategory,
  walkerCommission,
  updateCommission,
  deleteCommision,
  category,
  walkerusers,
  // walker holidays
  insertHoliday,
  walkersRequest,
  markDeletedrequest,
  submitCommission,
  holiday,
  holidayDel,
  walkerById,
  getCategoryById,
  walkerComById,

  walkerRevenue,
  walkerRevenueDate,
  holidayCount,
  holidayGet,
};
