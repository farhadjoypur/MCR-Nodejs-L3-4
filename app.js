const express = require('express');
const kue = require('kue');
const redis = require('redis');
const axios = require('axios');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Redis client setup
const redisClient = redis.createClient({
  host: 'localhost',
  port: 6379
});

redisClient.on('error', (err) => {
  console.error('Redis Client Error:', err);
});

redisClient.on('connect', () => {
  console.log('Connected to Redis');
});

// Kue job queue setup
const queue = kue.createQueue({
  redis: {
    host: 'localhost',
    port: 6379
  }
});

// In-memory storage for job results (in production, use a proper database)
const jobResults = new Map();

// Job creation endpoint
app.get('/create/:url(*)', async (req, res) => {
  try {
    const url = req.params.url;
    
    // Validate URL
    if (!url || (!url.startsWith('http://') && !url.startsWith('https://'))) {
      return res.status(400).json({ 
        error: 'Invalid URL. Please provide a valid URL starting with http:// or https://' 
      });
    }

    // Create a new job
    const job = queue.create('url-fetch', {
      url: url,
      timestamp: new Date().toISOString()
    })
    .priority('normal')
    .attempts(3)
    .backoff({ delay: 5000, type: 'exponential' })
    .save();

    // Store job info
    jobResults.set(job.id, {
      id: job.id,
      url: url,
      status: 'pending',
      result: null,
      error: null,
      createdAt: new Date().toISOString()
    });

    res.json({ 
      message: `Your new id for the url is ${job.id}`,
      jobId: job.id,
      url: url
    });

  } catch (error) {
    console.error('Error creating job:', error);
    res.status(500).json({ error: 'Failed to create job' });
  }
});

// Job status endpoint
app.get('/status/:id', async (req, res) => {
  try {
    const jobId = parseInt(req.params.id);
    
    if (isNaN(jobId)) {
      return res.status(400).json({ error: 'Invalid job ID' });
    }

    const jobData = jobResults.get(jobId);
    
    if (!jobData) {
      return res.status(404).json({ error: 'Job not found' });
    }

    // Check job status in Kue
    kue.Job.get(jobId, (err, job) => {
      if (err) {
        return res.status(404).json({ error: 'Job not found in queue' });
      }

      if (job.state() === 'complete') {
        res.json({
          status: 'completed',
          jobId: jobId,
          url: jobData.url,
          result: jobData.result,
          completedAt: jobData.completedAt
        });
      } else if (job.state() === 'failed') {
        res.json({
          status: 'failed',
          jobId: jobId,
          url: jobData.url,
          error: jobData.error || 'Job failed'
        });
      } else {
        res.json({
          status: 'running',
          message: 'This task is still running',
          jobId: jobId,
          url: jobData.url
        });
      }
    });

  } catch (error) {
    console.error('Error checking job status:', error);
    res.status(500).json({ error: 'Failed to check job status' });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    redis: redisClient.connected ? 'connected' : 'disconnected'
  });
});

// Process jobs
queue.process('url-fetch', async (job, done) => {
  try {
    const { url } = job.data;
    console.log(`Processing job ${job.id} for URL: ${url}`);

    // Update job status to active
    const jobData = jobResults.get(job.id);
    if (jobData) {
      jobData.status = 'active';
      jobData.startedAt = new Date().toISOString();
    }

    // Fetch the URL
    const response = await axios.get(url, {
      timeout: 30000, // 30 second timeout
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; TaskQueueBot/1.0)'
      }
    });

    // Store the result
    const result = {
      html: response.data,
      statusCode: response.status,
      headers: response.headers,
      fetchedAt: new Date().toISOString()
    };

    // Update job result
    if (jobData) {
      jobData.status = 'completed';
      jobData.result = result;
      jobData.completedAt = new Date().toISOString();
    }

    console.log(`Job ${job.id} completed successfully`);
    done();

  } catch (error) {
    console.error(`Job ${job.id} failed:`, error.message);
    
    // Update job with error
    const jobData = jobResults.get(job.id);
    if (jobData) {
      jobData.status = 'failed';
      jobData.error = error.message;
      jobData.failedAt = new Date().toISOString();
    }

    done(error);
  }
});

// Error handling for job processing
queue.on('error', (err) => {
  console.error('Queue error:', err);
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`Create job: http://localhost:${PORT}/create/www.example.com`);
  console.log(`Check status: http://localhost:${PORT}/status/{jobId}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('Shutting down gracefully...');
  redisClient.quit();
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('Shutting down gracefully...');
  redisClient.quit();
  process.exit(0);
});
