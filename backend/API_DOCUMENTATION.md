# WorkSpot API Documentation

## 1. Overview

WorkSpot is a Workspace and Power Status Aggregator that helps users discover suitable workspaces based on factors such as power availability, internet quality, occupancy, and noise levels.

This API provides functionality for:

- User registration and authentication.
- User profile management.
- Role-based access control.
- Workspace creation and management.
- Manager workspace claims and administrator approval.
- Live workspace status reporting.
- Status report verification.
- Trust-score management.

### Base URL

```text
http://localhost:5000
```

### API Base Paths

| Resource       | Endpoint      |
| -------------- | ------------- |
| Authentication | `/api/auth`   |
| User profiles  | `/api/users`  |
| Workspaces     | `/api/spaces` |
| Live status    | `/api/status` |

---

## 2. Authentication

WorkSpot uses JSON Web Tokens (JWT) to authenticate users.

After successfully logging in, the API returns a token. Protected endpoints require this token in the request's Authorization header.

### Authorization Header

```http
Authorization: Bearer YOUR_JWT_TOKEN
```

Replace `YOUR_JWT_TOKEN` with the token returned during login.

### Authentication Rules

- Users must register before logging in.
- Passwords are securely hashed before being stored.
- JWT tokens are required for protected endpoints.
- Invalid or expired tokens return an authentication error.
- Public endpoints do not require authentication.

---

## 3. User Roles and Permissions

WorkSpot uses three user roles.

| Role      | Description                                                                                    |
| --------- | ---------------------------------------------------------------------------------------------- |
| `worker`  | Regular users who discover workspaces and submit status reports.                               |
| `manager` | Users responsible for managing assigned workspaces and verifying reports for those workspaces. |
| `admin`   | Administrators with elevated access to manage and verify reports across the platform.          |

### Role Permissions

| Action                   | Worker |         Manager          | Admin |
| ------------------------ | :----: | :----------------------: | :---: |
| Register and log in      |  Yes   |           Yes            |  Yes  |
| View profile             |  Yes   |           Yes            |  Yes  |
| Update profile           |  Yes   |           Yes            |  Yes  |
| View workspaces          |  Yes   |           Yes            |  Yes  |
| Create workspace listing |  Yes   |           Yes            |  Yes  |
| Update workspace details |   No   | Assigned workspace only  |  Yes  |
| Delete workspace         |   No   |            No            |  Yes  |
| Submit a workspace claim |   No   |           Yes            |  No   |
| Review workspace claims  |   No   |            No            |  Yes  |
| Submit status report     |  Yes   |           Yes            |  Yes  |
| View status reports      |  Yes   |           Yes            |  Yes  |
| Verify status reports    |   No   | Assigned workspaces only |  Yes  |

**Important:** Creating a workspace does not automatically make its creator the manager. A manager must submit a claim for an unclaimed workspace, and an administrator must approve that claim before the manager is assigned. Managers can update only workspaces assigned to them. Only administrators can delete workspaces or review claims. For status reports, managers can verify reports only for their assigned workspaces. Users cannot verify their own status reports, regardless of role.

---

## 4. Authentication Endpoints

### 4.1 Register a New User

Creates a new WorkSpot account.

**Endpoint**

```http
POST /api/auth/register
```

**Access:** Public

**Request Body**

```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "password123"
}
```

**Successful Response — 201 Created**

```json
{
  "message": "User registered successfully",
  "user": {
    "_id": "USER_ID",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "worker",
    "trustScore": 50
  }
}
```

**Validation Rules**

- Name is required.
- Email is required and must be valid.
- Password is required and must contain at least 8 characters.
- Email addresses are stored in lowercase.
- New users receive the default role `worker`.
- New users start with a trust score of `50`.

**Possible Errors**

| Status Code | Description                                 |
| ----------- | ------------------------------------------- |
| 400         | Missing or invalid registration information |
| 409         | Email address already exists                |
| 500         | Internal server error                       |

### 4.2 Login

Authenticates an existing user and returns a JWT.

**Endpoint**

```http
POST /api/auth/login
```

