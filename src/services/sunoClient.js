const axios = require('axios');

const baseURL = process.env.SUNO_API_BASE || 'https://api.sunoapi.org/api/v1';
const apiKey = process.env.SUNO_API_KEY || '';
const model = process.env.SUNO_API_MODEL || 'V3_5';

const client = axios.create({
  baseURL,
  headers: {
    Authorization: apiKey ? `Bearer ${apiKey}` : undefined,
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

async function generateMusic({ prompt, style, title, customMode, instrumental, vocalGender, model: reqModel, callbackUrl }) {
  const { data } = await client.post('/generate', {
    prompt,
    model: reqModel || model,
    style,
    title,
    customMode,
    instrumental,
    vocalGender,
    callBackUrl: callbackUrl,
  });
  return data;
}

async function generateLyrics({ prompt, callbackUrl }) {
  const path = '/lyrics';
  const payload = { prompt, callBackUrl: callbackUrl };
  const { data } = await client.post(path, payload);
  return data;
}

async function generateMusicVideo({ musicTaskId, audioId, author, domainName, callbackUrl }) {
  const { data } = await client.post('/mp4/generate', {
    taskId: musicTaskId,
    audioId,
    author,
    domainName,
    callBackUrl: callbackUrl,
  });
  return data;
}

async function getMusicDetails(taskId) {
  const { data } = await client.get(`/generate/record-info?taskId=${taskId}`);
  return data;
}

async function getLyricsDetails(taskId) {
  const { data } = await client.get(`/lyrics/record-info?taskId=${taskId}`);
  return data;
}

async function getMusicVideoDetails(taskId) {
  const { data } = await client.get(`/mp4/record-info?taskId=${taskId}`);
  return data;
}

module.exports = {
  generateMusic,
  generateLyrics,
  generateMusicVideo,
  getMusicDetails,
  getLyricsDetails,
  getMusicVideoDetails,
};

