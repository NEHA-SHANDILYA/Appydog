const query = require('../db/db-connection');
const { multipleColumnSet } = require('../utils/common.utils');
const { multipleColumnSet1 } = require('../utils/common.utils');

const Role = require('../utils/userRoles.utils');
class UserModel {
    tableName = 'user';
        find = async (params = {}) => {
            console.log("params"+JSON.stringify(params))
            let sql = `SELECT * FROM ${this.tableName}  order by Id desc`;
            let sql1 = `SELECT * FROM ${this.tableName} `;
    
            if (!Object.keys(params).length) {
                return await query(sql);
            }
    
            const { columnSet, values } = multipleColumnSet1(params)
            console.log(columnSet,values);
            sql1 += ` WHERE ${columnSet} order by Id desc` ;
    
            return await query(sql1, [...values]);
        }
    findOne = async (params) => {
        const { columnSet, values } = multipleColumnSet(params)
        const sql = `SELECT * FROM grandview.${this.tableName}
        WHERE ${columnSet}`;

        const result = await query(sql, [...values]);
        // return back the first row (user)
        return result[0];
    }

    // create = async ({ username, password, first_name, last_name, email, role = Role.SuperUser, age = 0 }) => {
    //     const sql = `INSERT INTO ${this.tableName}
    //     (username, password, first_name, last_name, email, role, age) VALUES (?,?,?,?,?,?,?)`;

    //     const result = await query(sql, [username, password, first_name, last_name, email, role, age]);
    //     const affectedRows = result ? result.affectedRows : 0;

    //     return affectedRows;
    // }
    create = async ({ FirstName, MiddleName, LastName, Password, DateOfBirth, RoleId, RoleName, DateOfJoining, EmailId, CountryCode, MobileNumber, LicenseNumber, IsVerified, City, State, Country, Address1, Address2, PinCode, ReferralCode, ProfilePicPath, IsActive, ManagerId,SignupTypeDirect }) => {
        const sql = 'CALL insert_user(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)';
        const result = await query(sql, [FirstName, MiddleName, LastName, Password, DateOfBirth, RoleId, RoleName, DateOfJoining, EmailId, CountryCode, MobileNumber, LicenseNumber, IsVerified, City, State, Country, Address1, Address2, PinCode, ReferralCode, ProfilePicPath, IsActive, ManagerId,SignupTypeDirect]);
      
        return result[0][0];
    }
    getUserTree = async (id ) => {
        console.log(id);
        const sql = 'CALL user_tree(?)';
        const   result = await query(sql, [id]);
       console.log(result[0])
         
        return result[0];
    }
    getallaudittrail= async () => 
    {
    const sql = 'select * from sys_logs_custom';
  

 

    var result;
    try {
         result = await query(sql);
         
    }
    catch (e) {

        console.log("in error")
        var result1 = {
            "IsSuccess": 0,
            "ReturnMesssage": e
        }
        return result1
    }

    var result1 = {
        "IsSuccess": 1,
        "data": result
    }
    console.log(result1)


    return result1

}
    useraudittrail= async (id) => 
    {console.log(id);
    const sql = 'CALL audit_trail_users(?)';
  

 

    var result;
    try {
         result = await query(sql, [id]);
         console.log(JSON.stringify(result))
    }
    catch (e) {

        console.log("in error")
        var result1 = {
            "IsSuccess": 0,
            "ReturnMesssage": e
        }
        return result1
    }

    var result1 = {
        "IsSuccess": 1,
        "data": result[0]
    }
    console.log(result1)


    return result1

}
updateLicenceCount = async (id) => {
       
    const sql = 'CALL update_license_verification(?)';
  

 

    var result;
    try {
         result = await query(sql, [id]);
    }
    catch (e) {
        var result1 = {
            "IsSuccess": 0,
            "ReturnMesssage": e
        }
        return result1
    }

    var result1 = {
        "IsSuccess": 1,
        "data": result
    }
    console.log(result1)
    return result1

}
    update = async (params, id) => {


        const { columnSet, values } = multipleColumnSet(params)
      

        const sql = `UPDATE user SET ${columnSet} WHERE id = ?`;
        var result;
        try {
            result =  await query(sql, [...values, id]);
         }
         catch (e) {
         result=  {
           "IsSuccess": 0,
           "ReturnMesssage": e
          }
         
          return result
         }
       var  result1=  {
            "IsSuccess": result.affectedRows,
            "ReturnMesssage": "User  updated Sucessfully"
           }
       return result1;
    }

    delete = async (id) => {
        const sql = `DELETE FROM ${this.tableName}
        WHERE id = ?`;
        const result = await query(sql, [id]);
        const affectedRows = result ? result.affectedRows : 0;

        return affectedRows;
    }
}

module.exports = new UserModel;