**Access:** Public

**Request Body**

```json
{
  "email": "john@example.com",
  "password": "password123"
}
```

**Successful Response — 200 OK**

```json
{
  "message": "Login successful",
  "token": "JWT_TOKEN",
  "user": {
    "_id": "USER_ID",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "worker",
    "trustScore": 50
  }
}
```

**Possible Errors**

| Status Code | Description               |
| ----------- | ------------------------- |
| 400         | Missing email or password |
| 401         | Invalid email or password |
| 500         | Internal server error     |

### 4.3 Get Current User

Returns the profile of the currently authenticated user.

**Endpoint**

```http
GET /api/auth/me
```

**Access:** Authenticated users

**Headers**

```http
Authorization: Bearer YOUR_JWT_TOKEN
```

**Successful Response — 200 OK**

Returns the authenticated user's profile information.

**Possible Errors**

| Status Code | Description                        |
| ----------- | ---------------------------------- |
| 401         | Missing, invalid, or expired token |
| 404         | User not found                     |
| 500         | Internal server error              |

### 4.4 Worker-Only Test Route

Checks whether the authenticated user has the `worker` role.

**Endpoint**

```http
GET /api/auth/worker-test
```

**Access:** Workers only

**Headers**

```http
Authorization: Bearer YOUR_JWT_TOKEN
```

**Possible Errors**

| Status Code | Description              |
| ----------- | ------------------------ |
| 401         | Authentication required  |
| 403         | Insufficient permissions |

### 4.5 Admin-Only Test Route

Checks whether the authenticated user has the `admin` role.

**Endpoint**

```http
GET /api/auth/admin-test
```

**Access:** Administrators only

**Headers**

```http
Authorization: Bearer YOUR_JWT_TOKEN
```

**Possible Errors**

| Status Code | Description              |
| ----------- | ------------------------ |
| 401         | Authentication required  |
| 403         | Insufficient permissions |

---

## 5. User Profile Endpoints

All user profile endpoints require authentication.

### 5.1 Get User Profile

Retrieves the authenticated user's profile.

**Endpoint**

```http
GET /api/users/profile
```

**Access:** Authenticated users

**Headers**

```http
Authorization: Bearer YOUR_JWT_TOKEN
```

**Successful Response — 200 OK**

Returns the authenticated user's profile, including their name, email, role, and trust score.

### 5.2 Update User Profile

Updates the authenticated user's profile information.

**Endpoint**

```http
PUT /api/users/profile
```

**Access:** Authenticated users

**Headers**

```http
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json
```

**Request Body**

```json
{
  "name": "John Updated"
}
```

**Successful Response — 200 OK**

Returns the updated user profile.

**Important Rules**

- Users can update their permitted profile information.
- Users cannot change their own role through this endpoint.
- Passwords are not returned in profile responses.
- Trust scores are managed by the verification process, not through profile updates.

**Possible Errors**

| Status Code | Description                |
| ----------- | -------------------------- |
| 400         | Invalid update information |
| 401         | Authentication required    |
| 404         | User not found             |
| 500         | Internal server error      |

---

## 6. Workspace Endpoints

Workspace endpoints are mounted under:

```text
/api/spaces
```

### Workspace Authorization Rules

| Action                               | Access                     |
| ------------------------------------ | -------------------------- |
| View all workspaces or one workspace | Public                     |
| Create a workspace listing           | Any authenticated user     |
| Update workspace details             | Assigned manager or admin  |
| Delete a workspace                   | Admin only                 |
| Submit a workspace claim             | Authenticated manager only |
| Approve or reject a workspace claim  | Admin only                 |

**Important rules**

- The workspace creator is recorded in `createdBy`; creation does not automatically assign that user as manager.
- A new workspace starts with `manager: null` and `verificationStatus: "unclaimed"`.
- A manager can claim a workspace only when it is unclaimed or its previous claim was rejected, and no manager is assigned.
- A submitted claim changes the verification status to `pending`; the manager is not assigned yet.
- Only an administrator can approve or reject a pending claim.
- Approval changes the status to `verified` and assigns the applicant as the workspace manager.
- Rejection changes the status to `rejected` and leaves the workspace without an assigned manager. A rejected claim can be submitted again.
- Clients must not assign `manager`, `createdBy`, `verificationStatus`, or claim-review fields through the normal workspace update endpoint.

