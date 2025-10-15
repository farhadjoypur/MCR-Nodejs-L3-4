const kue = require('kue');
const axios = require('axios');

// Kue job queue setup
const queue = kue.createQueue({
  redis: {
    host: 'localhost',
    port: 6379
  }
});

// In-memory storage for job results (shared with main app)
// In production, use a proper database
const jobResults = new Map();

console.log('🔧 Starting job worker...');

// Process URL fetch jobs
queue.process('url-fetch', async (job, done) => {
  try {
    const { url } = job.data;
    console.log(`🔄 Processing job ${job.id} for URL: ${url}`);

    // Update job status to active
    const jobData = jobResults.get(job.id);
    if (jobData) {
      jobData.status = 'active';
      jobData.startedAt = new Date().toISOString();
    }

    // Fetch the URL with proper error handling
    const response = await axios.get(url, {
      timeout: 30000, // 30 second timeout
      maxRedirects: 5,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; TaskQueueBot/1.0)',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Accept-Encoding': 'gzip, deflate',
        'Connection': 'keep-alive'
      }
    });

    // Store the result
    const result = {
      html: response.data,
      statusCode: response.status,
      headers: response.headers,
      url: response.config.url,
      fetchedAt: new Date().toISOString(),
      contentLength: response.data.length
    };

    // Update job result
    if (jobData) {
      jobData.status = 'completed';
      jobData.result = result;
      jobData.completedAt = new Date().toISOString();
    }

    console.log(`✅ Job ${job.id} completed successfully (${result.contentLength} bytes)`);
    done();

  } catch (error) {
    console.error(`❌ Job ${job.id} failed:`, error.message);
    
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
  console.error('🚨 Queue error:', err);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('🛑 Shutting down worker gracefully...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('🛑 Shutting down worker gracefully...');
  process.exit(0);
});

console.log('✅ Worker started and ready to process jobs');
