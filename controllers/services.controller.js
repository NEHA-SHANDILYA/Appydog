const request = require('request');
const express = require('express');
const mysql = require('mysql');
const app = express();
const connection = require('../config/connection');
const bodyParser = require('body-parser');
app.use(bodyParser.json());




app.use(express.json());