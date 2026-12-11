const mysql = require("mysql");
const { queryPromise } = require("../utils/helper/queryExec");

const connection = require("../config/connection");
const { log } = require("winston");

const owners = (req, res, next) => {
  try {
    const query = `  select users.id as ID ,users.profilePicture as OwnerImage,users.name as OwnerName, users.email as Email,users.mobileNumber as Mob, users.address as address,
  dogs.dogPic as DogImg,dogs.id as DogId,dogs.dogName as DogName, dogs.age as DogAge,
  users.client_status AS Status from users
  inner join dogs on dogs.dogOwnerId = users.id
 WHERE users.userType = 'dog-owner' 
  and users.isDeleted = 0 and dogs.isDeleted = 0 and dogs.is_dead = 0  `;
    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error fetching users" });
      } else {
        const ownersMap = new Map();

        results.forEach((item) => {
          const ownerID = item.ID;

          if (!ownersMap.has(ownerID)) {
            ownersMap.set(ownerID, {
              ID: ownerID,
              OwnerDetails: {
                OwnerImage: item.OwnerImage,
                OwnerName: item.OwnerName,
                Email: item.Email,
                Mob: item.Mob,
                address: item.address,
                Status: item.Status,
              },
              DogDetails: [],
            });
          }

          ownersMap.get(ownerID).DogDetails.push({
            DogImg: item.DogImg,
            DogId: item.DogId,
            DogName: item.DogName,
            DogAge: item.DogAge,
          });
        });

        const modifiedData = Array.from(ownersMap.values());
        res.json(modifiedData);
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// Get by id
const ownersById = (req, res, next) => {
  try {
    const id = req.params.id;
    const query = `select users.id as ID ,users.profilePicture as OwnerImage,users.name as OwnerName, users.email as Email,users.mobileNumber as Mob, users.address as address,
  dogs.dogPic as DogImg,dogs.id as DogId,dogs.dogName as DogName, dogs.age as DogAge,
  users.client_status AS Status from users
  inner join dogs on dogs.dogOwnerId = users.id
 WHERE users.userType = 'dog-owner' and users.id in (${id}) 
  and users.isDeleted = 0 and dogs.isDeleted = 0 and dogs.is_dead = 0 `;
    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error fetching users" });
      } else {
        const ownersMap = new Map();

        results.forEach((item) => {
          const ownerID = item.ID;

          if (!ownersMap.has(ownerID)) {
            ownersMap.set(ownerID, {
              ID: ownerID,
              OwnerDetails: {
                OwnerImage: item.OwnerImage,
                OwnerName: item.OwnerName,
                Email: item.Email,
                Mob: item.Mob,
                address: item.address,
                Status: item.Status,
              },
              DogDetails: [],
            });
          }

          ownersMap.get(ownerID).DogDetails.push({
            DogImg: item.DogImg,
            DogId: item.DogId,
            DogName: item.DogName,
            DogAge: item.DogAge,
          });
        });

        const modifiedData = Array.from(ownersMap.values());
        res.json(modifiedData);
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};
// Delete by id
// const deleteDetails = (req, res, next) => {
//   try {
//     const id = req.params.id;
//     connection.query(
//       `UPDATE users SET isDeleted = "1" WHERE id = ? and userType = 'dog-owner'`,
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

const deleteDetails = async (req, res, next) => {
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

    res.status(200).json({ message: "Owner marked as deleted successfully" });
  } catch (error) {
    await queryPromise("ROLLBACK");
    console.error(error);
    res
      .status(500)
      .json({ code: 500, status: false, message: "Error processing request" });
  }
};

// Update Owner by id
const updateOwner = async (req, res, next) => {
  try {
    const ID = req.params.ownerId;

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
      client_status,
    } = req.body;
    const address = [address_line1, address_line2, posttown, country, postcode]
      .filter(Boolean)
      .join(", ");
    const sql = `UPDATE users SET name=?, email=?, mobileNumber=?, whatsupNumber=?, thumbProfilePicture=?, profilePicture=?,address = '${address}', address_line1=?, address_line2=?, posttown=?, country=?, postcode=?, client_status=? WHERE ID=? and userType = 'dog-owner'`;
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
      client_status,
      ID,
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

// insert(Add Owner)
const insertOwner = async (req, res) => {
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
      client_status,
      userType,
      dogInsert,
    } = req.body;

    // Check if dogInsert is provided and is an array
    if (dogInsert && !Array.isArray(dogInsert)) {
      return res.status(400).json({ message: "Invalid dogInsert format" });
    }

    const query = `select count(*) as count from users where email = ?`;
    const val = [email];
    const queryRes = await queryPromise(query, val);
    if (queryRes[0]?.count > 0) {
      res.status(500).json({ message: `Email-${email} already exists` });
    } else {
      connection.beginTransaction((transactionError) => {
        if (transactionError) {
          console.error(transactionError);
          return res.status(500).json({ message: "Transaction error" });
        }
        const address = [
          address_line1,
          address_line2,
          posttown,
          country,
          postcode,
        ]
          .filter(Boolean)
          .join(", ");
        const userInsertQuery =
          "INSERT INTO users (name, email, mobileNumber, whatsupNumber, thumbProfilePicture, profilePicture,address, address_line1, address_line2,  posttown, country, postcode,  client_status,userType)  VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)";

        const userInsertValues = [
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
          client_status,
          userType,
        ];

        connection.query(
          userInsertQuery,
          userInsertValues,
          (userInsertError, userInsertResults) => {
            if (userInsertError) {
              console.error("Error inserting user data:", userInsertError);
              connection.rollback(() => {
                res.status(500).json({ message: "Error inserting user data" });
              });
            } else {
              const userId = userInsertResults.insertId;

              if (dogInsert && dogInsert.length > 0) {
                const dogInsertQuery = `INSERT INTO dogs (dogName, dogOwnerId, dogPic, breed, size, gender, age) VALUES (?, ?, ?, ?, ?, ?, ?)`;

                let successfulDogInserts = 0;

                dogInsert.forEach((dog, index) => {
                  const { dogName, dogPic, breed, size, gender, age } = dog;

                  connection.query(
                    dogInsertQuery,
                    [dogName, userId, dogPic, breed, size, gender, age],
                    (dogInsertError, dogInsertResults) => {
                      if (dogInsertError) {
                        console.error(
                          "Error inserting dog data:",
                          dogInsertError
                        );
                        connection.rollback(() => {
                          res
                            .status(500)
                            .json({ message: "Error inserting dog data" });
                        });
                      } else {
                        successfulDogInserts++;

                        if (successfulDogInserts === dogInsert.length) {
                          connection.commit((commitError) => {
                            if (commitError) {
                              console.error(commitError);
                              connection.rollback(() => {
                                res.status(500).json({
                                  message: "Error committing transaction",
                                });
                              });
                            } else {
                              res.json({
                                message:
                                  "User and dog records inserted successfully",
                                userId: userId,
                              });
                            }
                          });
                        }
                      }
                    }
                  );
                });
              } else {
                // If no dog details provided, commit the transaction
                connection.commit((commitError) => {
                  if (commitError) {
                    console.error(commitError);
                    connection.rollback(() => {
                      res
                        .status(500)
                        .json({ message: "Error committing transaction" });
                    });
                  } else {
                    res.json({
                      message: "User record inserted successfully",
                      userId: userId,
                    });
                  }
                });
              }
            }
          }
        );
      });
    }
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: error?.message || "Internal Server Error" });
  }
};

