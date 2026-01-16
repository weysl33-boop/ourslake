async function generateMusicCallback(req, res, next) {
  try {
    // Log the complete raw callback data
    console.log('=== MUSIC CALLBACK RAW DATA ===');
    console.log('Full request body:', JSON.stringify(req.body, null, 2));
    console.log('Request headers:', JSON.stringify(req.headers, null, 2));
    console.log('Request method:', req.method);
    console.log('Request URL:', req.url);
    console.log('================================');
    
    const { code, msg, data } = req.body;
    
    // Handle missing msg field
    const message = msg || 'No message provided';
    
    console.log('Received music generation callback:', {
      taskId: data.task_id,
      callbackType: data.callbackType,
      status: code,
      message: message
    });
    
    // Log the parsed data structure
    console.log('Parsed callback data:', {
      code: code,
      msg: message,
      data: data,
      dataKeys: data ? Object.keys(data) : 'no data',
      dataDataKeys: data && data.data ? Object.keys(data.data) : 'no data.data',
      dataDataLength: data && data.data ? (Array.isArray(data.data) ? data.data.length : 'not array') : 'no data.data'
    });
    
    const taskId = data.task_id;
    const status = code === 200 && data.callbackType === 'complete' ? 'completed' : 'failed';
    const result = data.data || null;
    
    // Process the music data to ensure it has all required fields
    let processedResult = null;
    if (result && Array.isArray(result)) {
      console.log('Processing music data array with', result.length, 'tracks');
      console.log('Raw music data:', JSON.stringify(result, null, 2));
      
      processedResult = result.map((music, index) => {
        console.log(`Processing music track ${index + 1}:`, JSON.stringify(music, null, 2));
        
        // Generate a unique ID based on the audio URL or create a new one
        const audioUrl = music.audio_url || music.audioUrl || '';
        const uniqueId = audioUrl ? 
          audioUrl.split('/').pop().split('.')[0] || `generated_${Date.now()}_${index}` :
          `generated_${Date.now()}_${index}_${Math.random().toString(36).substr(2, 9)}`;
        
        const processed = {
          id: music.id || uniqueId,
          tags: music.tags || '',
          title: music.title || 'Untitled',
          prompt: music.prompt || '',
          audioUrl: audioUrl,
          duration: music.duration || 0,
          imageUrl: music.image_url || music.imageUrl || '',
          modelName: music.modelName || music.model_name || 'chirp-v4',
          createTime: music.createTime || music.create_time || Date.now(),
          sourceAudioUrl: music.sourceAudioUrl || music.source_audio_url || audioUrl,
          sourceImageUrl: music.sourceImageUrl || music.source_image_url || music.image_url || music.imageUrl || '',
          streamAudioUrl: music.streamAudioUrl || music.stream_audio_url || '',
          sourceStreamAudioUrl: music.sourceStreamAudioUrl || music.source_stream_audio_url || music.sourceAudioUrl || music.source_audio_url || audioUrl
        };
        
        console.log(`Processed music track ${index + 1}:`, JSON.stringify(processed, null, 2));
        return processed;
      });
      
      console.log('Final processed result:', JSON.stringify(processedResult, null, 2));
    } else {
      console.log('No music data to process or data is not an array:', {
        result: result,
        isArray: Array.isArray(result),
        type: typeof result
      });
    }
    
    if (code === 200) {
      // Task completed successfully
      console.log('Music generation completed');
      const musicData = data.data || [];
      
      console.log(`Generated ${musicData.length} music tracks:`);
      musicData.forEach((music, index) => {
        console.log(`Music ${index + 1}:`);
        console.log(`  Title: ${music.title}`);
        console.log(`  Duration: ${music.duration} seconds`);
        console.log(`  Tags: ${music.tags}`);
        console.log(`  Audio URL: ${music.audio_url}`);
        console.log(`  Cover URL: ${music.image_url}`);
      });
      
    } else {
      // Task failed
      console.log('Music generation failed:', msg);
      
      // Handle failure cases...
      if (code === 400) {
        console.log('Parameter error or content violation');
      } else if (code === 451) {
        console.log('File download failed');
      } else if (code === 500) {
        console.log('Server internal error');
      }
      
      // Log the error details
      console.error('Music generation callback error:', {
        taskId,
        code,
        message: message,
        callbackType: data.callbackType,
        timestamp: new Date().toISOString()
      });
    }
    
    if (taskId) {
      const { updateMusicTaskResult, createLog, supabase } = require('../services/supabaseClient');
      const { sendNotificationToTopic } = require('../services/firebaseService');
      const suno = require('../services/sunoClient');
      
      let finalResult = processedResult;
      let dataSource = 'callback';
      
      // Try to fetch task details from Suno API first
      try {
        console.log('Attempting to fetch task details from Suno API for taskId:', taskId);
        const provider = await suno.getMusicDetails(taskId);
        console.log('Suno API response:', JSON.stringify(provider, null, 2));
        
        const code = provider?.code;
        const data = provider?.data || {};
        const sunoData = data?.response?.sunoData || null;
        const isSuccess = code === 200 && (data?.status === 'SUCCESS' || data?.status === 'COMPLETE');
        
        if (sunoData && Array.isArray(sunoData) && sunoData.length > 0) {
          console.log('Successfully fetched data from Suno API, using API data instead of callback data');
          finalResult = sunoData;
          dataSource = 'suno_api';
          
          // Process the Suno API data to ensure it has all required fields
          finalResult = sunoData.map((music, index) => {
            console.log(`Processing Suno API music track ${index + 1}:`, JSON.stringify(music, null, 2));
            
            const processed = {
              id: music.id || `suno_${Date.now()}_${index}_${Math.random().toString(36).substr(2, 9)}`,
              tags: music.tags || '',
              title: music.title || 'Untitled',
              prompt: music.prompt || '',
              audioUrl: music.audioUrl || music.audio_url || '',
              duration: music.duration || 0,
              imageUrl: music.imageUrl || music.image_url || '',
              modelName: music.modelName || music.model_name || 'chirp-v4',
              createTime: music.createTime || music.create_time || Date.now(),
              sourceAudioUrl: music.sourceAudioUrl || music.source_audio_url || music.audioUrl || music.audio_url || '',
              sourceImageUrl: music.sourceImageUrl || music.source_image_url || music.imageUrl || music.image_url || '',
              streamAudioUrl: music.streamAudioUrl || music.stream_audio_url || '',
              sourceStreamAudioUrl: music.sourceStreamAudioUrl || music.source_stream_audio_url || music.sourceAudioUrl || music.source_audio_url || music.audioUrl || music.audio_url || ''
            };
            
            console.log(`Processed Suno API music track ${index + 1}:`, JSON.stringify(processed, null, 2));
            return processed;
          });
          
          console.log('Final Suno API processed result:', JSON.stringify(finalResult, null, 2));
        } else {
          console.log('Suno API data is empty or invalid, falling back to callback data');
        }
      } catch (apiError) {
        console.log('Failed to fetch from Suno API, using callback data as fallback:', {
          error: apiError.message,
          taskId: taskId
        });
      }
      
      console.log('Updating Supabase with:', {
        taskId: taskId,
        status: status,
        result: finalResult,
        resultType: typeof finalResult,
        resultLength: Array.isArray(finalResult) ? finalResult.length : 'not array',
        dataSource: dataSource
      });
      
      const updateResult = await updateMusicTaskResult({ taskId, status, result: finalResult });
      console.log('Supabase update result:', updateResult);
      
      // Get user_id from the task
      const musicTasksTable = process.env.SUPABASE_TABLE || 'music_tasks';
      const { data: taskData } = await supabase
        .from(musicTasksTable)
        .select('user_id')
        .eq('task_id', taskId)
        .single();
      
      if (taskData && taskData.user_id) {
        const userId = taskData.user_id;
        
        // Log the callback
        await createLog({ 
          userId, 
          log: `Music generation ${status} - Task ID: ${taskId} - Message: ${message} - Data Source: ${dataSource}`,
          group: 'music_callback'
        });
        
        // Send Firebase notification
        const notificationTitle = status === 'completed' 
          ? 'notification_music_ready_title' 
          : 'notification_music_failed_title';
        
        const notificationBody = status === 'completed' 
          ? 'notification_music_ready_body' 
          : 'notification_music_failed_body';
        
        await sendNotificationToTopic(userId, notificationTitle, notificationBody, {
          taskId,
          status,
          type: 'music_generation',
          message: message
        });
      }
    }
    
    // Return 200 status code to confirm callback received
    console.log('Callback processing completed successfully');
    return res.status(200).json({ status: 'received' });
  } catch (err) {
    console.error('Error in music generation callback:', {
      error: err.message,
      stack: err.stack,
      timestamp: new Date().toISOString(),
      body: req.body
    });
    
    // Always return 200 even on errors to ensure we get logs and Suno API doesn't retry
    console.log('Returning 200 status despite error to maintain callback flow');
    return res.status(200).json({ 
      status: 'received_with_error', 
      error: err.message,
      timestamp: new Date().toISOString()
    });
  }
}

