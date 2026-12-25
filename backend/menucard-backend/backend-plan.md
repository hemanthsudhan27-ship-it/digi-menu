# Backend Plan: Cafe Digital Menu & QR Ordering System

## 1. Overview & Architecture
This backend provides RESTful APIs and real-time Socket.io communication for a Cafe Digital Menu & QR Ordering System connected to a Next.js frontend.

- **Runtime & Framework:** Node.js (v18+) with Express.js
- **Real-Time Communication:** Socket.io (instant alerts for new orders & order status updates)
- **Database:** MongoDB via Mongoose
- **Authentication:** JWT (JSON Web Tokens) + bcryptjs for Admin access
- **Security & Utilities:** `helmet`, `cors`, `dotenv`, centralized error handling

---

## 2. Directory Structure (`backend/`)
```text
backend/
├── backend-plan.md        # Architecture blueprint & agent reference
├── .env.example           # Environment variables template
├── package.json           # Dependencies and scripts
└── src/
    ├── server.js          # Entry point (Express + HTTP + Socket.io server)
    ├── app.js             # Express app setup, middlewares & route mounting
    ├── config/
    │   └── db.js          # MongoDB connection handler
    ├── models/
    │   ├── Admin.js       # Admin credentials (username, email, passwordHash, role)
    │   ├── Category.js    # Category schema (name, description, image, isActive)
    │   ├── MenuItem.js    # Dish details (name, description, price, category, isVeg, isBestseller, inStock, image)
    │   ├── Table.js       # Table information (tableNo, qrCodeUrl, capacity, status)
    │   └── Order.js       # Order records (table, items, totalAmount, status, paymentStatus, paymentMethod)
    ├── middlewares/
    │   ├── authMiddleware.js   # Protect admin endpoints with JWT
    │   └── errorHandler.js     # Global standard JSON error responder
    ├── sockets/
    │   └── orderSocket.js      # Socket.io handlers & broadcast helpers (new_order, order_status_updated)
    ├── controllers/
    │   ├── authController.js     # Admin login, register/setup, profile
    │   ├── categoryController.js # CRUD for food categories
    │   ├── menuController.js     # CRUD & filtering for menu items
    │   ├── tableController.js    # Table management & QR generation
    │   ├── orderController.js    # Customer order placement & status transitions
    │   └── billingController.js  # Invoice calculation, payment status, summary
    └── routes/
        ├── authRoutes.js       # /api/auth
        ├── categoryRoutes.js   # /api/categories
        ├── menuRoutes.js       # /api/menu
        ├── tableRoutes.js      # /api/tables
        ├── orderRoutes.js      # /api/orders
        └── billingRoutes.js    # /api/billing
```

---

## 3. Database Schemas (Mongoose)

### 3.1 Admin Schema (`models/Admin.js`)
- `name`: String (Required)
- `email`: String (Required, Unique, Lowercase, Trim)
- `password`: String (Required, Hashed with bcrypt)
- `role`: String (Enum: `['admin', 'staff']`, Default: `'admin'`)
- `createdAt`, `updatedAt`: Timestamps

### 3.2 Category Schema (`models/Category.js`)
- `name`: String (Required, Trim, Unique)
- `description`: String (Optional)
- `image`: String (URL/path, Optional)
- `order`: Number (Default: 0, for sorting)
- `isActive`: Boolean (Default: true)
- `createdAt`, `updatedAt`: Timestamps

### 3.3 MenuItem Schema (`models/MenuItem.js`)
- `name`: String (Required, Trim)
- `description`: String (Optional)
- `price`: Number (Required, Min: 0)
- `category`: ObjectId (Ref: `'Category'`, Required)
- `isVeg`: Boolean (Default: true)
- `isBestseller`: Boolean (Default: false)
- `inStock`: Boolean (Default: true)
- `image`: String (URL/path, Optional)
- `createdAt`, `updatedAt`: Timestamps

### 3.4 Table Schema (`models/Table.js`)
- `tableNo`: Number (Required, Unique)
- `capacity`: Number (Default: 4)
- `qrCodeUrl`: String (Optional, URL or data URI to load digital menu for table)
- `status`: String (Enum: `['available', 'occupied', 'reserved']`, Default: `'available'`)
- `createdAt`, `updatedAt`: Timestamps