// insert dogs
const insertDog = (req, res) => {
  try {
    const dogs = req.body;

    if (!Array.isArray(dogs)) {
      return res.status(400).json({ message: "Invalid payload format" });
    }

    const query = `INSERT INTO dogs (dogName, dogOwnerId, dogPic, breed, size, gender, age) VALUES (?, ?, ?, ?, ?, ?, ?)`;

    connection.beginTransaction((transactionError) => {
      if (transactionError) {
        console.error(transactionError);
        return res.status(500).json({ message: "Transaction error" });
      }

      let successfulInserts = 0;

      dogs.forEach((dog, index) => {
        const { dogName, dogOwnerId, dogPic, breed, size, gender, age } = dog;

        connection.query(
          query,
          [dogName, dogOwnerId, dogPic, breed, size, gender, age],
          (error, results) => {
            if (error) {
              console.error(error);
              connection.rollback(() => {
                res.status(500).json({ message: "Error inserting" });
              });
            } else {
              successfulInserts++;

              if (successfulInserts === dogs.length) {
                connection.commit((commitError) => {
                  if (commitError) {
                    console.error(commitError);
                    connection.rollback(() => {
                      res
                        .status(500)
                        .json({ message: "Error committing transaction" });
                    });
                  } else {
                    res.json({ message: "All records inserted successfully" });
                  }
                });
              }
            }
          }
        );
      });
    });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: error?.message || "Internal Server Error" });
  }
};

