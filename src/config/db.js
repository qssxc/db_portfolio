const mysql = require('mysql2');

const connection = mysql.createConnection({
  host: 'localhost',
  user: 'db202445018', // TODO: Change to your database username
  password: 'db202445018', // TODO: Change to your database password
  database: 'portfolio'
});

connection.connect(error => {
  if (error) throw error;
  console.log("Successfully connected to the database.");
});

module.exports = connection;
