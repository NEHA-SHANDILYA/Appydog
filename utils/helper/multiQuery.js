// const { queryPromise } = require("./queryExec");

// const multiQueryFetcher = async (data, query, values) => {
//   let query = query;
//   let values = values;
//   const multiPromises = data.map(async (bookingDateObj) => {
//     // const query = query;
//     // const values = values;
//     const results = await queryPromise(query, values);
//     return results;
//   });

//   const multiResults = await Promise.all(multiPromises);

//   return multiResults;
// };

// module.exports = { multiQueryFetcher };
