# Task Queue Challenge

A job queue system that fetches data from URLs and stores results in a database using Redis and Kue.

## Features

- ✅ REST API for creating jobs and checking status
- ✅ Redis-backed job queue using Kue
- ✅ Automatic URL fetching with error handling
- ✅ Real-time job status tracking
- ✅ Graceful shutdown handling
- ✅ Health check endpoint

## Prerequisites

- Node.js (v14 or higher)
- npm or yarn

## Installation

1. Install dependencies:
```bash
npm install
```

2. Start the application (no Redis required):
```bash
npm start
# or for development with auto-restart:
npm run dev
```

## Usage

### Creating a Job

Submit a URL to create a new job:

```bash
curl localhost:5000/create/www.google.com
```

Or visit in browser:
```
http://localhost:5000/create/www.google.com
```

Response:
```json
{
  "message": "Your new id for the url is 7",
  "jobId": 7,
  "url": "www.google.com"
}
```

### Checking Job Status

Check the status of a job using its ID:

```bash
curl localhost:5000/status/7
```

**If job is still running:**
```json
{
  "status": "running",
  "message": "This task is still running",
  "jobId": 7,
  "url": "www.google.com"
}
```

**If job is completed:**
```json
{
  "status": "completed",
  "jobId": 7,
  "url": "www.google.com",
  "result": {
    "html": "<!DOCTYPE html>...",
    "statusCode": 200,
    "headers": {...},
    "fetchedAt": "2024-01-01T12:00:00.000Z"
  },
  "completedAt": "2024-01-01T12:00:05.000Z"
}
```

### Health Check

Check if the system is running:

```bash
curl localhost:5000/health
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/create/:url` | Create a new job for the specified URL |
| GET | `/status/:id` | Get the status and result of a job |
| GET | `/health` | Health check endpoint |

## Testing

Run the test suite:

```bash
npm test
```

This will test:
- Health check functionality
- Job creation
- Job status checking
- URL fetching
- Error handling

## Architecture

- **Express.js**: Web framework for REST API
- **Redis**: Database for job queue and caching
- **Kue**: Priority job queue built on Redis
- **Axios**: HTTP client for fetching URLs
- **In-memory storage**: Job results storage (can be replaced with database)

## Job Processing

1. User submits URL via `/create/:url`
2. System creates a Kue job with priority "normal"
3. Worker processes the job asynchronously
4. Worker fetches the URL content using Axios
5. Result is stored in memory (can be extended to database)
6. User can check status via `/status/:id`

## Error Handling

- Invalid URLs are rejected with 400 status
- Job failures are tracked and reported
- Network timeouts (30 seconds) prevent hanging requests
- Graceful shutdown on SIGTERM/SIGINT

## Development

For development with auto-restart:

```bash
npm run dev
```

## Production Considerations

- Replace in-memory storage with persistent database (MongoDB, PostgreSQL)
- Add authentication and rate limiting
- Implement job retry policies
- Add monitoring and logging
- Scale workers horizontally
- Add job priority management
