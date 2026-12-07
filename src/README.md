# Mergington High School Activities API

A super simple FastAPI application that allows students to view and sign up for extracurricular activities.

## Features

- View all available extracurricular activities
- Sign up for activities
- View active announcements and, when signed in, manage all announcements

## Getting Started

1. Start MongoDB on `localhost:27017` and install the dependencies from the repository root:

   ```
   pip install -r requirements.txt
   ```

2. Run the application from the repository root:

   ```
   uvicorn src.app:app --reload
   ```

3. Open your browser and go to:
   - API documentation: http://localhost:8000/docs
   - Alternative documentation: http://localhost:8000/redoc

## API Endpoints

| Method | Endpoint                                                          | Description                                                         |
| ------ | ----------------------------------------------------------------- | ------------------------------------------------------------------- |
| GET    | `/activities`                                                     | Get all activities with their details and current participant count |
| POST   | `/activities/{activity_name}/signup?email=student@mergington.edu` | Sign up for an activity                                             |
| POST   | `/auth/login`                                                     | Sign in with a JSON `username` and `password`; sets a session cookie |
| GET    | `/auth/check-session`                                             | Check the current session cookie                                    |
| POST   | `/auth/logout`                                                    | Revoke the current session                                          |
| GET    | `/announcements`                                                  | List currently active announcements                                 |
| GET    | `/announcements/all`                                              | List all announcements (signed in)                                  |
| POST   | `/announcements`                                                  | Create an announcement (signed in)                                  |
| PUT    | `/announcements/{id}`                                             | Update an announcement (signed in)                                  |
| DELETE | `/announcements/{id}`                                             | Delete an announcement (signed in)                                  |

## Data Model

The application uses a simple data model with meaningful identifiers:

1. **Activities** - Uses activity name as identifier:

   - Description
   - Schedule
   - Maximum number of participants allowed
   - List of student emails who are signed up

2. **Announcements** - A message (up to 500 characters), optional `start_date`,
   and required `expiration_date`, both in `YYYY-MM-DD` format. Dates are
   inclusive UTC calendar days. An example is added once during initialization;
   deleting it does not recreate it.

Data and authenticated sessions are stored in MongoDB. Sessions expire after
12 hours. Use HTTPS in deployment so the session cookie is marked secure.