### 6.1 Get All Workspaces

Retrieves available workspaces.

**Endpoint**

```http
GET /api/spaces
```

**Access:** Public

**Successful Response — 200 OK**

Returns a list of workspaces matching the supported filters.

### 6.2 Get a Workspace by ID

Retrieves the details of a specific workspace.

**Endpoint**

```http
GET /api/spaces/:id
```

**Access:** Public

**Example**

```http
GET /api/spaces/WORKSPACE_ID
```

### 6.3 Create a Workspace

Creates a new workspace listing.

**Endpoint**

```http
POST /api/spaces
```

**Access:** Any authenticated user

**Headers**

```http
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json
```

**Example Request Body**

```json
{
  "name": "WorkSpot Test Cafe",
  "description": "A comfortable workspace for remote workers",
  "category": "cafe",
  "address": "East Legon, Accra",
  "city": "Accra",
  "coordinates": [-0.153, 5.65]
}
```

**Important Rules**

- The user must be authenticated.
- The server assigns `createdBy` from the authenticated user's ID.
- The creator does not automatically become the workspace manager.
- A newly created workspace is unclaimed until a manager submits a claim and an administrator approves it.

### 6.4 Update a Workspace

Updates permitted details of an existing workspace.

**Endpoint**

```http
PATCH /api/spaces/:id
```

**Access:** Assigned workspace manager or admin

**Headers**

```http
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json
```

**Important Rules**

- A manager can update only a workspace assigned to them.
- An administrator can update any workspace.
- Other authenticated users cannot update the workspace.
- The update endpoint does not allow clients to change `manager`, `createdBy`, `verificationStatus`, or `claimDetails`.

**Possible Errors**

| Status Code | Description                                     |
| ----------- | ----------------------------------------------- |
| 400         | Invalid workspace ID or update information      |
| 401         | Authentication required or invalid token        |
| 403         | User is not authorized to update this workspace |
| 404         | Workspace not found                             |
| 500         | Internal server error                           |

### 6.5 Delete a Workspace

Deletes an existing workspace.

**Endpoint**

```http
DELETE /api/spaces/:id
```

**Access:** Admin only

**Headers**

```http
Authorization: Bearer YOUR_JWT_TOKEN
```

**Important Rule:** Workspace creators and managers cannot delete workspaces. Only an administrator can perform this operation.

**Possible Errors**

| Status Code | Description                                  |
| ----------- | -------------------------------------------- |
| 400         | Invalid workspace ID                         |
| 401         | Authentication required or invalid token     |
| 403         | Only an administrator can delete a workspace |
| 404         | Workspace not found                          |
| 500         | Internal server error                        |

### 6.6 Submit a Workspace Claim

Allows an authenticated manager to request assignment to an unclaimed workspace.

**Endpoint**

```http
POST /api/spaces/:id/claim
```

**Access:** Authenticated managers only

**Headers**

```http
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json
```

**Request Body**

```json
{
  "phoneNumber": "0240000000",
  "proofDocumentUrl": "https://example.com/workspace-proof",
  "notes": "I manage this workspace and am submitting evidence for verification."
}
```

The phone number and proof URL above are illustrative test values. Use appropriate real information and a valid evidence URL when using the API for an actual claim.

**Successful Response — 201 Created**

Returns the updated workspace with:

- `verificationStatus: "pending"`
- `manager: null`
- `claimDetails.applicant` set to the authenticated manager's user ID.
- Claim contact details, proof URL, notes, and submission timestamp recorded.
- Review fields remain unset until an administrator reviews the claim.

**Important Rules**

- The requester must be authenticated and have the `manager` role.
- The workspace must have no assigned manager.
- The workspace verification status must be `unclaimed` or `rejected`.
- A manager cannot claim a workspace that already has a pending or verified claim.
- Submitting a claim does not immediately assign the manager.

