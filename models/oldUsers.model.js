const mysql = require("mysql");
const { queryPromise } = require("../utils/helper/queryExec");
const connection = require("../config/connection");

const oldUsers = (req, res, next) => {
  try {
    connection.query(
      'SELECT old.userID,users.name,old.lastRequestDate_old,users.userType FROM migration_old_app_users as old inner join users on users.id = old.userID;',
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

  const oldUsersById = (req, res, next) => {
    const id = req.params.id
    const query =  `SELECT id,name,email,mobileNumber,whatsupNumber,address from users where id = ${id};`
    connection.query(
     query,
      (error, results) => {
        if (error) {
          console.error(error);
          res.status(500).json({ message: "Error fetching users" });
        } else {
          res.json(results);
        }
      }
    );
  };
  
  
  // get dog api
  const getDog = (req, res, next) => {
    const id = req.params.id
    const query = `select id, dogName, dogPic, age from dogs where dogOwnerId = ${id} and age is not null and isDeleted = 0;`
    connection.query(
     query,
      (error, results) => {
        if (error) {
          console.error(error);
          res.status(500).json({ message: "Error fetching users" });
        } else {
          res.json(results);
        }
      }
    );
  };

  // delete dog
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

//   update address
const updateAddr = (req, res, next) => {
  try{
    const id = req.params.id
    const query =  `UPDATE users
    SET address = CONCAT(
        COALESCE(address_line1, ''),
        CASE WHEN address_line1 IS NOT NULL AND address_line2 IS NOT NULL THEN ',' ELSE '' END,
        COALESCE(address_line2, '')
    )
    WHERE address IS NULL;`
    connection.query(
     query,
      (error, results) => {
        
        if (error) {
          console.error(error);
          res.status(500).json({ message: "Error fetching users" });
        } else {
            const rows = results.affectedRows;
          res.json({ message: `${rows} rows updated`});
        }
      }
    );
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
  };

  // get deviceToken
  const deviceToken = (req, res, next) => {
    try{
      const id = req.params.id
      const query =  ` select id,name,userType,deviceToken from users where  isDeleted = 0 and client_status = 'active'`
      connection.query(
       query,
        (error, results) => {
          
          if (error) {
            console.error(error);
            res.status(500).json({ message: "Error fetching users" });
          } else {
              const rows = results.affectedRows;
            res.json(results);
          }
        }
      );
    } catch (error) {
      res.status(500).json({ message: error?.message });
    }
    };


  // try
  const oldbyID = async (req, res, next) => {
    try {
      const userID = req.params.userID;
      const userType = req.params.userType;
      let query, values;
  
      if (userType === 'dog-walker') {
        query = `SELECT id, name, email, mobileNumber, whatsupNumber, address FROM users WHERE id = ?;`;
        values = [userID];
      } else if (userType === 'dog-owner') {
        query = `
          SELECT users.id, name, email, mobileNumber, whatsupNumber, address,
                 dogs.dogPic as DogImg, dogs.id as DogId, dogs.dogName as DogName, dogs.age as DogAge
          FROM users
          LEFT JOIN dogs ON dogs.dogOwnerId = users.id AND dogs.isDeleted = 0  and dogs.is_dead = 0
          WHERE users.id = ?;
        `;
        values = [userID];
      } else {
        // Handle unsupported userType
        res.status(400).json({ message: "Unsupported userType" });
        return;
      }
  
      const results = await queryPromise(query, values);
  
      if (results.error) {
        console.error(results.error);
        res.status(500).json({ message: "Error fetching users" });
      } else {
        // Prepare response structure
        let responseData;
  
        if (results.length > 0) {
          if (userType === 'dog-walker') {
            responseData = {
              OwnerDetails: {
                userID: results[0].id,
                name: results[0].name,
                email: results[0].email,
                mobileNumber: results[0].mobileNumber,
                whatsupNumber: results[0].whatsupNumber,
                address: results[0].address,
              },
            };
          } else if (userType === 'dog-owner') {
            const ownerDetails = {
              userID: results[0].id,
              name: results[0].name,
              email: results[0].email,
              mobileNumber: results[0].mobileNumber,
              whatsupNumber: results[0].whatsupNumber,
              address: results[0].address,
            };
  
            // Only include DogDetails if there are dog details
            if (results[0].DogId !== null) {
              ownerDetails.DogDetails = results.map(dog => ({
                DogId: dog.DogId,
                DogImg: dog.DogImg,
                DogName: dog.DogName,
                DogAge: dog.DogAge,
              }));
            }
  
            responseData = {
              OwnerDetails: ownerDetails,
            };
          }
        } else {
          // No results found for the given userID
          responseData = {
            OwnerDetails: {
              userID: userID,
            },
          };
        }
  
        res.json(responseData);
      }
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: error?.message });
    }
  };
  
  module.exports = {
    oldUsers,
    oldUsersById,
    updateAddr,
    deviceToken,
    getDog,
    deleteDogDetails,

    oldbyID
  }