### 3.5 Order Schema (`models/Order.js`)
- `orderNumber`: String (Unique auto-generated identifier, e.g., `#ORD-1001`)
- `table`: ObjectId (Ref: `'Table'`, Required)
- `items`: [
    - `menuItem`: ObjectId (Ref: `'MenuItem'`, Required)
    - `name`: String (Snapshot of dish name)
    - `price`: Number (Snapshot of unit price)
    - `quantity`: Number (Required, Min: 1)
    - `notes`: String (Optional, e.g., "extra spicy")
  ]
- `totalAmount`: Number (Required, Min: 0)
- `status`: String (Enum: `['received', 'preparing', 'ready', 'served', 'completed', 'cancelled']`, Default: `'received'`)
- `paymentStatus`: String (Enum: `['pending', 'paid', 'failed']`, Default: `'pending'`)
- `paymentMethod`: String (Enum: `['cash', 'upi', 'card', 'unpaid']`, Default: `'unpaid'`)
- `createdAt`, `updatedAt`: Timestamps

---

## 4. API Specification

### 4.1 Auth (`/api/auth`)
- `POST /api/auth/register` - Create admin account (Initial setup/restricted)
- `POST /api/auth/login` - Authenticate admin & return JWT
- `GET /api/auth/me` - Get current authenticated user profile (`authMiddleware`)

### 4.2 Categories (`/api/categories`)
- `GET /api/categories` - List all active categories (Public/Customer & Admin)
- `POST /api/categories` - Create new category (`authMiddleware`)
- `PUT /api/categories/:id` - Update category (`authMiddleware`)
- `DELETE /api/categories/:id` - Remove category (`authMiddleware`)

### 4.3 Menu (`/api/menu`)
- `GET /api/menu` - Fetch menu items (Supports query filters: `category`, `isVeg`, `inStock`)
- `GET /api/menu/:id` - Fetch single dish details
- `POST /api/menu` - Create menu item (`authMiddleware`)
- `PUT /api/menu/:id` - Update dish details/stock (`authMiddleware`)
- `PATCH /api/menu/:id/stock` - Toggle item in-stock status (`authMiddleware`)
- `DELETE /api/menu/:id` - Delete menu item (`authMiddleware`)

### 4.4 Tables (`/api/tables`)
- `GET /api/tables` - Get all tables and current status
- `GET /api/tables/:id` - Single table details with QR data
- `POST /api/tables` - Create table & generate QR code data (`authMiddleware`)
- `PUT /api/tables/:id` - Update table details/status (`authMiddleware`)
- `DELETE /api/tables/:id` - Remove table (`authMiddleware`)

### 4.5 Orders (`/api/orders`)
- `POST /api/orders` - Place new order (Customer QR scan flow). Emits `new_order` event via Socket.io.
- `GET /api/orders` - List orders with filtering (`status`, `table`, `date`). For Admin Dashboard.
- `GET /api/orders/:id` - Fetch single order details
- `GET /api/orders/table/:tableId` - Fetch active orders for specific table
- `PATCH /api/orders/:id/status` - Update order stage (`received` -> `preparing` -> `ready` -> `served` -> `completed`). Emits `order_status_updated`.

### 4.6 Billing (`/api/billing`)
- `GET /api/billing/order/:orderId` - Generate itemized invoice/bill
- `PATCH /api/billing/order/:orderId/pay` - Mark order as paid & record payment method
- `GET /api/billing/summary` - Today's revenue & order breakdown (`authMiddleware`)

---

## 5. Real-Time Socket.io Events (`sockets/orderSocket.js`)
- `connection`: Client connects. Admin dashboard joins the `'admin-room'`.
- `new_order`: Emitted to `'admin-room'` whenever an order is submitted via `POST /api/orders`.
- `order_status_updated`: Emitted to table clients or dashboard when order status changes.
- `join_table`: Customer can join a room keyed by `table-<tableId>` for status notifications.

---

## 6. Implementation Checklist
- [x] Create `backend-plan.md`
- [x] Initialize `package.json` with scripts and dependencies
- [x] Create `.env.example`
- [x] Setup `src/config/db.js`
- [x] Implement Mongoose models (`Admin`, `Category`, `MenuItem`, `Table`, `Order`)
- [x] Implement middlewares (`authMiddleware`, `errorHandler`)
- [x] Implement Socket.io setup & handlers (`sockets/orderSocket.js`)
- [x] Implement Controllers & Routes (`auth`, `category`, `menu`, `table`, `order`, `billing`)
- [x] Wire up `src/app.js` and `src/server.js`
- [x] Connect Next.js frontend to Express API and Socket.io (`api.ts`, `socket.ts`, live sync in customer & admin views)
