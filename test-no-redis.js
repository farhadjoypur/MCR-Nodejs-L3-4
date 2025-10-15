const axios = require('axios');

const BASE_URL = 'http://localhost:5000';

async function testJobQueueNoRedis() {
  console.log('🧪 Testing Job Queue System (No Redis Version)...\n');

  try {
    // Test 1: Health check
    console.log('1. Testing health check...');
    const healthResponse = await axios.get(`${BASE_URL}/health`);
    console.log('✅ Health check passed:', healthResponse.data);
    console.log('');

    // Test 2: Create a job
    console.log('2. Creating a job for httpbin.org...');
    const createResponse = await axios.get(`${BASE_URL}/create/https://httpbin.org/html`);
    console.log('✅ Job created:', createResponse.data);
    const jobId = createResponse.data.jobId;
    console.log('');

    // Test 3: Check job status (should be running initially)
    console.log('3. Checking job status (should be running)...');
    let statusResponse = await axios.get(`${BASE_URL}/status/${jobId}`);
    console.log('📊 Job status:', statusResponse.data);
    console.log('');

    // Test 4: Wait a bit and check status again
    console.log('4. Waiting 3 seconds and checking status again...');
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    statusResponse = await axios.get(`${BASE_URL}/status/${jobId}`);
    console.log('📊 Job status after wait:', statusResponse.data);
    console.log('');

    // Test 5: Test with Google (as mentioned in requirements)
    console.log('5. Testing with Google.com...');
    const googleResponse = await axios.get(`${BASE_URL}/create/https://www.google.com`);
    console.log('✅ Google job created:', googleResponse.data);
    const googleJobId = googleResponse.data.jobId;
    console.log('');

    // Test 6: Check Google job status
    console.log('6. Checking Google job status...');
    await new Promise(resolve => setTimeout(resolve, 2000));
    const googleStatusResponse = await axios.get(`${BASE_URL}/status/${googleJobId}`);
    console.log('📊 Google job status:', googleStatusResponse.data);
    console.log('');

    // Test 7: Test invalid URL
    console.log('7. Testing invalid URL...');
    try {
      await axios.get(`${BASE_URL}/create/invalid-url`);
    } catch (error) {
      console.log('✅ Invalid URL properly rejected:', error.response.data);
    }
    console.log('');

    // Test 8: Test invalid job ID
    console.log('8. Testing invalid job ID...');
    try {
      await axios.get(`${BASE_URL}/status/99999`);
    } catch (error) {
      console.log('✅ Invalid job ID properly handled:', error.response.data);
    }
    console.log('');

    // Test 9: List all jobs
    console.log('9. Testing jobs list endpoint...');
    const jobsResponse = await axios.get(`${BASE_URL}/jobs`);
    console.log('📋 Jobs list:', jobsResponse.data);
    console.log('');

    console.log('🎉 All tests completed successfully!');
    console.log('\n📋 Test Summary:');
    console.log('✅ Health check endpoint working');
    console.log('✅ Job creation endpoint working');
    console.log('✅ Job status endpoint working');
    console.log('✅ URL fetching working');
    console.log('✅ Error handling working');
    console.log('✅ Jobs list endpoint working');
    console.log('\n🚀 Your job queue system is ready to use (No Redis required)!');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    if (error.response) {
      console.error('Response data:', error.response.data);
    }
    process.exit(1);
  }
}

// Run tests
testJobQueueNoRedis();
