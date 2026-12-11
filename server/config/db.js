const mysql = require('mysql2');
require('dotenv').config();

const db = mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
});

db.connect((err) => {
  if (err) {
    console.error('❌ Database connection failed:', err.message);
    console.error('   (Server phir bhi chalega, pehle MySQL setup kar lo)');
    return;
  }
  console.log('✅ MySQL Database se connect ho gaya!');
});

module.exports = db;
