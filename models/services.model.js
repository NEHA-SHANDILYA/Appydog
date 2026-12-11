const mysql = require('mysql');
const {queryPromise} = require('../utils/helper/queryExec')
const bcrypt = require("bcryptjs");
const connection = require('../config/connection');
const { log } = require('winston');

const allServices = (req, res, next) => {
  try {
    connection.query("SELECT serviceId as ID, serviceName as Name,rate as Rate, colorCode as Color_Code,discountOwner,discount_type,serviceDescription as Description FROM service_master where isDeleted = 0;", (error, results) => {
        if (error) {
            console.error(error);
            res.status(500).json({message:'Error fetching users'});
        } else {
            res.json(results);
        }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
}

// get by id
const servicesById = (req, res) => {
  try {
  const id = req.params.id;
  connection.query(`SELECT serviceId as ID, serviceName as Name,rate as Rate, colorCode as Color_Code,discountOwner,discount_type,serviceDescription as Description FROM service_master where isDeleted = 0 and serviceId = ${id};`, (error, results) => {
      if (error) {
          console.error(error);
          res.status(500).json({message:'Error fetching users'});
      } else {
          res.json(results);
      }
  });
} catch (error) {
  res.status(500).json({ message: error?.message });
}
}

// insert
const insertService = (req, res, next) => {
  try {
    const {
        serviceName,serviceSlug,serviceDescription,rate,colorCode,discountOwner,discount_type,serviceStartTime,serviceEndTime,
        serviceImage,serviceStatus,createdOn,sort_order
      } = req.body;
    
      const sql =
        'INSERT INTO service_master (serviceName,serviceSlug,serviceDescription,rate,colorCode,discountOwner,discount_type,serviceStartTime,serviceEndTime,serviceImage,serviceStatus,createdOn,sort_order)  VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)';
      const values = [
          serviceName,serviceSlug,serviceDescription,rate,colorCode,discountOwner,discount_type,serviceStartTime,serviceEndTime,
        serviceImage,serviceStatus,createdOn,sort_order
      ];
    connection.query(sql, values, (error, results) => {
        if (error) {
            console.error('Error inserting data:', error);
            return res.status(500).json({ message: 'Error inserting data' });
          }
      
          res.json({
            message: 'Data inserted successfully',
            serviceId: results.insertId
          });
        });
      } catch (error) {
        res.status(500).json({ message: error?.message });
      }
      };
      

    //   Delete by id
    const deleteService = (req, res, next) => {
      try {
        const serviceId = req.params.serviceId;
        connection.query('UPDATE service_master SET isDeleted = "1" WHERE serviceId = ?', [serviceId], (error, results, fields) => {
             if (error) {
               console.error(error);
               res.status(500).json({message:'Error updating booking'});
               return;
             }
       
             res.status(200).json({message:'Booking marked as deleted successfully'});
           });
          } catch (error) {
            res.status(500).json({ message: error?.message });
          }
         };
  
// Update by id
const updateServiceById = (req, res) => {
  try {
    const serviceId = req.params.serviceId;
    const {
      serviceName,serviceSlug,serviceDescription,rate,colorCode,discountOwner,discount_type} = req.body;
  
    const sql =
      'UPDATE service_master SET serviceName=?,serviceSlug=?,serviceDescription=?,rate=?,colorCode=?,discountOwner=?,discount_type=? where serviceId = ?';
    const values = [
      serviceName,serviceSlug,serviceDescription,rate,colorCode,discountOwner,discount_type,serviceId];
  
    connection.query(sql, values, (error, results) => {
      if (error) {
        console.error('Error updating data:', error);
        return res.status(500).json({ message: 'Error updating data' });
      }
  
      res.json({
        message: `Data updated successfully for serviceId: ${serviceId}`,
        serviceId: serviceId
      });
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
  };
  
// admin login
const adminLogin = async (req, res) => {
  try {
    const { name, password } = req.body;
    const query = `select * from admins where username = ?`;
    const values = [name];
    const queryRes = await queryPromise(query, values);

    if (queryRes?.length > 0) {
      const { password: hashedPassword } = queryRes[0];

      const match = await bcrypt.compare(password, hashedPassword);

      if (match) {
        res.status(200).json({
          code: 200,
          code_status: 200,
          status: true,
          message: "Login successful",
        });
      } else {
        res.status(400).json({
          code: 400,
          code_status: 400,
          status: false,
          message: "Invalid password",
        });
      }
    } else {
      res.status(400).json({
        code: 400,
        code_status: 400,
        status: false,
        message: "Invalid credentials",
      });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({
      code: 500,
      code_status: 500,
      status: false,
      message: "Internal Server Error",
    });
  }
};

// edit credentials

const adminEditProfile = async (req, res) => {
  try {
    const { name, password, email } = req.body;
    
    // Hash the password
    const hashedPassword = await bcrypt.hash(password, 10);
    
    const query = `UPDATE admins SET username = ?, password = ?, email = ?`;
    const values = [name, hashedPassword, email];
    const queryRes = await queryPromise(query, values);

    // Send response
    res.status(200).json({
      code: 200,
      code_status: 200,
      status: true,
      message: "Profile updated successfully",
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      code: 500,
      code_status: 500,
      status: false,
      message: "Internal Server Error",
    });
  }
};

// get api
const adminProfile = async (req, res) => {
  try{
  connection.query("SELECT * from admins", (error, results) => {
    if (error) {
        console.error(error);
        res.status(500).json({message:'Error fetching users'});
    } else {
        res.json(results);
    }
});
} catch (error) {
res.status(500).json({ message: error?.message });
}
}



module.exports = {
    allServices,
    servicesById,
    insertService,
    deleteService,
    updateServiceById,
    adminLogin,
    adminEditProfile,
    adminProfile
    

}