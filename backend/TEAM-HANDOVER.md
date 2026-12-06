# WorkSpot Backend – Team Handover Guide

## 1. Project Overview

**WorkSpot** is a workspace and power-status aggregation platform designed to help remote workers, freelancers, students and entrepreneurs find suitable places to work.

The platform focuses on helping users discover workspaces based on:

- Electricity availability
- Internet quality
- Workspace occupancy
- Noise levels
- Location and available facilities

## 2. Technology Stack

| Technology    | Purpose                       |
| ------------- | ----------------------------- |
| Node.js       | JavaScript runtime            |
| Express.js    | Backend framework             |
| MongoDB Atlas | Cloud database                |
| Mongoose      | MongoDB object modelling      |
| JWT           | User authentication           |
| bcryptjs      | Password hashing              |
| Zod           | Request validation            |
| dotenv        | Environment variables         |
| CORS          | Cross-origin resource sharing |

## 3. Backend Setup

### Requirements

- Node.js and npm
- Git
- Visual Studio Code
- MongoDB Atlas access

### Clone the repository

```bash
git clone https://github.com/kobby-hash/WorkSpot.git
cd WorkSpot
```

### Install dependencies

```bash
npm install
```

### Configure environment variables

Create the environment file:

`backend/.env`

Add the following variables using the project's actual MongoDB connection string and a secure JWT secret:

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_secret
```

**Important:** Never commit `.env` or share its contents. Each developer should configure their own local environment.

### Start the development server

```bash
npm run dev
```

The server should connect to MongoDB and run on port 5000.

Test the root endpoint:

```text
http://localhost:5000/
```

Expected response:

```text
Welcome to WorkSpot API!
```

## 4. Project Structure

The backend is organized into controllers, routes, models, middleware, configuration and utilities.

```text
WORKSPOT/
│
├── backend/
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   ├── API Documentation.md
│   └── .env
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

The root `server.js` is the main server entry point. It connects to MongoDB and mounts the API route groups.

Some models and routes are shared between the root and backend folders. Check existing imports before creating duplicate files.

## 5. Available API Route Groups

All endpoints use the base URL:

`http://localhost:5000`

| Route group    | Base endpoint   | Purpose                                      |
| -------------- | --------------- | -------------------------------------------- |
| Authentication | `/api/auth`     | Registration and login                       |
| Workspaces     | `/api/spaces`   | Workspace discovery and management           |
| Live status    | `/api/status`   | Power, internet, occupancy and noise reports |
| Check-ins      | `/api/checkins` | Workspace check-in and checkout              |
| Users          | `/api/users`    | User profiles                                |

### Authentication

- `POST /api/auth/register`
- `POST /api/auth/login`

### Workspaces

- `GET /api/spaces`
- `POST /api/spaces`
- `GET /api/spaces/nearby`
- `GET /api/spaces/:id`
- `PATCH /api/spaces/:id`
- `DELETE /api/spaces/:id`
- `POST /api/spaces/:id/claim`
- `PATCH /api/spaces/:id/claim/approve`
- `PATCH /api/spaces/:id/claim/reject`

### Live status

- `POST /api/status/:spaceId`
- `GET /api/status/:spaceId`
- `GET /api/status/:spaceId/reports`
- `PATCH /api/status/verify/:reportId`

### Check-ins

- `POST /api/checkins/:spaceId`
- `PATCH /api/checkins/:spaceId/checkout`
- `GET /api/checkins/:spaceId`

### Users

- `GET /api/users/profile`
- `PUT /api/users/profile`

For complete request bodies, response examples, validation rules and endpoint details, consult:

`backend/API Documentation.md`

## 6. Authentication and Permissions

WorkSpot uses JSON Web Tokens (JWT).

Users register and log in to receive a token. Protected endpoints require the token in the request header:

```text
Authorization: Bearer YOUR_TOKEN
```

The application currently defines three roles:

- `worker`
- `manager`
- `admin`

Registration does not allow users to assign themselves privileged roles. Workspace management and administrative operations have permission checks.

Never bypass these checks when adding new endpoints.

## 7. Live Status Reporting

Users can report four workspace conditions:

| Field          | Accepted values                          |
| -------------- | ---------------------------------------- |
| powerStatus    | `available`, `unavailable`, `unknown`    |
| internetStatus | `fast`, `slow`, `unavailable`, `unknown` |
| occupancy      | `low`, `moderate`, `high`, `full`        |
| noiseLevel     | `quiet`, `moderate`, `loud`              |

Reports are time-sensitive and expire after two hours. The backend calculates consensus using report confidence, freshness and reporter trust scores.

## 8. Check-in System

Authenticated users can:

- Check into a workspace.
- Prevent duplicate active check-ins.
- Check out of a workspace.
- View active check-ins and occupancy information.

Check-ins expire after two hours.

## 9. Testing Progress

The following areas have been tested successfully during the integration checkpoint:

- MongoDB connection and server startup
- User registration and login
- JWT authentication
- Profile retrieval and updates
- Workspace creation and discovery
- Workspace update and deletion permissions
- Workspace claim submission
- Live status report creation and retrieval
- Status consensus calculation
- Check-in and checkout
- Duplicate check-in prevention
- Occupancy calculations

**Still requiring further testing:** successful manager/admin verification flows, additional edge cases and deployment readiness.

## 10. Git Collaboration Guidelines

Before starting work:

```bash
git pull origin main
```

Create a branch for your task:

```bash
git checkout -b feature/your-feature-name
```

After completing your work:

```bash
git add .
git commit -m "Describe your changes"
git push -u origin feature/your-feature-name
```

Then open a Pull Request on GitHub.

### Team rules

1. Avoid working directly on `main`.
2. Pull the latest changes before starting.
3. Do not commit `.env` or `node_modules`.
4. Avoid modifying shared models without informing the team.
5. Test your changes before opening a Pull Request.
6. Review and coordinate changes before merging.

## 11. Repository

GitHub: https://github.com/kobby-hash/WorkSpot

## 12. Final Note

WorkSpot's backend has completed an integration and initial testing checkpoint. New contributors should understand the existing structure, review the API documentation and coordinate with the team before changing shared functionality.

**Build collaboratively. Test carefully. Keep the main branch stable.**