// UPDATE DOG INFO
const updateDogInfo = async (req, res, next) => {
  try {
    const { dogOwnerId, id } = req.params;

    const { dogName, dogPic, age } = req.body;

    const sql =
      "UPDATE dogs SET dogName=?, dogPic=?, age=? WHERE dogOwnerId=? AND id=?";
    const values = [dogName, dogPic, age, dogOwnerId, id];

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

// delete dog details
const deleteDogDetails = (req, res, next) => {
  try {
    const dogOwnerId = req.params.dogOwnerId;
    const id = req.params.id;

    connection.query(
      'UPDATE dogs SET isDeleted = "1" WHERE dogOwnerId = ? AND id = ?',
      [dogOwnerId, id],
      (error, results, fields) => {
        if (error) {
          console.error(error);
          res.status(500).json({ message: "Error updating dog details" });
          return;
        }

        res
          .status(200)
          .json({ message: "Dog details marked as deleted successfully" });
      }
    );
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// edit and view

const ownerById = (req, res) => {
  try {
    const { id } = req.params;
    connection.query(
      `select name, email, mobileNumber, whatsupNumber, thumbProfilePicture, profilePicture, address_line1, address_line2,  posttown, country, postcode,  client_status from users where id = ?`,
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

// walker calender
const walkerCalender = (req, res) => {
  try {
    const id = req.params.id;
    const { bookingDate, serviceName } = req.body;
    let query = `SELECT  booking_details.uniqueId,ownerinfo.name AS Owner, doginfo.dogName, booking_details.serviceName,booking_details.bookingDate, walkerinfo.name as Walker
  FROM booking_details INNER JOIN booking_master ON booking_master.bookingId= booking_details.bookingId INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
  INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id INNER JOIN dogs as doginfo  
  ON booking_details.dogsid = doginfo.id LEFT JOIN (SELECT id, GROUP_CONCAT(dogName) as dogsname FROM dogs GROUP BY id) AS subquery ON subquery.id = booking_details.dogsid where walkerinfo.id = ${id}
  and walkerinfo.client_status = 'active' and walkerinfo.isDeleted = 0 and booking_details.isDeleted = "0" AND booking_details.is_completed = "0" 
  and ownerinfo.isDeleted = 0     `;

    if (bookingDate && bookingDate.length > 0) {
      query += `and booking_details.bookingDate='${bookingDate}'`;
    }
    if (serviceName && serviceName.length > 0) {
      query += ` and booking_details.serviceName = '${serviceName}'`;
    }
    connection.query(query, (err, results) => {
      if (err) {
        console.error("Error executing SQL query: ", err);
        res.status(500).json({ message: "Error executing SQL query" });
        return;
      }
      // console.log("results", results);
      res.json(results);
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// walker calender for all
const walkerCalenders = (req, res) => {
  try {
    const { bookingDate, serviceName } = req.body;
    let query = `SELECT  booking_details.uniqueId,ownerinfo.name AS Owner, doginfo.dogName, booking_details.serviceName,booking_details.bookingDate, walkerinfo.name as Walker
  FROM booking_details INNER JOIN booking_master ON booking_master.bookingId= booking_details.bookingId INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
  INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id INNER JOIN dogs as doginfo  
  ON booking_details.dogsid = doginfo.id LEFT JOIN (SELECT id, GROUP_CONCAT(dogName) as dogsname FROM dogs GROUP BY id) AS subquery ON subquery.id = booking_details.dogsid where  walkerinfo.client_status = 'active' and walkerinfo.isDeleted = 0 and booking_details.isDeleted = "0" AND booking_details.is_completed = "0" 
  and ownerinfo.isDeleted = 0     `;

    if (bookingDate && bookingDate.length > 0) {
      query += `and booking_details.bookingDate='${bookingDate}'`;
    }
    if (serviceName && serviceName.length > 0) {
      query += ` and booking_details.serviceName = '${serviceName}'`;
    }
    connection.query(query, (err, results) => {
      if (err) {
        console.error("Error executing SQL query: ", err);
        res.status(500).json({ message: "Error executing SQL query" });
        return;
      }
      // console.log("results", results);
      res.json(results);
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// walker calender all get
const walkCal = (req, res) => {
  try {
    const query = `SELECT  booking_details.uniqueId,ownerinfo.name AS Owner, doginfo.dogName, booking_details.serviceName,  DATE_FORMAT(booking_details.bookingDate, '%Y-%m-%d') AS bookingDate, walkerinfo.name as Walker,service_master.colorCode
  FROM booking_details INNER JOIN booking_master ON booking_master.bookingId= booking_details.bookingId INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
  INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id
  inner join service_master on service_master.serviceName = booking_details.serviceName
  INNER JOIN dogs as doginfo  
  ON booking_details.dogsid = doginfo.id LEFT JOIN (SELECT id, GROUP_CONCAT(dogName) as dogsname FROM dogs GROUP BY id) AS subquery ON subquery.id = booking_details.dogsid where  walkerinfo.client_status = 'active' 
  and walkerinfo.isDeleted = 0 and booking_details.isDeleted = "0" AND booking_details.is_completed = "0" 
  and ownerinfo.isDeleted = 0  `;
    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error fetching user" });
      } else {
        if (results.length === 0) {
          res.status(200).json({ message: "User not found" });
        } else {
          res.json(results);
        }
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// walker get by date
const walkCalDate = (req, res) => {
  try {
    const bookingDate = req.params.bookingDate;
    const query = `SELECT  booking_details.uniqueId,ownerinfo.name AS Owner, doginfo.dogName, booking_details.serviceName,booking_details.bookingDate, walkerinfo.name as Walker,service_master.colorCode
  FROM booking_details INNER JOIN booking_master ON booking_master.bookingId= booking_details.bookingId INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
  INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id
  inner join service_master on service_master.serviceName = booking_details.serviceName
  INNER JOIN dogs as doginfo  
  ON booking_details.dogsid = doginfo.id LEFT JOIN (SELECT id, GROUP_CONCAT(dogName) as dogsname FROM dogs GROUP BY id) AS subquery ON subquery.id = booking_details.dogsid where  walkerinfo.client_status = 'active' 
  and walkerinfo.isDeleted = 0 and booking_details.isDeleted = "0" AND booking_details.is_completed = "0" 
  and ownerinfo.isDeleted = 0 and  booking_details.bookingDate='${bookingDate}' `;
    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error fetching user" });
      } else {
        if (results.length === 0) {
          res.status(200).json({ message: "User not found" });
        } else {
          res.json(results);
        }
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};
// owner cal
const ownCal = (req, res) => {
  try {
    const query = `  SELECT  booking_details.uniqueId,ownerinfo.name AS Owner, doginfo.dogName, booking_details.serviceName,DATE_FORMAT(booking_details.bookingDate, '%Y-%m-%d') AS bookingDate, walkerinfo.name as Walker,service_master.colorCode
  FROM booking_details INNER JOIN booking_master ON booking_master.bookingId= booking_details.bookingId INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
  INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id 
    inner join service_master on service_master.serviceName = booking_details.serviceName
  INNER JOIN dogs as doginfo  
  ON booking_details.dogsid = doginfo.id LEFT JOIN (SELECT id, GROUP_CONCAT(dogName) as dogsname FROM dogs GROUP BY id) AS subquery ON subquery.id = booking_details.dogsid where  ownerinfo.client_status = 'active' and walkerinfo.isDeleted = 0 and booking_details.isDeleted = "0" AND booking_details.is_completed = "0" 
  and ownerinfo.isDeleted = 0   `;
    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error fetching user" });
      } else {
        if (results.length === 0) {
          res.status(200).json({ message: "User not found" });
        } else {
          res.json(results);
        }
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// owner get b date
const ownCalDate = (req, res) => {
  try {
    const bookingDate = req.params.bookingDate;
    const query = `  SELECT  booking_details.uniqueId,ownerinfo.name AS Owner, doginfo.dogName, booking_details.serviceName,booking_details.bookingDate, walkerinfo.name as Walker,service_master.colorCode
  FROM booking_details INNER JOIN booking_master ON booking_master.bookingId= booking_details.bookingId INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
  INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id 
    inner join service_master on service_master.serviceName = booking_details.serviceName
  INNER JOIN dogs as doginfo  
  ON booking_details.dogsid = doginfo.id LEFT JOIN (SELECT id, GROUP_CONCAT(dogName) as dogsname FROM dogs GROUP BY id) AS subquery ON subquery.id = booking_details.dogsid where  ownerinfo.client_status = 'active' and walkerinfo.isDeleted = 0 and booking_details.isDeleted = "0" AND booking_details.is_completed = "0" 
  and ownerinfo.isDeleted = 0 and booking_details.bookingDate='${bookingDate}'  `;
    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error fetching user" });
      } else {
        if (results.length === 0) {
          res.status(200).json({ message: "User not found" });
        } else {
          res.json(results);
        }
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// owner calender
const ownerCalender = (req, res) => {
  try {
    const id = req.params.id;
    const { bookingDate, serviceName } = req.body;
    let query = `SELECT  booking_details.uniqueId,ownerinfo.name AS Owner, doginfo.dogName, booking_details.serviceName,booking_details.bookingDate, walkerinfo.name as Walker
  FROM booking_details INNER JOIN booking_master ON booking_master.bookingId= booking_details.bookingId INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
  INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id INNER JOIN dogs as doginfo  
  ON booking_details.dogsid = doginfo.id LEFT JOIN (SELECT id, GROUP_CONCAT(dogName) as dogsname FROM dogs GROUP BY id) AS subquery ON subquery.id = booking_details.dogsid where ownerinfo.id = ${id}
  and ownerinfo.client_status = 'active' and walkerinfo.isDeleted = 0 and booking_details.isDeleted = "0" AND booking_details.is_completed = "0" 
  and ownerinfo.isDeleted = 0     `;

    if (bookingDate && bookingDate.length > 0) {
      query += `and booking_details.bookingDate='${bookingDate}'`;
    }
    if (serviceName && serviceName.length > 0) {
      query += ` and booking_details.serviceName = '${serviceName}'`;
    }
    connection.query(query, (err, results) => {
      if (err) {
        console.error("Error executing SQL query: ", err);
        res.status(500).json({ message: "Error executing SQL query" });
        return;
      }
      // console.log("results", results);
      res.json(results);
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// owner calender for all
const ownerCalenders = (req, res) => {
  try {
    const { bookingDate, serviceName } = req.body;
    let query = `SELECT  booking_details.uniqueId,ownerinfo.name AS Owner, doginfo.dogName, booking_details.serviceName,booking_details.bookingDate, walkerinfo.name as Walker
  FROM booking_details INNER JOIN booking_master ON booking_master.bookingId= booking_details.bookingId INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
  INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id INNER JOIN dogs as doginfo  
  ON booking_details.dogsid = doginfo.id LEFT JOIN (SELECT id, GROUP_CONCAT(dogName) as dogsname FROM dogs GROUP BY id) AS subquery ON subquery.id = booking_details.dogsid where  ownerinfo.client_status = 'active' and walkerinfo.isDeleted = 0 and booking_details.isDeleted = "0" AND booking_details.is_completed = "0" 
  and ownerinfo.isDeleted = 0     `;

    if (bookingDate && bookingDate.length > 0) {
      query += `and booking_details.bookingDate='${bookingDate}'`;
    }
    if (serviceName && serviceName.length > 0) {
      query += ` and booking_details.serviceName = '${serviceName}'`;
    }
    connection.query(query, (err, results) => {
      if (err) {
        console.error("Error executing SQL query: ", err);
        res.status(500).json({ message: "Error executing SQL query" });
        return;
      }
      // console.log("results", results);
      res.json(results);
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

module.exports = {
  owners,
  ownersById,
  deleteDetails,
  updateOwner,
  insertOwner,
  insertDog,
  updateDogInfo,
  deleteDogDetails,
  ownerById,
  walkerCalender,

  walkerCalenders,
  ownerCalender,
  ownerCalenders,

  walkCal,
  ownCal,
  walkCalDate,
  ownCalDate,
};