async function generateLyricsCallback(req, res, next) {
  try {
    console.log('=== LYRICS CALLBACK RAW DATA ===');
    console.log('Full request body:', JSON.stringify(req.body, null, 2));
    console.log('Request headers:', JSON.stringify(req.headers, null, 2));
    console.log('Request method:', req.method);
    console.log('Request URL:', req.url);
    console.log('================================');
    
    console.log('Lyrics callback processing completed successfully');
    return res.status(200).json({ status: 'received' });
  } catch (err) {
    console.error('Error in lyrics generation callback:', {
      error: err.message,
      stack: err.stack,
      timestamp: new Date().toISOString(),
      body: req.body
    });
    
    // Always return 200 even on errors
    console.log('Returning 200 status despite error to maintain callback flow');
    return res.status(200).json({ 
      status: 'received_with_error', 
      error: err.message,
      timestamp: new Date().toISOString()
    });
  }
}

async function generateMusicVideoCallback(req, res, next) {
  try {
    console.log('=== MUSIC VIDEO CALLBACK RAW DATA ===');
    console.log('Full request body:', JSON.stringify(req.body, null, 2));
    console.log('Request headers:', JSON.stringify(req.headers, null, 2));
    console.log('Request method:', req.method);
    console.log('Request URL:', req.url);
    console.log('====================================');
    
    console.log('Music video callback processing completed successfully');
    return res.status(200).json({ status: 'received' });
  } catch (err) {
    console.error('Error in music video generation callback:', {
      error: err.message,
      stack: err.stack,
      timestamp: new Date().toISOString(),
      body: req.body
    });
    
    // Always return 200 even on errors
    console.log('Returning 200 status despite error to maintain callback flow');
    return res.status(200).json({ 
      status: 'received_with_error', 
      error: err.message,
      timestamp: new Date().toISOString()
    });
  }
}

module.exports = {
  generateMusicCallback,
  generateLyricsCallback,
  generateMusicVideoCallback,
};

