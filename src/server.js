require('dotenv').config();
const path = require('path');
const app = require('./app');
const { initDatabase } = require('./services/dbInit');
const { initializeFirebase } = require('./services/firebaseService');
const { initializeAudioProcessor } = require('./services/audioProcessor');

const PORT = process.env.PORT || 3000;

// Initialize audio processor before starting the server
async function startServer() {
  try {
    await initializeAudioProcessor();
    
    app.listen(PORT, async () => {
  // eslint-disable-next-line no-console
  console.log(`Server listening on http://localhost:${PORT} (docs at /docs)`);
  try {
    await initDatabase();
    // eslint-disable-next-line no-console
    console.log('[dbInit] Database initialized');
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[dbInit] Failed to initialize database', e.message);
  }
  
  try {
    initializeFirebase();
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[firebase] Failed to initialize Firebase', e.message);
  }
    });
  } catch (error) {
    console.error('[Server] Failed to start server:', error.message);
    process.exit(1);
  }
}

// Start the server
startServer();

