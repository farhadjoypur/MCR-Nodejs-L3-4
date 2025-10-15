const express = require('express');
const axios = require('axios');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// In-memory job storage (no Redis required)
const jobs = new Map();
let nextJobId = 1;

// Job processing queue
const jobQueue = [];
let isProcessing = false;

// Process jobs from the queue
async function processJobQueue() {
  if (isProcessing || jobQueue.length === 0) {
    return;
  }

  isProcessing = true;
  
  while (jobQueue.length > 0) {
    const jobId = jobQueue.shift();
    const job = jobs.get(jobId);
    
    if (!job) continue;

    try {
      console.log(`🔄 Processing job ${jobId} for URL: ${job.url}`);
      
      // Update job status
      job.status = 'active';
      job.startedAt = new Date().toISOString();

      // Fetch the URL
      const response = await axios.get(job.url, {
        timeout: 30000, // 30 second timeout
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; TaskQueueBot/1.0)'
        }
      });

      // Store the result
      job.status = 'completed';
      job.result = {
        html: response.data,
        statusCode: response.status,
        headers: response.headers,
        fetchedAt: new Date().toISOString(),
        contentLength: response.data.length
      };
      job.completedAt = new Date().toISOString();

      console.log(`✅ Job ${jobId} completed successfully (${job.result.contentLength} bytes)`);

    } catch (error) {
      console.error(`❌ Job ${jobId} failed:`, error.message);
      
      job.status = 'failed';
      job.error = error.message;
      job.failedAt = new Date().toISOString();
    }
  }

  isProcessing = false;
}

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
    const jobId = nextJobId++;
    const job = {
      id: jobId,
      url: url,
      status: 'pending',
      result: null,
      error: null,
      createdAt: new Date().toISOString()
    };

    jobs.set(jobId, job);
    jobQueue.push(jobId);

    // Process jobs asynchronously
    setImmediate(processJobQueue);

    res.json({ 
      message: `Your new id for the url is ${jobId}`,
      jobId: jobId,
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

    const job = jobs.get(jobId);
    
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }

    if (job.status === 'completed') {
      res.json({
        status: 'completed',
        jobId: jobId,
        url: job.url,
        result: job.result,
        completedAt: job.completedAt
      });
    } else if (job.status === 'failed') {
      res.json({
        status: 'failed',
        jobId: jobId,
        url: job.url,
        error: job.error || 'Job failed'
      });
    } else {
      res.json({
        status: 'running',
        message: 'This task is still running',
        jobId: jobId,
        url: job.url
      });
    }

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
    jobs: {
      total: jobs.size,
      pending: Array.from(jobs.values()).filter(j => j.status === 'pending').length,
      active: Array.from(jobs.values()).filter(j => j.status === 'active').length,
      completed: Array.from(jobs.values()).filter(j => j.status === 'completed').length,
      failed: Array.from(jobs.values()).filter(j => j.status === 'failed').length
    }
  });
});

// List all jobs endpoint (for debugging)
app.get('/jobs', (req, res) => {
  const jobList = Array.from(jobs.values()).map(job => ({
    id: job.id,
    url: job.url,
    status: job.status,
    createdAt: job.createdAt,
    completedAt: job.completedAt
  }));
  
  res.json({
    jobs: jobList,
    total: jobList.length
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
  console.log(`🔗 Create job: http://localhost:${PORT}/create/www.example.com`);
  console.log(`📋 Check status: http://localhost:${PORT}/status/{jobId}`);
  console.log(`📝 List jobs: http://localhost:${PORT}/jobs`);
  console.log('');
  console.log('✅ No Redis required - using in-memory queue!');
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('🛑 Shutting down gracefully...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('🛑 Shutting down gracefully...');
  process.exit(0);
});
