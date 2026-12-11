const request = require('request');
const express = require('express');
const bodyParser = require('body-parser');
const nodemailer = require('nodemailer');
const mysql = require('mysql');
const app = express();
const connection = require('../config/connection');

// const port = process.env.PORT || 4000;


app.use(express.json());
app.use(bodyParser.json());