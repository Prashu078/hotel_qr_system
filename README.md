# QR-Serve

Scan. Order. Enjoy. QR-Serve is a QR code based ordering system for hotels and restaurants. Each table has its own QR code. Customers scan it, browse the menu on their phone, place an order, track its status, and call a waiter or ask for the bill, with no app to install. Staff manage everything from an admin dashboard and a kitchen screen.

BCA Final Year Minor Project, Axis Institute of Higher Education
Team: Prashu Singh, Manya Singh Gaur, Prachi Anand, Khushi Singh
Guide: Mr. Ashish Kumar Tiwari

## Features
- Unique QR code for every table, with a random secure token in the link
- Customer page: menu with photos, search, cart, order placement, live order status (Received, Preparing, Served)
- Call waiter and request bill buttons
- Admin dashboard: menu management, tables and QR codes (copy link, download QR), orders, service requests
- Kitchen screen: active orders as tickets, order age, status buttons, optional sound for new orders
- Screens refresh on their own every 5 seconds

## Security
- Orders and service requests are accepted only with a valid table id and token
- Prices are always read from the database, never trusted from the browser
- Admin and kitchen APIs need an admin key, with a lockout after 10 wrong attempts in 15 minutes
- SQL queries are parameterized, and menu text is shown as plain text so it cannot inject HTML
- Menu items are never hard deleted, so past orders keep their history

## Tech Stack
HTML, CSS, JavaScript | Node.js, Express.js | MySQL | qrcode, uuid

## Setup
1. Install Node.js and MySQL.
2. In MySQL Workbench run database/schema.sql, then database/sample_data.sql. Optionally run database/add_images.sql after adding photos to client/images/.
3. In the server folder copy .env.example to .env. Fill in your MySQL password, your laptop IP in FRONTEND_URL, and a private ADMIN_KEY.
4. In the server folder run:
    npm install
    node server.js
5. Open client/admin/index.html with the VS Code Live Server extension (port 5500) and enter the admin key.
6. In Tables and QR, add tables and use Show QR.
7. Scan the QR with a phone on the same WiFi. Allow ports 5000 and 5500 in the firewall if the phone cannot connect.

Kitchen screen: client/kitchen/index.html

## Known Limitations
- Staff pages use one shared admin key, not individual accounts
- Runs over plain HTTP on the local network. Use HTTPS if it is ever deployed online
- Updates use auto refresh every 5 seconds, not websockets
- No online payment
- Built for a single restaurant
