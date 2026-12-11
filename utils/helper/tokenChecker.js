const { queryPromise } = require("./queryExec");

const tokenChecker = async (headers) => {
  try {
    const tokenHeader = headers;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];
    const value = token?.substring(prefix.length);
    const query = `select count(api_token) as count from users where api_token =?`;
    const values = [token];
    const result = await queryPromise(query, values);
    const { count } = result[0];
    if (count === 0) {
      return false;
    } else {
      return true;
    }
  } catch (error) {
    console.log(error);
  }
};

// const tokenChecker = async (headers) => {
//   try {
//     const tokenHeader = headers;

//     const prefix = "Bearer";
//     // Extract the token without the "Bearer" prefix
//     const token = tokenHeader.substring("Bearer".length).trim();
//     const value = token.substring(prefix.length);
//     console.log("token", value);

//     const query = `select count(api_token) as count from users where api_token = ?`;
//     const values = [value];
//     const result = await queryPromise(query, values);
//     const { count } = result[0];
//     console.log("result", result);

//     if (count === 0) {
//       return false;
//     } else {
//       return true;
//     }
//   } catch (error) {
//     console.log(error);
//     return false; // Return false in case of any error
//   }
// };

module.exports = {
  tokenChecker,
};
