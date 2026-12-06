# WorkSpot – Workspace & Power Status Aggregator

WorkSpot is a backend API designed to help remote workers, freelancers, students, and entrepreneurs discover suitable workspaces based on power availability, internet quality, occupancy, and noise levels.

The platform allows users to discover workspaces, submit live status reports, check into locations, and estimate workspace occupancy.

## Features

- **User Authentication:** Register and log in securely using JWT authentication.
- **Workspace Discovery:** Browse and search available workspaces.
- **Workspace Management:** Create, update, delete, and claim workspace listings.
- **Workspace Verification:** Admins can approve or reject workspace claims.
- **Live Status Reporting:** Report electricity availability, internet quality, occupancy, and noise levels.
- **Status Consensus:** Calculate workspace conditions using report reliability, user trust scores, and report freshness.
- **Check-in System:** Allow users to check into and out of workspaces.
- **Occupancy Tracking:** Estimate current workspace occupancy and remaining capacity.
- **User Profiles:** Retrieve and update personal profile information.

## Tech Stack

- Node.js
- Express.js
- MongoDB Atlas
- Mongoose
- JavaScript (ES Modules)
- JSON Web Tokens (JWT)
- bcryptjs
- Zod
- dotenv
- CORS

## Project Structure

```text
WORKSPOT/
│
├── backend/
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   └── utils/
│
├── config/
├── controllers/
├── middleware/
├── models/
├── routes/
├── utils/
│
├── server.js
├── package.json
├── package-lock.json
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

Make sure you have installed:

- Node.js
- npm
- Git
- A MongoDB Atlas account or accessible MongoDB database

### Installation

Clone the repository:

```bash
git clone https://github.com/kobby-hash/WorkSpot.git
```

Navigate into the project:

```bash
cd WorkSpot
```

Install dependencies:

```bash
npm install
```

### Environment Variables

Create a `.env` file inside the `backend` directory.

Configure the following variables:

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_jwt_secret
```

**Important:** Never commit your `.env` file or expose your database credentials and JWT secret.

### Running the Application

Start the development server:

```bash
npm run dev
```

Start the application normally:

```bash
npm start
```

The API runs on:

```text
http://localhost:5000
```

## API Endpoints

### Authentication – `/api/auth`

| Method | Endpoint    | Description         |
| ------ | ----------- | ------------------- |
| POST   | `/register` | Register a user     |
| POST   | `/login`    | Authenticate a user |

### Workspaces – `/api/spaces`

| Method | Endpoint             | Description              |
| ------ | -------------------- | ------------------------ |
| GET    | `/`                  | Retrieve workspaces      |
| POST   | `/`                  | Create a workspace       |
| GET    | `/nearby`            | Find nearby workspaces   |
| GET    | `/:id`               | Retrieve a workspace     |
| PATCH  | `/:id`               | Update a workspace       |
| DELETE | `/:id`               | Delete a workspace       |
| POST   | `/:id/claim`         | Submit a workspace claim |
| PATCH  | `/:id/claim/approve` | Approve a claim (admin)  |
| PATCH  | `/:id/claim/reject`  | Reject a claim (admin)   |

### Live Status – `/api/status`

| Method | Endpoint            | Description                          |
| ------ | ------------------- | ------------------------------------ |
| POST   | `/:spaceId`         | Submit or update a status report     |
| GET    | `/:spaceId`         | Retrieve calculated workspace status |
| GET    | `/:spaceId/reports` | Retrieve active status reports       |
| PATCH  | `/verify/:reportId` | Verify a status report               |

### Check-ins – `/api/checkins`

| Method | Endpoint             | Description                             |
| ------ | -------------------- | --------------------------------------- |
| POST   | `/:spaceId`          | Check into a workspace                  |
| PATCH  | `/:spaceId/checkout` | Check out of a workspace                |
| GET    | `/:spaceId`          | Retrieve active check-ins and occupancy |

### Users – `/api/users`

| Method | Endpoint   | Description                         |
| ------ | ---------- | ----------------------------------- |
| GET    | `/profile` | Retrieve authenticated user profile |
| PUT    | `/profile` | Update authenticated user profile   |

## Authentication

Protected endpoints require a JWT access token.

Include the token in the request header:

```http
Authorization: Bearer YOUR_JWT_TOKEN
```

Some operations require additional permissions, such as administrator access or workspace ownership.

## Live Status Values

Status reports contain four fields:

| Field          | Allowed values                   |
| -------------- | -------------------------------- |
| powerStatus    | available, unavailable, unknown  |
| internetStatus | fast, slow, unavailable, unknown |
| occupancy      | low, moderate, high, full        |
| noiseLevel     | quiet, moderate, loud            |

Status reports expire after two hours.

The consensus calculator considers reporter trust scores and report freshness when determining the most reliable workspace status.

## Check-in System

- Users can check into a workspace.
- Duplicate active check-ins are prevented.
- Check-ins expire after two hours.
- Users can manually check out.
- Active check-ins are used to estimate workspace occupancy.

## Testing

The backend has undergone manual API testing covering:

- User registration and login.
- JWT authentication.
- User profile retrieval and updates.
- Workspace creation and discovery.
- Workspace ownership permissions.
- Workspace claim submission and authorization restrictions.
- Live status submission and retrieval.
- Status consensus calculation.
- Check-in creation and duplicate prevention.
- Check-out and occupancy calculations.

Some administrative and additional edge-case scenarios remain to be tested.

## Repository

GitHub: https://github.com/kobby-hash/WorkSpot

## Project Purpose

WorkSpot aims to make it easier for people to find reliable places to work by bringing workspace discovery, electricity information, internet quality, and occupancy information together in one platform.

---

**WorkSpot – Find your space. Know your conditions. Get things done.**
