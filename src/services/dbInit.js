const { Client } = require('pg');

async function initDatabase() {
  const connectionString = process.env.SUPABASE_DB_URL;
  if (!connectionString) {
    // eslint-disable-next-line no-console
    console.warn('[dbInit] SUPABASE_DB_URL not set. Skipping DB init.');
    return;
  }

  const sslModeEnv = (process.env.PGSSLMODE || '').toLowerCase();
  const allowInsecure = process.env.ALLOW_INSECURE_DB_SSL === 'true';
  // Detect sslmode from URL query as well (e.g., ...?sslmode=no-verify)
  let sslModeUrl = '';
  try {
    const url = new URL(connectionString);
    sslModeUrl = (url.searchParams.get('sslmode') || '').toLowerCase();
  } catch (_) {}

  const effectiveSslMode = sslModeEnv || sslModeUrl || 'require';
  const sslConfig = allowInsecure
    ? { rejectUnauthorized: false }
    : effectiveSslMode === 'disable'
      ? false
      : effectiveSslMode === 'no-verify'
        ? { rejectUnauthorized: false }
        : { rejectUnauthorized: true }; // require/verify-full

  const client = new Client({ connectionString, ssl: sslConfig });
  await client.connect();
  try {
    const table = process.env.SUPABASE_TABLE || 'music_tasks';
    await client.query(`
      create table if not exists ${table} (
        id bigserial primary key,
        user_id text not null,
        task_id text unique not null,
        status text not null,
        payload jsonb,
        result jsonb,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        style_enum text
      );
    `);
    await client.query(`
      create index if not exists idx_${table}_user_id on ${table}(user_id);
    `);
    await client.query(`
      create index if not exists idx_${table}_task_id on ${table}(task_id);
    `);

    const usersTable = process.env.SUPABASE_USERS_TABLE || 'users';
    await client.query(`
      create table if not exists ${usersTable} (
        id bigserial primary key,
        user_id text unique not null,
        user_name text,
        remaining_credit numeric,
        platform text,
        country text,
        country_code text,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
    `);
    await client.query(`
      create index if not exists idx_${usersTable}_user_id on ${usersTable}(user_id);
    `);
    
    // Add country column if it doesn't exist (migration for existing tables)
    await client.query(`
      ALTER TABLE ${usersTable} ADD COLUMN IF NOT EXISTS country text;
    `);
    
    // Add country_code column if it doesn't exist (migration for existing tables)
    await client.query(`
      ALTER TABLE ${usersTable} ADD COLUMN IF NOT EXISTS country_code text;
    `);
    
    // Add user_name column if it doesn't exist (migration for existing tables)
    await client.query(`
      ALTER TABLE ${usersTable} ADD COLUMN IF NOT EXISTS user_name text;
    `);

    const logsTable = process.env.SUPABASE_LOGS_TABLE || 'logs';
    await client.query(`
      create table if not exists ${logsTable} (
        id bigserial primary key,
        user_id text not null,
        log text not null,
        "group" text not null,
        created_at timestamptz not null default now()
      );
    `);
    
    // Add group column if it doesn't exist (migration)
    try {
      await client.query(`
        alter table ${logsTable} add column if not exists "group" text;
      `);
    } catch (e) {
      // Column might already exist, ignore error
    }
    
    await client.query(`
      create index if not exists idx_${logsTable}_user_id on ${logsTable}(user_id);
    `);
    await client.query(`
      create index if not exists idx_${logsTable}_created_at on ${logsTable}(created_at);
    `);
    await client.query(`
      create index if not exists idx_${logsTable}_group on ${logsTable}("group");
    `);

    // Create app_settings table
    const settingsTable = process.env.SUPABASE_SETTINGS_TABLE || 'app_settings';
    await client.query(`
      create table if not exists ${settingsTable} (
        id bigserial primary key,
        key text not null unique,
        value text not null,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
    `);
    await client.query(`
      create index if not exists idx_${settingsTable}_key on ${settingsTable}(key);
    `);

    // Create public_musics table
    const publicMusicsTable = process.env.SUPABASE_PUBLIC_MUSICS_TABLE || 'public_musics';
    await client.query(`
      create table if not exists ${publicMusicsTable} (
        id bigserial primary key,
        user_id text not null,
        user_name text,
        song_title text not null,
        song_desc text,
        song_duration numeric,
        cover_image_url text,
        audio_url text not null,
        lyrics text,
        song_style text,
        like_count integer default 0,
        created_at timestamptz not null default now()
      );
    `);
    await client.query(`
      create index if not exists idx_${publicMusicsTable}_user_id on ${publicMusicsTable}(user_id);
    `);
    await client.query(`
      create index if not exists idx_${publicMusicsTable}_created_at on ${publicMusicsTable}(created_at);
    `);
    await client.query(`
      create index if not exists idx_${publicMusicsTable}_like_count on ${publicMusicsTable}(like_count);
    `);

    // Create music_likes table
    const musicLikesTable = process.env.SUPABASE_MUSIC_LIKES_TABLE || 'music_likes';
    await client.query(`
      create table if not exists ${musicLikesTable} (
        id bigserial primary key,
        user_id text not null,
        music_id integer not null references ${publicMusicsTable}(id) on delete cascade,
        created_at timestamptz not null default now(),
        unique(user_id, music_id)
      );
    `);
    await client.query(`
      create index if not exists idx_${musicLikesTable}_user_id on ${musicLikesTable}(user_id);
    `);
    await client.query(`
      create index if not exists idx_${musicLikesTable}_music_id on ${musicLikesTable}(music_id);
    `);
    
    // Add lyrics column if it doesn't exist (migration for existing tables)
    await client.query(`
      ALTER TABLE ${publicMusicsTable} ADD COLUMN IF NOT EXISTS lyrics text;
    `);
    
    // Add song_style column if it doesn't exist (migration for existing tables)
    await client.query(`
      ALTER TABLE ${publicMusicsTable} ADD COLUMN IF NOT EXISTS song_style text;
    `);
    
    // Add styleEnum column if it doesn't exist (migration for existing tables)
    await client.query(`
      ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS style_enum text;
    `);
  } finally {
    await client.end();
  }
}

module.exports = { initDatabase };

