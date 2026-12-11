const request = require('request');
const express = require('express');
const mysql = require('mysql');
const https = require('https');
const cors = require("cors");
const dotenv = require('dotenv');
const app = express();
const connection = require('../config/connection');
const bodyParser = require('body-parser');
app.use(bodyParser.json());

// const port = process.env.PORT || 4000;
dotenv.config();

app.use(express.json());
app.use(cors());
const socialgen = (req, res, next) => {
    const imageGenerationUrl = 'https://api.openai.com/v1/images/generations';
  const taglineGenerationUrl = 'https://api.openai.com/v1/completions';

  const imageGenerationOptions = {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': process.env.BEARER_TOKEN
    }
  };

  const taglineGenerationOptions = {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': process.env.BEARER_TOKEN,
    },
  };

  const imageData = JSON.stringify({
    prompt: req.body.imagePrompt,
    n: 1,
    size: '1024x1024'
  });

  const taglineData = JSON.stringify({
    model: 'text-davinci-001',
    prompt: req.body.imagePrompt,
    temperature: 0.4,
    max_tokens: 2000,
    top_p: 1,
    frequency_penalty: 0,
    presence_penalty: 0,
  });

  let imageResult = '';
  let imageRequest = https.request(imageGenerationUrl, imageGenerationOptions, (apiRes) => {
    apiRes.setEncoding('utf8');
    apiRes.on('data', (chunk) => {
      imageResult += chunk;
    });

    apiRes.on('end', () => {
      let taglineResult = '';
      let taglineRequest = https.request(taglineGenerationUrl, taglineGenerationOptions, (apiRes) => {
        apiRes.setEncoding('utf8');
        apiRes.on('data', (chunk) => {
          taglineResult += chunk;
        });

        apiRes.on('end', () => {
          const response = {
            imageResult: JSON.parse(imageResult),
            taglineResult: JSON.parse(taglineResult)
          };
          const keyword =req.body.imagePrompt;
          console.log(keyword);
          const imge = response.imageResult.data[0].url;
          console.log(imge);
          const newg = response.taglineResult.choices[0].text;

          const query = 'INSERT INTO fb_table (keyword, link, `description`, created_on) VALUES (?, ?, ?, ?)';
          const currentDate = new Date();
          const values = [keyword,imge, newg, currentDate];
          connection.query(query, values, (error, results) => {
            if (error) {
              console.error(error);
              return res.status(500).json({ error: 'An error occurred while saving data' });
            }
            console.log('Data inserted successfully');
            return res.status(200).json(response);
          });
        });
      });

      taglineRequest.on('error', (e) => {
        console.error(e);
        return res.status(500).json({ error: 'An error occurred while generating tagline' });
      });

      taglineRequest.write(taglineData);
      taglineRequest.end();
    });
  });

  imageRequest.on('error', (e) => {
    console.error(e);
    return res.status(500).json({ error: 'An error occurred while generating image' });
  });

  imageRequest.write(imageData);
  imageRequest.end();
};//insert reference

const allsocial = (req, res, next) => {
    connection.query('SELECT * FROM fb_table', (error, results) => {
        if (error) {
          console.error(error);
          res.status(500).send('Error fetching users');
        } else {
          res.json(results);
        }
      });
}//fetch 

const updatesocial = (req, res, next) => {
    const { link, description } = req.body;
    const Id = req.params.id;
    const sql = `UPDATE fb_table SET link='${link}', description='${description}' WHERE id=${Id}`;
    connection.query(sql, (err, result) => {
      if (err) throw err;
      console.log(`Updated Blog with ID ${Id}`);
      res.send(result);
    });
}//update


  
const removesocial = (req, res, next) => {
    const Id = req.params.id;
    const sql = `DELETE FROM fb_table WHERE id=${Id}`;
    connection.query(sql, (err, result) => {
      if (err) throw err;
      console.log(`Deleted Blog with ID ${Id}`);
      res.send(result);
    });

}//delete



module.exports = {
    socialgen,
    allsocial,
    updatesocial, 
    removesocial
}



// imageRequest.on('error', (e) => {
//     console.error(e);
//     return res.status(500).json({ error: 'An error occurred while generating image' });
//   });

//   imageRequest.write(imageData);
//   imageRequest.end();