**Possible Errors**

| Status Code | Description                                                               |
| ----------- | ------------------------------------------------------------------------- |
| 400         | Invalid workspace ID or missing/invalid claim information                 |
| 401         | Authentication required or invalid token                                  |
| 403         | The authenticated user is not a manager                                   |
| 404         | Workspace not found                                                       |
| 409         | Workspace is already assigned, or its claim cannot currently be submitted |
| 500         | Internal server error                                                     |

### 6.7 Review a Workspace Claim

Allows an administrator to approve or reject a pending workspace claim.

**Endpoint**

```http
PATCH /api/spaces/:id/claim/review
```

**Access:** Admin only

**Headers**

```http
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json
```

**Request Body — Approve**

```json
{
  "decision": "approve"
}
```

**Request Body — Reject**

```json
{
  "decision": "reject"
}
```

**Successful Response — 200 OK**

Returns the updated workspace and claim details.

When approved:

- `verificationStatus` becomes `verified`.
- `manager` is assigned to the claim applicant.
- `claimDetails.reviewedBy` records the administrator's user ID.
- `claimDetails.reviewedAt` records the review timestamp.

When rejected:

- `verificationStatus` becomes `rejected`.
- `manager` remains `null`.
- The administrator and review timestamp are recorded.
- A manager may submit a new claim later.

**Important Rules**

- Only an administrator can review claims.
- Only claims with `verificationStatus: "pending"` can be reviewed.
- A claim cannot be reviewed more than once.
- The decision must be either `approve` or `reject`.

**Possible Errors**

| Status Code | Description                                       |
| ----------- | ------------------------------------------------- |
| 400         | Invalid workspace ID or decision                  |
| 401         | Authentication required or invalid token          |
| 403         | Only an administrator can review workspace claims |
| 404         | Workspace not found                               |
| 409         | No pending claim is available for review          |
| 500         | Internal server error                             |

---

## 7. Live Workspace Status

Live status endpoints are mounted under:

```text
/api/status
```

Users can submit reports describing the current conditions of a workspace.

The status information includes:

| Field            | Accepted Values                          |
| ---------------- | ---------------------------------------- |
| `powerStatus`    | `available`, `unavailable`, `unknown`    |
| `internetStatus` | `fast`, `slow`, `unavailable`, `unknown` |
| `occupancy`      | `low`, `moderate`, `high`, `full`        |
| `noiseLevel`     | `quiet`, `moderate`, `loud`              |

Status reports are automatically assigned a two-hour expiry period by the server.

### 7.1 Submit a Status Report

Submits a new report or updates the authenticated user's existing active pending report for the same workspace.

**Endpoint**

```http
POST /api/status/:spaceId
```

**Access:** Authenticated users

**Headers**

```http
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json
```

**Request Body**

```json
{
  "powerStatus": "available",
  "internetStatus": "fast",
  "occupancy": "moderate",
  "noiseLevel": "quiet"
}
```

**Successful Response**

- `201 Created` when a new report is created.
- `200 OK` when an existing pending report is updated.

**Important Rules**

- Any authenticated user can submit a status report.
- The reporting user is identified using the authentication token.
- The server assigns the report timestamp.
- The server sets the report expiry to two hours after submission.
- Users cannot submit reports on behalf of other users.
- Older duplicate active reports from the same user for the same workspace are cleaned up.
- A previously verified report is not overwritten. A new report is created instead.

### 7.2 Get the Latest Workspace Status

Retrieves the latest consensus status for a workspace.

**Endpoint**

```http
GET /api/status/:spaceId
```

**Access:** Public

**Successful Response — 200 OK**

Returns the latest calculated status for the workspace, including:

- The number of active reports.
- The consensus value for each status field.
- Confidence scores.
- Reliability information.

The consensus calculation considers the reporters' trust scores and the freshness of their reports.

### 7.3 Get All Active Status Reports

Retrieves all active reports for a specific workspace.

**Endpoint**

```http
GET /api/status/:spaceId/reports
```

**Access:** Public

**Successful Response — 200 OK**

