const { supabase } = require('../services/supabaseClient');

// Get all public musics
async function getPublicMusicsHandler(req, res, next) {
  try {
    if (!supabase) return res.status(500).json({ error: 'supabase_not_configured' });
    
    const table = process.env.SUPABASE_PUBLIC_MUSICS_TABLE || 'public_musics';
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .order('created_at', { ascending: false });
    
    if (error) return res.status(500).json({ error: 'db_error', details: error.message || error });
    return res.json({ data });
  } catch (err) {
    next(err);
  }
}

// Add new public music
async function addPublicMusicHandler(req, res, next) {
  try {
    if (!supabase) return res.status(500).json({ error: 'supabase_not_configured' });
    
    const { user_id, user_name, song_title, song_desc, song_duration, cover_image_url, audio_url, lyrics, song_style } = req.body;
    
    if (!user_id || !song_title || !audio_url) {
      return res.status(400).json({ error: 'user_id, song_title, and audio_url are required' });
    }
    
    const table = process.env.SUPABASE_PUBLIC_MUSICS_TABLE || 'public_musics';
    const { data, error } = await supabase
      .from(table)
      .insert({
        user_id,
        user_name,
        song_title,
        song_desc,
        song_duration,
        cover_image_url,
        audio_url,
        lyrics,
        song_style,
        like_count: 0
      })
      .select();
    
    if (error) return res.status(500).json({ error: 'db_error', details: error.message || error });
    return res.status(201).json({ data: data[0] });
  } catch (err) {
    next(err);
  }
}

// Delete public music
async function deletePublicMusicHandler(req, res, next) {
  try {
    if (!supabase) return res.status(500).json({ error: 'supabase_not_configured' });
    
    const { musicId } = req.params;
    const table = process.env.SUPABASE_PUBLIC_MUSICS_TABLE || 'public_musics';
    
    const { error } = await supabase
      .from(table)
      .delete()
      .eq('id', musicId);
    
    if (error) return res.status(500).json({ error: 'db_error', details: error.message || error });
    return res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

// Like/unlike public music
async function toggleLikeHandler(req, res, next) {
  try {
    if (!supabase) return res.status(500).json({ error: 'supabase_not_configured' });
    
    const { musicId } = req.params;
    const { user_id } = req.body;
    
    if (!user_id) {
      return res.status(400).json({ error: 'user_id is required' });
    }
    
    const publicMusicsTable = process.env.SUPABASE_PUBLIC_MUSICS_TABLE || 'public_musics';
    const likesTable = process.env.SUPABASE_MUSIC_LIKES_TABLE || 'music_likes';
    
    // Check if user already liked this music
    const { data: existingLike, error: likeCheckError } = await supabase
      .from(likesTable)
      .select('id')
      .eq('user_id', user_id)
      .eq('music_id', musicId)
      .single();
    
    if (likeCheckError && likeCheckError.code !== 'PGRST116') {
      return res.status(500).json({ error: 'db_error', details: likeCheckError.message });
    }
    
    let isLiked = false;
    
    if (existingLike) {
      // Unlike: Remove the like
      const { error: deleteError } = await supabase
        .from(likesTable)
        .delete()
        .eq('user_id', user_id)
        .eq('music_id', musicId);
      
      if (deleteError) return res.status(500).json({ error: 'db_error', details: deleteError.message });
      
      // Get current like count and decrease it
      const { data: currentMusic, error: fetchError } = await supabase
        .from(publicMusicsTable)
        .select('like_count')
        .eq('id', musicId)
        .single();
      
      if (fetchError) return res.status(500).json({ error: 'db_error', details: fetchError.message });
      
      const newCount = Math.max(0, (currentMusic.like_count || 0) - 1);
      const { error: updateError } = await supabase
        .from(publicMusicsTable)
        .update({ like_count: newCount })
        .eq('id', musicId);
      
      if (updateError) return res.status(500).json({ error: 'db_error', details: updateError.message });
    } else {
      // Like: Add the like
      const { error: insertError } = await supabase
        .from(likesTable)
        .insert({ user_id, music_id: musicId });
      
      if (insertError) return res.status(500).json({ error: 'db_error', details: insertError.message });
      
      // Get current like count and increase it
      const { data: currentMusic, error: fetchError } = await supabase
        .from(publicMusicsTable)
        .select('like_count')
        .eq('id', musicId)
        .single();
      
      if (fetchError) return res.status(500).json({ error: 'db_error', details: fetchError.message });
      
      const newCount = (currentMusic.like_count || 0) + 1;
      const { error: updateError } = await supabase
        .from(publicMusicsTable)
        .update({ like_count: newCount })
        .eq('id', musicId);
      
      if (updateError) return res.status(500).json({ error: 'db_error', details: updateError.message });
      
      isLiked = true;
    }
    
    return res.json({ liked: isLiked });
  } catch (err) {
    next(err);
  }
}

// Get user's liked musics
async function getUserLikedMusicsHandler(req, res, next) {
  try {
    if (!supabase) return res.status(500).json({ error: 'supabase_not_configured' });
    
    const { userId } = req.params;
    const publicMusicsTable = process.env.SUPABASE_PUBLIC_MUSICS_TABLE || 'public_musics';
    const likesTable = process.env.SUPABASE_MUSIC_LIKES_TABLE || 'music_likes';
    
    const { data, error } = await supabase
      .from(publicMusicsTable)
      .select(`
        *,
        ${likesTable}!inner(user_id)
      `)
      .eq(`${likesTable}.user_id`, userId)
      .order('created_at', { ascending: false });
    
    if (error) return res.status(500).json({ error: 'db_error', details: error.message || error });
    return res.json({ data });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getPublicMusicsHandler,
  addPublicMusicHandler,
  deletePublicMusicHandler,
  toggleLikeHandler,
  getUserLikedMusicsHandler
};
