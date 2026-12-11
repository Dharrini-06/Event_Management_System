# Event Management Module

## 1. Overview

The Event Management Module is responsible for creating, managing, updating and displaying events in the Event Management System.

It allows users to explore available events and administrators to manage event information.

## 2. Features

- Create new events.
- View all available events.
- View individual event details.
- Update existing event information.
- Delete events.
- Search for events.
- Filter events by category.
- Manage event dates and venues.
- Display event descriptions and details.

## 3. Event Information

Each event contains the following details:

| Field | Description |
|---|---|
| eventName | Name of the event |
| description | Event description |
| category | Event category |
| date | Event date |
| time | Event time |
| venue | Event location |
| createdBy | Administrator who created the event |

## 4. Event Management Operations

### Create Event
Administrators can create new events by providing the required event details.

### View Events
Users can view the list of available events.

### Update Event
Administrators can modify existing event information.

### Delete Event
Administrators can delete events that are no longer required.

### Search Events
Users can search for events using event names or categories.

## 5. API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /api/events | Create an event |
| GET | /api/events | Retrieve all events |
| GET | /api/events/:id | Retrieve an event by ID |
| PUT | /api/events/:id | Update an event |
| DELETE | /api/events/:id | Delete an event |

## 6. Access Control

- ADMIN: Can create, update and delete events.
- USER: Can view available events and event details.

## 7. Technologies Used

- React.js
- Node.js
- Express.js
- MongoDB
- Mongoose
- JavaScript

## 8. Expected Outcome

The Event Management Module provides an organized way to create, display and manage events through a centralized application.