Returns active reports, including available reporter information such as name and trust score.

**Important:** Expired reports are excluded from active status results. MongoDB's TTL index also removes expired documents asynchronously.

---

## 8. Status Report Verification

Status report verification allows authorized workspace managers and administrators to evaluate whether a submitted report is accurate or inaccurate.

Verification affects the reporting user's trust score.

### Verification Rules

1. Only an assigned workspace manager or an administrator can verify a report.
2. A user cannot verify their own report.
3. A report can only be verified once.
4. Only active, pending reports can be verified.
5. Verification and trust-score adjustment are performed together in a database transaction.
6. A successful verification records the verifier and verification timestamp.

### 8.1 Verify a Status Report

**Endpoint**

```http
PATCH /api/status/verify/:reportId
```

**Access:**

- Assigned workspace managers.
- Administrators.

**Headers**

```http
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json
```

**Request Body — Accurate Report**

```json
{
  "decision": "accurate"
}
```

**Request Body — Inaccurate Report**

```json
{
  "decision": "inaccurate"
}
```

### Successful Response — 200 OK

Example: Accurate report

```json
{
  "message": "Status report verified successfully",
  "result": {
    "reportId": "REPORT_ID",
    "verificationStatus": "accurate",
    "verifiedBy": "VERIFIER_USER_ID",
    "verifiedAt": "2026-12-04T15:44:14.885Z",
    "previousTrustScore": 50,
    "newTrustScore": 55,
    "scoreChange": 5
  }
}
```

Example: Inaccurate report

```json
{
  "message": "Status report verified successfully",
  "result": {
    "reportId": "REPORT_ID",
    "verificationStatus": "inaccurate",
    "verifiedBy": "VERIFIER_USER_ID",
    "verifiedAt": "2026-12-04T15:38:32.475Z",
    "previousTrustScore": 50,
    "newTrustScore": 40,
    "scoreChange": -10
  }
}
```

### Possible Errors

| Status Code | Description                                                                              |
| ----------- | ---------------------------------------------------------------------------------------- |
| 400         | Invalid decision or report has expired                                                   |
| 401         | Authentication required or invalid token                                                 |
| 403         | User is not authorized to verify the report, or is attempting to verify their own report |
| 404         | Status report or workspace not found                                                     |
| 409         | Status report has already been verified                                                  |
| 500         | Internal server error                                                                    |

**Important:** If a report has expired but its document still exists, the API returns `400`. If the report has already been deleted by MongoDB's TTL process, the API returns `404`.

---

## 9. Trust Score System

WorkSpot uses a trust-score system to help determine how much weight should be given to reports submitted by users.

Every new user starts with a trust score of `50`.

### 9.1 Trust Score Adjustments

| Verification Decision | Trust Score Adjustment |
| --------------------- | ---------------------: |
| Accurate report       |                     +5 |
| Inaccurate report     |                    -10 |
| Unverified report     |              No change |

### 9.2 Trust Score Limits

Trust scores must remain between `0` and `100`.

```text
Minimum trust score: 0
Maximum trust score: 100
Default trust score: 50
```

The score cannot exceed 100 or fall below 0.

Examples:

| Previous Score | Decision   | New Score |
| -------------: | ---------- | --------: |
|             50 | Accurate   |        55 |
|             50 | Inaccurate |        40 |
|            100 | Accurate   |       100 |
|              0 | Inaccurate |         0 |

### 9.3 Trust Score Rules

- New users start with a score of 50.
- Accurate verification increases the score by 5.
- Inaccurate verification decreases the score by 10.
- Unverified reports do not affect trust scores.
- A report can only trigger one trust-score adjustment.
- Trust scores are restricted to the range 0–100.
- Agreement with the majority of reports does not automatically change a user's trust score.

---

## 10. Status Consensus and Report Freshness

WorkSpot calculates workspace status using active reports.

The consensus calculator considers two factors:

### 10.1 Reporter Trust Score

Reports submitted by users with higher trust scores receive greater weight.

### 10.2 Report Freshness

Newer reports receive greater weight than older reports.

The current freshness calculation uses a 60-minute half-life.

