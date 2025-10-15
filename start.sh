#!/bin/bash

echo "🚀 Starting Task Queue System..."

# Check if Redis is running
if ! pgrep -x "redis-server" > /dev/null; then
    echo "⚠️  Redis server is not running. Please start it first:"
    echo "   redis-server"
    echo ""
    echo "Or run: redis-server &"
    exit 1
fi

echo "✅ Redis server is running"

# Install dependencies if node_modules doesn't exist
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
fi

echo "🔧 Starting application..."
echo "📊 Health check: http://localhost:5000/health"
echo "🔗 Create job: http://localhost:5000/create/www.example.com"
echo "📋 Check status: http://localhost:5000/status/{jobId}"
echo ""

# Start the application
npm start