This means that a report's freshness weight decreases as it becomes older.

### 10.3 Consensus Results

The API classifies consensus results into the following categories:

| Status        | Meaning                                                         |
| ------------- | --------------------------------------------------------------- |
| `reliable`    | The winning value has more than 60% of the total report weight. |
| `uncertain`   | The winning value has 60% or less of the total report weight.   |
| `conflicting` | Two or more values have equal highest weights.                  |
| `no_data`     | No usable report values are available.                          |

**Note:** Confidence is a weighted-agreement score. It is not a guarantee that the reported condition is objectively correct.

---

## 11. Middleware and Access Control

WorkSpot uses middleware to protect routes and enforce user permissions.

### 11.1 Authentication Middleware

The authentication middleware:

1. Extracts the JWT from the Authorization header.
2. Verifies the token using the application's JWT secret.
3. Retrieves the corresponding user.
4. Attaches the authenticated user to the request object.
5. Allows the request to continue.

If authentication fails, the request is rejected with `401 Unauthorized`.

### 11.2 Role-Based Access Middleware

Role-based middleware checks whether an authenticated user has the required role.

For example:

```js
router.get(
  "/admin-test",
  protect,
  authorizeRoles("admin"),
  adminTestController,
);
```

A user who does not have the required role receives `403 Forbidden`.

### 11.3 Workspace-Specific Authorization

Some operations require more than a general role.

For workspace management:

- Any authenticated user can create a workspace listing.
- Creating a listing does not automatically assign the creator as its manager.
- Only the manager assigned to a workspace or an administrator can update its details.
- Only administrators can delete workspaces.
- Authenticated users with the `manager` role can submit claims for eligible unclaimed or rejected workspaces.
- Only administrators can approve or reject pending workspace claims.
- A manager is assigned to a workspace only after an administrator approves the claim.

For status report verification:

- Administrators can verify reports across workspaces.
- Managers can verify reports only for workspaces assigned to them.
- Reporters cannot verify their own reports.

These workspace-specific checks are enforced in the relevant controllers.

---

## 12. Integration Notes

### 12.1 Content Type

For requests containing JSON, include:

```http
Content-Type: application/json
```

### 12.2 Protected Requests

For protected endpoints, include:

```http
Authorization: Bearer YOUR_JWT_TOKEN
```

### 12.3 HTTP Status Codes

| Code | Meaning                                                                                      |
| ---- | -------------------------------------------------------------------------------------------- |
| 200  | Request successful                                                                           |
| 201  | Resource successfully created                                                                |
| 400  | Bad request or invalid input                                                                 |
| 401  | Authentication required or invalid                                                           |
| 403  | Insufficient permissions                                                                     |
| 404  | Resource not found                                                                           |
| 409  | Conflict, such as duplicate registration, an unavailable claim state, or repeat verification |
| 500  | Internal server error                                                                        |

### 12.4 Important Security Considerations

- Passwords are hashed before storage.
- Password fields are excluded from normal user queries.
- JWT secrets must be stored in environment variables.
- `.env` files must not be committed to GitHub.
- Users cannot assign themselves administrative roles through profile updates.
- Workspace ownership is assigned using the authenticated user's ID.
- Trust scores are adjusted only through authorized report verification.

---

## 13. Environment Configuration

The backend uses environment variables for sensitive configuration.

Example `.env` structure:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
```

**Security Warning:** Never commit your actual `.env` file or expose database credentials and JWT secrets in public repositories.

---

## 14. Running the API Locally

### Install Dependencies

```bash
npm install
```

### Start Development Server

```bash
npm run dev
```

### Start Production Server

```bash
npm start
```

### Test the API

The API can be tested using tools such as Postman or Insomnia.

Base URL:

```text
http://localhost:5000
```

---

## 15. Conclusion

The WorkSpot API provides the backend functionality required for user authentication, workspace management, live status reporting, report verification, and trust-score management.

Its authentication and authorization mechanisms help protect user accounts and workspace operations, while the status reporting and consensus system provides a foundation for delivering useful, up-to-date workspace information.
