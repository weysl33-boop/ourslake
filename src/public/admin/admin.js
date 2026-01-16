let token = '';
let currentUser = null;
let allTasks = [];
let envVarsConfigured = false; // Global flag to track environment variable status
let productPackages = []; // Global array to store product packages
const THEME_KEY = 'admin_theme';
const TOKEN_KEY = 'admin_token';

// Initialize theme
(function initTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  if (saved === 'dark' || (!saved && prefersDark)) {
    document.documentElement.classList.add('dark');
  }
})();

// Check for missing environment variables

// Show missing environment variables warning
function showMissingEnvVarsWarning(missingVars) {
  const warningDiv = document.getElementById('missing-env-vars-warning');
  const missingVarsList = document.getElementById('missing-vars-list');
  
  if (warningDiv && missingVarsList) {
    // Show the warning
    warningDiv.classList.remove('hidden');
    
    // Update the list of missing variables
    missingVarsList.textContent = `Missing: ${missingVars.join(', ')}`;
    
    // Highlight missing input fields
    missingVars.forEach(varName => {
      const input = document.getElementById(`env-${varName.toLowerCase()}`);
      if (input) {
        input.classList.add('border-red-500', 'bg-red-50', 'dark:bg-red-900/20');
        input.classList.remove('border-gray-300', 'dark:border-gray-600');
      }
    });
  }
}

// Hide missing environment variables warning
function hideMissingEnvVarsWarning() {
  const warningDiv = document.getElementById('missing-env-vars-warning');
  if (warningDiv) {
    warningDiv.classList.add('hidden');
  }
  
  // Remove highlighting from all input fields
  document.querySelectorAll('#env-settings-form input').forEach(input => {
    input.classList.remove('border-red-500', 'bg-red-50', 'dark:bg-red-900/20');
    input.classList.add('border-gray-300', 'dark:border-gray-600');
  });
}

// Manual function to test environment variable validation
window.testEnvVars = async function() {
  console.log('Testing environment variable validation...');
  const result = await checkEnvironmentVariables();
  console.log('Environment variable check result:', result);
  return result;
};

// Manual function to unlock navigation (for testing)
window.unlockNavigation = function() {
  envVarsConfigured = true;
  console.log('Navigation manually unlocked');
  toast('Navigation unlocked for testing', false);
};

// Manual function to check current environment variables status
window.checkEnvStatus = async function() {
  console.log('Checking environment variables status...');
  try {
    const response = await fetch('/api/admin/settings', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const json = await response.json();
    console.log('Environment variables response:', json);
    return json;
  } catch (error) {
    console.error('Error checking environment variables:', error);
    return null;
  }
};

// Firebase Service Account Key Functions
async function handleFirebaseKeyUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  
  if (file.type !== 'application/json') {
    toast('Please select a valid JSON file', true);
    return;
  }
  
  try {
    const text = await file.text();
    const jsonData = JSON.parse(text);
    
    // Validate Firebase service account key structure
    if (!jsonData.type || !jsonData.project_id || !jsonData.private_key || !jsonData.client_email) {
      toast('Invalid Firebase service account key format', true);
      return;
    }
    
    // Upload the key to server
    const response = await fetch('/api/admin/firebase-key', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ keyData: jsonData })
    });
    
    const result = await response.json();
    
    if (response.ok) {
      toast('✅ Firebase service account key uploaded successfully!');
      checkFirebaseKeyStatus();
    } else {
      toast(`❌ Failed to upload Firebase key: ${result.error || 'Unknown error'}`, true);
    }
  } catch (error) {
    console.error('Error uploading Firebase key:', error);
    toast('❌ Failed to upload Firebase key: Invalid JSON format', true);
  }
}

async function checkFirebaseKeyStatus() {
  try {
    const response = await fetch('/api/admin/firebase-key/status', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    const result = await response.json();
    const statusDiv = document.getElementById('firebase-key-status');
    const statusIcon = document.getElementById('firebase-status-icon');
    const statusText = document.getElementById('firebase-status-text');
    
    if (response.ok && result.exists) {
      statusDiv.classList.remove('hidden', 'bg-red-50', 'border-red-200', 'dark:bg-red-900/20', 'dark:border-red-800');
      statusDiv.classList.add('bg-green-50', 'border-green-200', 'dark:bg-green-900/20', 'dark:border-green-800');
      statusIcon.classList.remove('text-red-500', 'dark:text-red-400');
      statusIcon.classList.add('text-green-500', 'dark:text-green-400');
      statusText.textContent = 'Firebase service account key is configured';
      statusText.classList.remove('text-red-700', 'dark:text-red-300');
      statusText.classList.add('text-green-700', 'dark:text-green-300');
    } else {
      statusDiv.classList.remove('hidden', 'bg-green-50', 'border-green-200', 'dark:bg-green-900/20', 'dark:border-green-800');
      statusDiv.classList.add('bg-red-50', 'border-red-200', 'dark:bg-red-900/20', 'dark:border-red-800');
      statusIcon.classList.remove('text-green-500', 'dark:text-green-400');
      statusIcon.classList.add('text-red-500', 'dark:text-red-400');
      statusText.textContent = 'Firebase service account key is missing';
      statusText.classList.remove('text-green-700', 'dark:text-green-300');
      statusText.classList.add('text-red-700', 'dark:text-red-300');
    }
  } catch (error) {
    console.error('Error checking Firebase key status:', error);
  }
}

// Check for saved token on load
(function checkSavedToken() {
  const savedToken = localStorage.getItem(TOKEN_KEY);
  if (savedToken) {
    token = savedToken;
    document.getElementById('auth-page').classList.add('hidden');
    document.getElementById('dashboard').classList.remove('hidden');
    
    // Don't show any page initially - wait for environment variable check
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    
    // Check environment variables first, then load data
    checkEnvironmentVariables().then(async (envVarsOk) => {
      if (envVarsOk) {
        // Only load data if environment variables are OK
        try {
          // Show dashboard as default page when all environment variables are configured
          document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
          const dashboardPage = document.getElementById('page-dashboard');
          if (dashboardPage) {
            dashboardPage.classList.add('active');
            console.log('[checkSavedToken] Showing dashboard as default page');
          }
          
          // Update navigation button styling for dashboard
          document.querySelectorAll('.nav-btn').forEach(btn => {
            if (btn.dataset.page === 'dashboard') {
              btn.classList.add('bg-indigo-100', 'dark:bg-indigo-900/40', 'text-indigo-700', 'dark:text-indigo-300');
            } else {
              btn.classList.remove('bg-indigo-100', 'dark:bg-indigo-900/40', 'text-indigo-700', 'dark:text-indigo-300');
              btn.classList.add('text-gray-700', 'dark:text-gray-300', 'hover:bg-gray-100', 'dark:hover:bg-gray-800');
            }
          });
          
          // Load dashboard data
          await refreshDashboard();
        } catch (error) {
          console.error('Error loading data:', error);
          // Still show dashboard even if data loading fails
          document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
          const dashboardPage = document.getElementById('page-dashboard');
          if (dashboardPage) {
            dashboardPage.classList.add('active');
          }
          
          // Update navigation button styling for dashboard
          document.querySelectorAll('.nav-btn').forEach(btn => {
            if (btn.dataset.page === 'dashboard') {
              btn.classList.add('bg-indigo-100', 'dark:bg-indigo-900/40', 'text-indigo-700', 'dark:text-indigo-300');
            } else {
              btn.classList.remove('bg-indigo-100', 'dark:bg-indigo-900/40', 'text-indigo-700', 'dark:text-indigo-300');
              btn.classList.add('text-gray-700', 'dark:text-gray-300', 'hover:bg-gray-100', 'dark:hover:bg-gray-800');
            }
          });
        }
      } else {
        // Force show API settings page if environment variables are missing
        console.log('[checkSavedToken] Environment variables missing, forcing API settings page');
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        const apiSettingsPage = document.getElementById('page-api-settings');
        if (apiSettingsPage) {
          apiSettingsPage.classList.add('active');
          // Load the API settings to show the warning
          if (typeof loadEnvSettings === 'function') {
            loadEnvSettings();
          }
        }
      }
    });
  }
})();

function toggleTheme() {
  const html = document.documentElement;
  const isDark = html.classList.toggle('dark');
  localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
  toast(isDark ? '🌙 Dark mode enabled' : '☀️ Light mode enabled');
}

function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebar-overlay');
  sidebar.classList.toggle('open');
  overlay.classList.toggle('hidden');
}

function toast(message, isError = false) {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `animate-toastIn flex items-center gap-3 min-w-[280px] sm:min-w-[320px] rounded-xl shadow-2xl px-4 sm:px-6 py-3 sm:py-4 text-sm sm:text-base font-medium ${
    isError ? 'bg-red-600 text-white' : 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white'
  }`;
  toast.innerHTML = `
    <svg class="w-5 h-5 sm:w-6 sm:h-6 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      ${isError 
        ? '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />'
        : '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />'
      }
    </svg>
    <span>${message}</span>
  `;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

async function showPage(pageName) {
  console.log('[showPage] Switching to page:', pageName);
  
  // Check environment variables for critical pages
  const criticalPages = ['dashboard', 'users', 'tasks', 'notifications', 'logs', 'app-settings'];
  if (criticalPages.includes(pageName)) {
    if (!envVarsConfigured) {
      console.log('[showPage] Environment variables not configured, checking...');
      const envVarsOk = await checkEnvironmentVariables();
      if (!envVarsOk) {
        console.log('[showPage] Environment variables missing, staying on API settings page');
        return; // checkEnvironmentVariables already shows the API settings page
      }
    }
  }
  
  // Remove active class from all pages
  document.querySelectorAll('.page').forEach(p => {
    p.classList.remove('active');
    console.log('[showPage] Removed active from:', p.id);
  });
  
  // Add active class to target page
  const targetPage = document.getElementById('page-' + pageName);
  if (targetPage) {
    targetPage.classList.add('active');
    console.log('[showPage] Added active to:', targetPage.id);
  } else {
    console.error('[showPage] Target page not found:', 'page-' + pageName);
  }
  
  // Update navigation buttons
  document.querySelectorAll('.nav-btn').forEach(btn => {
    if (btn.dataset.page === pageName) {
      btn.classList.add('bg-indigo-100', 'dark:bg-indigo-900/40', 'text-indigo-700', 'dark:text-indigo-300');
    } else {
      btn.classList.remove('bg-indigo-100', 'dark:bg-indigo-900/40', 'text-indigo-700', 'dark:text-indigo-300');
      btn.classList.add('text-gray-700', 'dark:text-gray-300', 'hover:bg-gray-100', 'dark:hover:bg-gray-800');
    }
  });
  
  // Close mobile sidebar
  if (window.innerWidth < 1024) {
    toggleSidebar();
  }
  
  // Prevent page from scrolling to top
  const mainContent = document.querySelector('main');
  if (mainContent) {
    mainContent.scrollTop = 0;
  }
  
  // Load page-specific data
  if (pageName === 'dashboard' && token) {
    // Check for missing environment variables first
    const hasMissingEnvVars = await checkEnvironmentVariables();
    if (!hasMissingEnvVars) {
      refreshDashboard();
    }
  }
  if (pageName === 'users') {
    refreshUsers();
    updateWorldMap();
  }
  if (pageName === 'public-musics') refreshPublicMusics();
  if (pageName === 'tasks') refreshTasks();
  if (pageName === 'api-settings' && token) loadEnvSettings();
  if (pageName === 'app-settings' && token) {
    loadAppSettings();
    loadProductPackages();
  }
  if (pageName === 'app-settings-edit' && token) {
    // Edit page is handled by editSetting function
  }
  if (pageName === 'logs' && token) loadLogs();
}

async function login(ev) {
  ev.preventDefault();
  const username = document.getElementById('username').value;
  const password = document.getElementById('password').value;
  
  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    
    if (res.ok && data.token) {
      token = data.token;
      localStorage.setItem(TOKEN_KEY, token);
      document.getElementById('auth-page').classList.add('hidden');
      document.getElementById('dashboard').classList.remove('hidden');
      toast('✅ Login successful!');
      
      // Check for missing environment variables after login
      const envVarsOk = await checkEnvironmentVariables();
      if (envVarsOk) {
        // Show dashboard as default page when all environment variables are configured
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        const dashboardPage = document.getElementById('page-dashboard');
        if (dashboardPage) {
          dashboardPage.classList.add('active');
          console.log('[login] Showing dashboard as default page');
        }
        
        // Update navigation button styling for dashboard
        document.querySelectorAll('.nav-btn').forEach(btn => {
          if (btn.dataset.page === 'dashboard') {
            btn.classList.add('bg-indigo-100', 'dark:bg-indigo-900/40', 'text-indigo-700', 'dark:text-indigo-300');
          } else {
            btn.classList.remove('bg-indigo-100', 'dark:bg-indigo-900/40', 'text-indigo-700', 'dark:text-indigo-300');
            btn.classList.add('text-gray-700', 'dark:text-gray-300', 'hover:bg-gray-100', 'dark:hover:bg-gray-800');
          }
        });
        
        // Load dashboard data
        await refreshDashboard();
      } else {
        // Force show API settings page if environment variables are missing
        console.log('[login] Environment variables missing, forcing API settings page');
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        const apiSettingsPage = document.getElementById('page-api-settings');
        if (apiSettingsPage) {
          apiSettingsPage.classList.add('active');
          // Load the API settings to show the warning
          if (typeof loadEnvSettings === 'function') {
            loadEnvSettings();
          }
        }
      }
    } else {
      toast('❌ Invalid credentials', true);
    }
  } catch (err) {
    toast('❌ Login failed: ' + err.message, true);
  }
}

function logout() {
  document.getElementById('logout-modal').classList.remove('hidden');
}

function closeLogoutModal() {
  document.getElementById('logout-modal').classList.add('hidden');
}

// Add keyboard support for closing modals
document.addEventListener('keydown', function(event) {
  if (event.key === 'Escape') {
    closeLogoutModal();
    closeDeleteTaskModal();
  }
});

function confirmLogout() {
  token = '';
  currentUser = null;
  localStorage.removeItem(TOKEN_KEY);
  document.getElementById('dashboard').classList.add('hidden');
  document.getElementById('auth-page').classList.remove('hidden');
  document.getElementById('username').value = '';
  document.getElementById('password').value = '';
  document.getElementById('logout-modal').classList.add('hidden');
  toast('👋 Logged out successfully');
}

async function refreshUsers() {
  const refreshBtn = document.getElementById('refresh-users-btn');
  const refreshIcon = document.getElementById('refresh-users-icon');
  
  console.log('[refreshUsers] Starting refresh users...');
  console.log('[refreshUsers] Token exists:', !!token);
  console.log('[refreshUsers] Token preview:', token ? token.substring(0, 20) + '...' : 'null');
  
  // Add spinning animation
  refreshIcon.classList.add('animate-spin');
  refreshBtn.disabled = true;
  refreshBtn.classList.add('opacity-75', 'cursor-not-allowed');
  
  try {
    console.log('[refreshUsers] Making request to /api/admin/users');
    const res = await authenticatedFetch('/api/admin/users');
    console.log('[refreshUsers] Response status:', res.status);
    console.log('[refreshUsers] Response ok:', res.ok);
    console.log('[refreshUsers] Response headers:', Object.fromEntries(res.headers.entries()));
    
    const json = await res.json();
    console.log('[refreshUsers] Response JSON:', json);
    
    // Debug logging for music count
    if (json._debug) {
      console.log('🐛 Users API Debug Info:', json._debug);
      console.log('🎵 Music counts by user:', json._debug.musicCounts);
    }
    
    if (!res.ok) {
      console.error('[refreshUsers] API Error:', json);
      toast(`Failed to load users: ${json.error || 'Unknown error'}`, true);
      return;
    }
    
    const tbody = document.getElementById('users-tbody');
    tbody.innerHTML = '';
    
    console.log('[refreshUsers] Processing users data:', json.data);
    (json.data || []).forEach(u => {
      const tr = document.createElement('tr');
      tr.className = 'hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors';
      tr.innerHTML = `
        <td class="px-4 sm:px-6 py-3 sm:py-4 font-semibold text-gray-900 dark:text-gray-100">${escapeHtml(u.user_id)}</td>
        <td class="px-4 sm:px-6 py-3 sm:py-4 text-gray-700 dark:text-gray-300">${escapeHtml(u.user_name || '-')}</td>
        <td class="px-4 sm:px-6 py-3 sm:py-4 text-gray-700 dark:text-gray-300">${u.remaining_credit ?? '-'}</td>
        <td class="px-4 sm:px-6 py-3 sm:py-4 hidden sm:table-cell"><span class="inline-flex items-center rounded-full px-3 py-1 text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200">${escapeHtml(u.platform || '-')}</span></td>
        <td class="px-4 sm:px-6 py-3 sm:py-4 hidden md:table-cell">
          <div class="flex items-center gap-2">
            <span class="text-lg">${getCountryFlag(u.country || '')}</span>
            <span class="text-sm text-gray-700 dark:text-gray-300">${escapeHtml(u.country || '-')}</span>
          </div>
        </td>
        <td class="px-4 sm:px-6 py-3 sm:py-4 hidden lg:table-cell">
          <div class="flex items-center gap-2">
            <i class="fas fa-music text-indigo-600 dark:text-indigo-400"></i>
            <span class="text-sm font-medium text-gray-700 dark:text-gray-300">${u.music_count || 0}</span>
          </div>
        </td>
        <td class="px-4 sm:px-6 py-3 sm:py-4 text-sm text-gray-500 dark:text-gray-400 hidden xl:table-cell">${u.created_at ? new Date(u.created_at).toLocaleString() : '-'}</td>
        <td class="px-4 sm:px-6 py-3 sm:py-4">
          <div class="flex gap-2">
            <button onclick="viewUserDetail('${escapeHtml(u.user_id)}')" class="inline-flex items-center gap-1 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 px-3 py-1.5 text-xs sm:text-sm font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-200 dark:hover:bg-indigo-900/60">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
              <span class="hidden sm:inline">View</span>
            </button>
            <button onclick="deleteUserDirect('${escapeHtml(u.user_id)}')" class="inline-flex items-center gap-1 rounded-lg bg-red-100 dark:bg-red-900/40 px-3 py-1.5 text-xs sm:text-sm font-medium text-red-700 dark:text-red-300 hover:bg-red-200 dark:hover:bg-red-900/60">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              <span class="hidden sm:inline">Delete</span>
            </button>
          </div>
        </td>`;
      tbody.appendChild(tr);
    });
    
    console.log('[refreshUsers] Users rendered, updating counts...');
    animateCounter('stat-users', (json.data || []).length);
    document.getElementById('users-count').textContent = (json.data || []).length;
    applyTableFilters('users');
    console.log('[refreshUsers] Users refresh completed successfully');
  } catch (err) {
    console.error('[refreshUsers] Error occurred:', err);
    console.error('[refreshUsers] Error message:', err.message);
    console.error('[refreshUsers] Error stack:', err.stack);
    toast(`Failed to load users: ${err.message}`, true);
  } finally {
    // Remove spinning animation
    refreshIcon.classList.remove('animate-spin');
    refreshBtn.disabled = false;
    refreshBtn.classList.remove('opacity-75', 'cursor-not-allowed');
  }
}

async function viewUserDetail(userId) {
  try {
    const res = await authenticatedFetch('/api/admin/users');
    const json = await res.json();
    currentUser = (json.data || []).find(u => u.user_id === userId);
    
    if (!currentUser) {
      toast('User not found', true);
      return;
    }
    
    document.getElementById('detail-user-id').value = currentUser.user_id;
    document.getElementById('detail-username').value = currentUser.user_name || '';
    document.getElementById('detail-remaining-credit').value = currentUser.remaining_credit || 0;
    document.getElementById('detail-platform').value = currentUser.platform || '';
    document.getElementById('detail-country').value = currentUser.country || '';
    document.getElementById('detail-created-at').value = currentUser.created_at ? new Date(currentUser.created_at).toLocaleString() : '';
    
    // Load user tasks
    const tasksRes = await authenticatedFetch('/api/admin/tasks');
    const tasksJson = await tasksRes.json();
    const userTasks = (tasksJson.data || []).filter(t => t.user_id === userId);
    
    renderTasksInContainer('user-tasks-container', userTasks);
    document.getElementById('user-tasks-count').textContent = userTasks.length;
    
    // Load user logs
    await loadUserLogs(userId);
    
    showPage('user-detail');
  } catch (err) {
    toast('Failed to load user details', true);
  }
}

async function saveUserDetail(ev) {
  ev.preventDefault();
  if (!currentUser) return;
  
  try {
    const userId = document.getElementById('detail-user-id').value;
    const username = document.getElementById('detail-username').value;
    const remainingCredit = parseFloat(document.getElementById('detail-remaining-credit').value);
    const platform = document.getElementById('detail-platform').value;
    const country = document.getElementById('detail-country').value;
    const countryCode = getCountryCode(country);
    
    const res = await authenticatedFetch(`/api/admin/users/${userId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_name: username, remaining_credit: remainingCredit, platform, country, country_code: countryCode })
    });
    
    if (res.ok) {
      toast('✅ User updated successfully');
      await refreshUsers();
    } else {
      toast('❌ Failed to update user', true);
    }
  } catch (err) {
    toast('❌ Error: ' + err.message, true);
  }
}

async function refreshPublicMusics() {
  const refreshBtn = document.getElementById('refresh-public-musics-btn');
  const refreshIcon = document.getElementById('refresh-public-musics-icon');
  
  console.log('[refreshPublicMusics] Starting refresh public musics...');
  console.log('[refreshPublicMusics] Token exists:', !!token);
  
  // Add spinning animation
  refreshIcon.classList.add('animate-spin');
  refreshBtn.disabled = true;
  refreshBtn.classList.add('opacity-75', 'cursor-not-allowed');
  
  try {
    console.log('[refreshPublicMusics] Making request to /api/public-musics');
    const res = await authenticatedFetch('/api/public-musics');
    console.log('[refreshPublicMusics] Response status:', res.status);
    console.log('[refreshPublicMusics] Response ok:', res.ok);
    
    const json = await res.json();
    console.log('[refreshPublicMusics] Response JSON:', json);
    
    if (!res.ok) {
      console.error('[refreshPublicMusics] API Error:', json);
      toast(`Failed to load public musics: ${json.error || 'Unknown error'}`, true);
      return;
    }
    
    allPublicMusics = json.data || [];
    console.log('[refreshPublicMusics] Loaded public musics count:', allPublicMusics.length);
    
    document.getElementById('public-musics-count').textContent = allPublicMusics.length;
    
    renderPublicMusicsInContainer('public-musics-tbody', allPublicMusics);
    console.log('[refreshPublicMusics] Public musics rendered successfully');
  } catch (err) {
    console.error('[refreshPublicMusics] Error occurred:', err);
    toast(`Failed to load public musics: ${err.message}`, true);
  } finally {
    // Remove spinning animation
    refreshIcon.classList.remove('animate-spin');
    refreshBtn.disabled = false;
    refreshBtn.classList.remove('opacity-75', 'cursor-not-allowed');
    console.log('[refreshPublicMusics] Refresh completed');
  }
}

async function refreshTasks() {
  const refreshBtn = document.getElementById('refresh-tasks-btn');
  const refreshIcon = document.getElementById('refresh-tasks-icon');
  
  console.log('[refreshTasks] Starting refresh tasks...');
  console.log('[refreshTasks] Token exists:', !!token);
  console.log('[refreshTasks] Token preview:', token ? token.substring(0, 20) + '...' : 'null');
  
  // Add spinning animation
  refreshIcon.classList.add('animate-spin');
  refreshBtn.disabled = true;
  refreshBtn.classList.add('opacity-75', 'cursor-not-allowed');
  
  try {
    console.log('[refreshTasks] Making request to /api/admin/tasks');
    const res = await authenticatedFetch('/api/admin/tasks');
    console.log('[refreshTasks] Response status:', res.status);
    console.log('[refreshTasks] Response ok:', res.ok);
    console.log('[refreshTasks] Response headers:', Object.fromEntries(res.headers.entries()));
    
    const json = await res.json();
    console.log('[refreshTasks] Response JSON:', json);
    
    if (!res.ok) {
      console.error('[refreshTasks] API Error:', json);
      toast(`Failed to load tasks: ${json.error || 'Unknown error'}`, true);
      return;
    }
    
    allTasks = json.data || [];
    console.log('[refreshTasks] Loaded tasks count:', allTasks.length);
    
    let completed = 0;
    allTasks.forEach(t => { if (t.status === 'completed' || t.status === 'succeeded') completed++; });
    console.log('[refreshTasks] Completed tasks count:', completed);
    
    animateCounter('stat-tasks', allTasks.length);
    animateCounter('stat-completed', completed);
    document.getElementById('tasks-count').textContent = allTasks.length;
    
    renderTasksInContainer('tasks-container', allTasks);
    console.log('[refreshTasks] Tasks rendered successfully');
  } catch (err) {
    console.error('[refreshTasks] Error occurred:', err);
    console.error('[refreshTasks] Error message:', err.message);
    console.error('[refreshTasks] Error stack:', err.stack);
    toast(`Failed to load tasks: ${err.message}`, true);
  } finally {
    // Remove spinning animation
    refreshIcon.classList.remove('animate-spin');
    refreshBtn.disabled = false;
    refreshBtn.classList.remove('opacity-75', 'cursor-not-allowed');
    console.log('[refreshTasks] Refresh completed');
  }
}

function renderTasksInContainer(containerId, tasks) {
  const container = document.getElementById(containerId);
  container.innerHTML = '';
  
  if (tasks.length === 0) {
    container.innerHTML = '<p class="text-center text-gray-500 dark:text-gray-400 py-8">No tasks found</p>';
    return;
  }
  
  tasks.forEach(task => {
    const card = document.createElement('div');
    card.className = 'bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 shadow-xl rounded-2xl p-4 sm:p-6';
    card.dataset.taskId = task.task_id;
    
    const results = task.result || [];
    const hasResults = Array.isArray(results) && results.length > 0;
    
    card.innerHTML = `
      <div class="flex flex-col sm:flex-row justify-between gap-4 mb-4">
        <div class="flex-1 space-y-3">
          <div class="flex flex-wrap items-center gap-2">
            <div class="inline-flex items-center gap-2 bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-indigo-900/20 dark:to-purple-900/20 rounded-lg px-3 py-2 border border-indigo-200 dark:border-indigo-800">
              <svg class="w-4 h-4 text-indigo-600 dark:text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" />
              </svg>
              <span class="text-sm font-mono font-semibold text-indigo-900 dark:text-indigo-200">${escapeHtml(task.task_id)}</span>
            </div>
            <button onclick="copyToClipboard('${escapeHtml(task.task_id)}')" class="inline-flex items-center gap-1 rounded-lg bg-gray-100 dark:bg-gray-800 px-2.5 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
              <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              Copy
            </button>
          </div>
          
          <div class="flex items-center gap-2">
            <div class="inline-flex items-center gap-2 bg-gray-50 dark:bg-gray-800 rounded-lg px-3 py-2 border border-gray-200 dark:border-gray-700">
              <svg class="w-4 h-4 text-gray-600 dark:text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              <span class="text-sm font-medium text-gray-700 dark:text-gray-300">${escapeHtml(task.user_id)}</span>
            </div>
            
            <div class="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold shadow-sm ${
              task.status === 'completed' ? 'bg-gradient-to-r from-emerald-100 to-green-100 text-emerald-800 dark:from-emerald-900/40 dark:to-green-900/40 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700' :
              task.status === 'failed' ? 'bg-gradient-to-r from-red-100 to-rose-100 text-red-800 dark:from-red-900/40 dark:to-rose-900/40 dark:text-red-200 border border-red-300 dark:border-red-700' :
              'bg-gradient-to-r from-amber-100 to-yellow-100 text-amber-800 dark:from-amber-900/40 dark:to-yellow-900/40 dark:text-amber-200 border border-amber-300 dark:border-amber-700'
            }">
              <span class="relative flex h-2.5 w-2.5">
                <span class="animate-ping absolute inline-flex h-full w-full rounded-full ${
                  task.status === 'completed' ? 'bg-emerald-400' : task.status === 'failed' ? 'bg-red-400' : 'bg-amber-400'
                } opacity-75"></span>
                <span class="relative inline-flex rounded-full h-2.5 w-2.5 ${
                  task.status === 'completed' ? 'bg-emerald-500' : task.status === 'failed' ? 'bg-red-500' : 'bg-amber-500'
                }"></span>
              </span>
              ${escapeHtml(task.status).toUpperCase()}
            </div>
          </div>
        </div>
        <div class="flex gap-2 self-start">
          <button onclick="syncTask('${escapeHtml(task.task_id)}')" class="inline-flex items-center gap-2 rounded-lg bg-blue-100 dark:bg-blue-900/30 px-4 py-2 text-sm font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-200 dark:hover:bg-blue-900/50">
            <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Sync
          </button>
          <button onclick="deleteTask('${escapeHtml(task.task_id)}')" class="inline-flex items-center gap-2 rounded-lg bg-red-100 dark:bg-red-900/30 px-4 py-2 text-sm font-medium text-red-700 dark:text-red-300 hover:bg-red-200 dark:hover:bg-red-900/50">
            <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
            Delete
          </button>
        </div>
      </div>
      
      ${hasResults ? `
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          ${results.map((item, idx) => {
            const audioUrl = item.audioUrl || item.sourceAudioUrl;
            const durationMinutes = item.duration ? `${Math.floor(item.duration / 60)}:${String(Math.floor(item.duration % 60)).padStart(2, '0')}` : 'N/A';
            const trackId = `track-${task.task_id}-${idx}`;
            const dialogId = `dialog-${task.task_id}-${idx}`;
            const formattedLyrics = item.prompt ? formatLyrics(item.prompt) : '';
            
            return `
            <div class="bg-gray-50 dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700" 
                 data-audio-url="${audioUrl || ''}" 
                 data-image-url="${item.imageUrl || item.sourceImageUrl || ''}" 
                 data-duration="${durationMinutes}" 
                 data-lyrics="${escapeHtml(formattedLyrics)}">
              <button onclick="openMusicDialog('${dialogId}')" class="w-full group">
                <div class="flex gap-4 items-center justify-center">
                  ${item.imageUrl || item.sourceImageUrl ? `
                    <img src="${item.imageUrl || item.sourceImageUrl}" alt="Cover" class="w-20 h-20 object-cover rounded-lg shadow-lg flex-shrink-0" onerror="this.style.display='none'" />
                  ` : ''}
                  <div class="flex-1 min-w-0 text-left">
                    <h4 class="font-bold text-gray-900 dark:text-gray-100 mb-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">${escapeHtml(item.title || `Track ${idx + 1}`)}</h4>
                    <p class="text-xs text-gray-500 dark:text-gray-400 mb-1">${escapeHtml(item.tags || '')}</p>
                    <p class="text-xs text-gray-600 dark:text-gray-300">Duration: ${durationMinutes}</p>
                  </div>
                  <div class="flex-shrink-0 p-1 group-hover:bg-gray-200 dark:group-hover:bg-gray-700 rounded transition-colors">
                    <svg class="w-5 h-5 text-gray-600 dark:text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </div>
              </button>
              
            </div>
          `;
          }).join('')}
        </div>
      ` : `
        <div class="text-center text-gray-500 dark:text-gray-400 py-8">
          <svg class="w-12 h-12 mx-auto mb-2 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
          </svg>
          <p>No generated music available yet</p>
        </div>
      `}
    `;
    
    container.appendChild(card);
    
    // Initialize audio players
    if (hasResults) {
      results.forEach((item, idx) => {
        const trackId = `track-${task.task_id}-${idx}`;
        const audio = document.getElementById(trackId);
        if (audio) {
          const container = audio.closest('.bg-white');
          const playBtn = container.querySelector('button[onclick*="togglePlay"]');
          const progressBar = container.querySelector('.progress-bar');
          const currentTime = container.querySelector('.current-time');
          
          audio.addEventListener('timeupdate', () => {
            const percent = (audio.currentTime / audio.duration) * 100;
            progressBar.value = percent;
            currentTime.textContent = formatTime(audio.currentTime);
          });
          
          audio.addEventListener('ended', () => {
            playBtn.querySelector('.play-icon').classList.remove('hidden');
            playBtn.querySelector('.pause-icon').classList.add('hidden');
          });
        }
      });
    }
  });
}

function renderPublicMusicsInContainer(containerId, musics) {
  const container = document.getElementById(containerId);
  container.innerHTML = '';
  
  if (musics.length === 0) {
    container.innerHTML = '<tr><td colspan="6" class="px-4 sm:px-6 py-8 text-center text-gray-500 dark:text-gray-400">No public musics found</td></tr>';
    return;
  }
  
  musics.forEach(music => {
    const tr = document.createElement('tr');
    tr.className = 'hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors cursor-pointer';
    tr.onclick = () => openPublicMusicDialog(music.id);
    tr.innerHTML = `
      <td class="px-4 sm:px-6 py-3 sm:py-4">
        <div class="flex items-center gap-3">
          <div class="w-12 h-12 rounded-lg overflow-hidden flex-shrink-0">
            ${music.cover_image_url ? 
              `<img src="${escapeHtml(music.cover_image_url)}" alt="Cover" class="w-full h-full object-cover" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';" />` +
              `<div class="w-full h-full bg-gradient-to-br from-purple-500 to-pink-500 rounded-lg flex items-center justify-center" style="display: none;">
                <i class="fas fa-music text-white text-lg"></i>
              </div>`
              : 
              `<div class="w-full h-full bg-gradient-to-br from-purple-500 to-pink-500 rounded-lg flex items-center justify-center">
                <i class="fas fa-music text-white text-lg"></i>
              </div>`
            }
          </div>
          <div>
            <p class="font-semibold text-gray-900 dark:text-gray-100">${escapeHtml(music.song_title || 'Untitled')}</p>
            <p class="text-sm text-gray-500 dark:text-gray-400">${escapeHtml(music.song_desc || 'No description')}</p>
          </div>
        </div>
      </td>
      <td class="px-4 sm:px-6 py-3 sm:py-4">
        <div class="flex items-center gap-2">
          <span class="font-medium text-gray-900 dark:text-gray-100">${escapeHtml(music.user_name || music.user_id || 'Unknown')}</span>
        </div>
      </td>
      <td class="px-4 sm:px-6 py-3 sm:py-4 hidden sm:table-cell">
        <span class="text-sm text-gray-600 dark:text-gray-400">${music.song_duration ? formatTime(music.song_duration) : 'Unknown'}</span>
      </td>
      <td class="px-4 sm:px-6 py-3 sm:py-4 hidden md:table-cell">
        <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-200">
          ${escapeHtml(music.song_style || 'Unknown')}
        </span>
      </td>
      <td class="px-4 sm:px-6 py-3 sm:py-4 hidden lg:table-cell">
        <div class="flex items-center gap-1">
          <i class="fas fa-heart text-red-500"></i>
          <span class="text-sm font-medium text-gray-700 dark:text-gray-300">${music.like_count || 0}</span>
        </div>
      </td>
      <td class="px-4 sm:px-6 py-3 sm:py-4 hidden xl:table-cell text-sm text-gray-500 dark:text-gray-400">
        ${music.created_at ? new Date(music.created_at).toLocaleString() : '-'}
      </td>
      <td class="px-4 sm:px-6 py-3 sm:py-4">
        <div class="flex gap-2" onclick="event.stopPropagation()">
          <button onclick="deletePublicMusic('${music.id}')" class="inline-flex items-center gap-1 rounded-lg bg-red-100 dark:bg-red-900/40 px-3 py-1.5 text-xs sm:text-sm font-medium text-red-700 dark:text-red-300 hover:bg-red-200 dark:hover:bg-red-900/60">
            <i class="fas fa-trash"></i>
            <span class="hidden sm:inline">Delete</span>
          </button>
        </div>
      </td>`;
    container.appendChild(tr);
  });
}

// Public Music Functions
let currentPublicMusic = null;

function openPublicMusicDialog(musicId) {
  const music = allPublicMusics.find(m => m.id == musicId);
  if (!music) {
    toast('Music not found', true);
    return;
  }
  
  currentPublicMusic = music;
  
  // Populate the dialog with music data
  document.getElementById('public-music-title').textContent = music.song_title || 'Untitled';
  document.getElementById('public-music-artist').textContent = music.user_name || music.user_id || 'Unknown Artist';
  document.getElementById('public-music-duration').textContent = music.song_duration ? formatTime(music.song_duration) : 'Unknown';
  document.getElementById('public-music-like-count').textContent = music.like_count || 0;
  document.getElementById('public-music-like-count-btn').textContent = music.like_count || 0;
  
  // Set cover image
  const coverElement = document.getElementById('public-music-cover');
  if (music.cover_image_url) {
    coverElement.innerHTML = `<img src="${escapeHtml(music.cover_image_url)}" alt="Cover" class="w-full h-full object-cover rounded-xl" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';" />`;
    coverElement.innerHTML += `<div class="w-full h-full bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl flex items-center justify-center shadow-lg" style="display: none;">
      <i class="fas fa-music text-white text-3xl"></i>
    </div>`;
  } else {
    coverElement.innerHTML = `<div class="w-full h-full bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl flex items-center justify-center shadow-lg">
      <i class="fas fa-music text-white text-3xl"></i>
    </div>`;
  }
  
  // Set creation date
  const dateElement = document.getElementById('public-music-date');
  if (music.created_at) {
    dateElement.textContent = new Date(music.created_at).toLocaleDateString();
  } else {
    dateElement.textContent = '-';
  }
  
  // Set song style
  const styleElement = document.getElementById('public-music-style');
  if (music.song_style) {
    styleElement.textContent = music.song_style;
  } else {
    styleElement.textContent = 'Unknown';
  }
  
  // Set audio source and total time
  const audio = document.getElementById('public-music-audio');
  const totalTimeEl = document.getElementById('public-music-modal-total-time');
  if (music.audio_url) {
    audio.src = music.audio_url;
    totalTimeEl.textContent = music.song_duration ? formatTime(music.song_duration) : '0:00';
  } else {
    audio.src = '';
    totalTimeEl.textContent = '0:00';
  }
  
  // Set download link
  const downloadEl = document.getElementById('public-music-modal-download');
  if (music.audio_url) {
    downloadEl.href = music.audio_url;
  } else {
    downloadEl.href = '#';
  }
  
  // Set lyrics
  const lyricsContainer = document.getElementById('public-music-lyrics');
  if (music.lyrics) {
    lyricsContainer.innerHTML = `<pre class="text-sm text-gray-600 dark:text-gray-300 whitespace-pre-wrap">${escapeHtml(music.lyrics)}</pre>`;
  } else {
    lyricsContainer.innerHTML = '<p class="text-sm text-gray-600 dark:text-gray-300">No lyrics available</p>';
  }
  
  // Set cover image if available
  const coverContainer = document.getElementById('public-music-cover');
  if (music.cover_image_url) {
    coverContainer.innerHTML = `<img src="${music.cover_image_url}" alt="Cover" class="w-full h-full object-cover rounded-xl">`;
  } else {
    coverContainer.innerHTML = '<i class="fas fa-music text-white text-3xl"></i>';
  }
  
  // Reset audio state
  audio.currentTime = 0;
  const progressBar = document.getElementById('public-music-modal-progress');
  const currentTimeEl = document.getElementById('public-music-modal-current-time');
  progressBar.style.width = '0%';
  currentTimeEl.textContent = '0:00';
  
  // Reset play button
  const playIcon = document.querySelector('#public-music-modal-play-btn .play-icon');
  const pauseIcon = document.querySelector('#public-music-modal-play-btn .pause-icon');
  playIcon.classList.remove('hidden');
  pauseIcon.classList.add('hidden');
  
  // Show the modal
  document.getElementById('public-music-player-modal').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closePublicMusicPlayerModal() {
  const modal = document.getElementById('public-music-player-modal');
  modal.classList.add('hidden');
  document.body.style.overflow = '';
  
  // Pause audio
  const audio = document.getElementById('public-music-audio');
  audio.pause();
  audio.currentTime = 0;
  
  currentPublicMusic = null;
}

function copyPublicMusicLyrics() {
  const lyricsText = document.getElementById('public-music-lyrics').textContent;
  copyToClipboard(lyricsText);
}

function likePublicMusic() {
  if (!currentPublicMusic) {
    toast('No music selected', true);
    return;
  }
  
  // For now, just show a message - you can implement actual like functionality later
  toast('Like functionality coming soon!', false);
}

function downloadPublicMusic() {
  if (!currentPublicMusic || !currentPublicMusic.audio_url) {
    toast('No audio URL available', true);
    return;
  }
  
  // Create a temporary link to download the file
  const link = document.createElement('a');
  link.href = currentPublicMusic.audio_url;
  link.download = `${currentPublicMusic.song_title || 'music'}.mp3`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  toast('🎵 Download started!');
}

function openPublicMusicInNewTab() {
  if (!currentPublicMusic || !currentPublicMusic.audio_url) {
    toast('No audio URL available', true);
    return;
  }
  
  // Open the audio URL in a new tab
  window.open(currentPublicMusic.audio_url, '_blank');
  toast('🎵 Opening music in new tab...');
}

function togglePublicMusicModalPlay() {
  const audio = document.getElementById('public-music-audio');
  const playIcon = document.querySelector('#public-music-modal-play-btn .play-icon');
  const pauseIcon = document.querySelector('#public-music-modal-play-btn .pause-icon');
  const progressBar = document.getElementById('public-music-modal-progress');
  const currentTimeEl = document.getElementById('public-music-modal-current-time');
  
  if (audio.paused) {
    audio.play();
    playIcon.classList.add('hidden');
    pauseIcon.classList.remove('hidden');
    
    // Update progress bar
    audio.addEventListener('timeupdate', function updateProgress() {
      const percent = (audio.currentTime / audio.duration) * 100;
      progressBar.style.width = percent + '%';
      currentTimeEl.textContent = formatTime(audio.currentTime);
      
      if (audio.ended) {
        playIcon.classList.remove('hidden');
        pauseIcon.classList.add('hidden');
        progressBar.style.width = '0%';
        audio.removeEventListener('timeupdate', updateProgress);
      }
    });
  } else {
    audio.pause();
    playIcon.classList.remove('hidden');
    pauseIcon.classList.add('hidden');
  }
}

function handlePublicMusicModalSeekbarClick(event) {
  const audio = document.getElementById('public-music-audio');
  const seekbar = event.currentTarget;
  const rect = seekbar.getBoundingClientRect();
  const clickX = event.clientX - rect.left;
  const percentage = (clickX / rect.width) * 100;
  
  if (audio.duration) {
    audio.currentTime = (percentage / 100) * audio.duration;
  }
}

function playPublicMusic(musicId) {
  const music = allPublicMusics.find(m => m.id == musicId);
  if (!music) {
    toast('Music not found', true);
    return;
  }
  
  if (music.audio_url) {
    // Open the audio URL in a new tab
    window.open(music.audio_url, '_blank');
    toast('🎵 Opening music in new tab...');
  } else {
    toast('No audio URL available', true);
  }
}

let pendingDeletePublicMusicId = null;

function deletePublicMusic(musicId) {
  pendingDeletePublicMusicId = musicId;
  document.getElementById('delete-public-music-modal').classList.remove('hidden');
}

function closeDeletePublicMusicModal() {
  document.getElementById('delete-public-music-modal').classList.add('hidden');
  pendingDeletePublicMusicId = null;
}

async function confirmDeletePublicMusic() {
  if (!pendingDeletePublicMusicId) return;
  
  try {
    const res = await authenticatedFetch(`/api/public-musics/${pendingDeletePublicMusicId}`, {
      method: 'DELETE',
      headers: { 'Authorization': 'Bearer ' + token }
    });
    
    if (res.ok) {
      toast('✅ Public music deleted successfully');
      closeDeletePublicMusicModal();
      await refreshPublicMusics();
    } else {
      const errorData = await res.json();
      toast('❌ Failed to delete public music: ' + (errorData.error || 'Unknown error'), true);
    }
  } catch (err) {
    toast('❌ Error: ' + err.message, true);
  }
}

function togglePlay(trackId) {
  const audio = document.getElementById(trackId);
  const container = audio.closest('.bg-white, .bg-gray-900');
  const playIcon = container.querySelector('.play-icon');
  const pauseIcon = container.querySelector('.pause-icon');
  const progressBar = container.querySelector('.seekbar-progress');
  const currentTimeEl = container.querySelector('.current-time');
  
  if (audio.paused) {
    audio.play();
    playIcon.classList.add('hidden');
    pauseIcon.classList.remove('hidden');
    
    // Update progress bar
    audio.addEventListener('timeupdate', function updateProgress() {
      const percent = (audio.currentTime / audio.duration) * 100;
      progressBar.style.width = percent + '%';
      currentTimeEl.textContent = formatTime(audio.currentTime);
      
      if (audio.ended) {
        playIcon.classList.remove('hidden');
        pauseIcon.classList.add('hidden');
        progressBar.style.width = '0%';
        audio.removeEventListener('timeupdate', updateProgress);
      }
    });
  } else {
    audio.pause();
    playIcon.classList.remove('hidden');
    pauseIcon.classList.add('hidden');
  }
}

function handleSeekbarClick(event, trackId) {
  const audio = document.getElementById(trackId);
  const seekbar = event.currentTarget;
  const rect = seekbar.getBoundingClientRect();
  const clickX = event.clientX - rect.left;
  const percent = (clickX / rect.width) * 100;
  
  if (audio.duration) {
    audio.currentTime = (percent / 100) * audio.duration;
    const progressBar = seekbar.querySelector('.seekbar-progress');
    progressBar.style.width = percent + '%';
  }
}

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function formatLyrics(lyrics) {
  // Format lyrics with proper spacing around verse markers
  let formatted = lyrics;
  
  // Add double line break after verse markers
  formatted = formatted.replace(/(\[(?:Verse|Chorus|Bridge|Hook|Intro|Outro|Pre-?Chorus|Prechorus|Refrain)(?:\s+\d+)?\])/gi, '$1\n\n');
  
  // Add line break before verse markers (except at the very start)
  formatted = formatted.replace(/([^\n])(\[(?:Verse|Chorus|Bridge|Hook|Intro|Outro|Pre-?Chorus|Prechorus|Refrain)(?:\s+\d+)?\])/gi, '$1\n\n$2');
  
  // Clean up excessive newlines (max 3 consecutive = 2 blank lines)
  formatted = formatted.replace(/\n{4,}/g, '\n\n\n');
  
  // Trim leading/trailing whitespace
  formatted = formatted.trim();
  
  return formatted;
}

function openMusicDialog(dialogId) {
  // Extract track data from the dialogId (format: dialog-taskId-index)
  const parts = dialogId.split('-');
  const taskId = parts[1];
  const trackIndex = parseInt(parts[2]);
  
  // Find the specific track button that was clicked
  const trackButton = document.querySelector(`button[onclick*="openMusicDialog('${dialogId}')"]`);
  if (!trackButton) {
    console.error('Track button not found:', dialogId);
    return;
  }
  
  // Extract data from the track container's data attributes
  const trackContainer = trackButton.closest('.bg-gray-50, .bg-gray-800');
  if (!trackContainer) {
    console.error('Track container not found');
    return;
  }
  
  // Extract data from data attributes
  const titleElement = trackButton.querySelector('h4');
  const title = titleElement ? titleElement.textContent : `Track ${trackIndex + 1}`;
  
  const tagsElement = trackContainer.querySelector('p.text-xs.text-gray-500');
  const tags = tagsElement ? tagsElement.textContent : '';
  
  const audioUrl = trackContainer.dataset.audioUrl || '';
  const imageUrl = trackContainer.dataset.imageUrl || '';
  const duration = trackContainer.dataset.duration || 'N/A';
  const lyrics = trackContainer.dataset.lyrics || '';
  
  // Populate the static modal
  const modal = document.getElementById('music-player-modal');
  const titleEl = document.getElementById('music-modal-title');
  const coverEl = document.getElementById('music-modal-cover');
  const tagsEl = document.getElementById('music-modal-tags');
  const durationEl = document.getElementById('music-modal-duration');
  const audioEl = document.getElementById('music-modal-audio');
  const lyricsEl = document.getElementById('music-modal-lyrics');
  const lyricsTextEl = document.getElementById('music-modal-lyrics-text');
  const downloadEl = document.getElementById('music-modal-download');
  const totalTimeEl = document.getElementById('music-modal-total-time');
  
  // Set the data
  titleEl.textContent = title;
  tagsEl.textContent = tags;
  durationEl.textContent = `Duration: ${duration}`;
  totalTimeEl.textContent = duration;
  
  if (imageUrl) {
    coverEl.src = imageUrl;
    coverEl.classList.remove('hidden');
  } else {
    coverEl.classList.add('hidden');
  }
  
  if (audioUrl) {
    audioEl.src = audioUrl;
    downloadEl.href = audioUrl;
  }
  
  if (lyrics.trim()) {
    lyricsTextEl.textContent = lyrics;
    lyricsEl.classList.remove('hidden');
  } else {
    lyricsEl.classList.add('hidden');
  }
  
  // Reset audio state
  audioEl.currentTime = 0;
  const progressBar = document.getElementById('music-modal-progress');
  const currentTimeEl = document.getElementById('music-modal-current-time');
  progressBar.style.width = '0%';
  currentTimeEl.textContent = '0:00';
  
  // Reset play button
  const playIcon = document.querySelector('#music-modal-play-btn .play-icon');
  const pauseIcon = document.querySelector('#music-modal-play-btn .pause-icon');
  playIcon.classList.remove('hidden');
  pauseIcon.classList.add('hidden');
  
  // Show the modal
  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeMusicPlayerModal() {
  const modal = document.getElementById('music-player-modal');
  modal.classList.add('hidden');
  document.body.style.overflow = ''; // Restore scrolling
  
  // Pause any playing audio in this modal
  const audio = document.getElementById('music-modal-audio');
  if (audio && !audio.paused) {
    audio.pause();
    const playIcon = document.querySelector('#music-modal-play-btn .play-icon');
    const pauseIcon = document.querySelector('#music-modal-play-btn .pause-icon');
    if (playIcon && pauseIcon) {
      playIcon.classList.remove('hidden');
      pauseIcon.classList.add('hidden');
    }
  }
}

function toggleMusicModalPlay() {
  const audio = document.getElementById('music-modal-audio');
  const playIcon = document.querySelector('#music-modal-play-btn .play-icon');
  const pauseIcon = document.querySelector('#music-modal-play-btn .pause-icon');
  const progressBar = document.getElementById('music-modal-progress');
  const currentTimeEl = document.getElementById('music-modal-current-time');
  
  if (audio.paused) {
    audio.play();
    playIcon.classList.add('hidden');
    pauseIcon.classList.remove('hidden');
    
    // Update progress bar
    audio.addEventListener('timeupdate', function updateProgress() {
      const percent = (audio.currentTime / audio.duration) * 100;
      progressBar.style.width = percent + '%';
      currentTimeEl.textContent = formatTime(audio.currentTime);
      
      if (audio.ended) {
        playIcon.classList.remove('hidden');
        pauseIcon.classList.add('hidden');
        progressBar.style.width = '0%';
        audio.removeEventListener('timeupdate', updateProgress);
      }
    });
  } else {
    audio.pause();
    playIcon.classList.remove('hidden');
    pauseIcon.classList.add('hidden');
  }
}

function handleMusicModalSeekbarClick(event) {
  const audio = document.getElementById('music-modal-audio');
  const seekbar = event.currentTarget;
  const rect = seekbar.getBoundingClientRect();
  const clickX = event.clientX - rect.left;
  const percent = (clickX / rect.width) * 100;
  
  if (audio.duration) {
    audio.currentTime = (percent / 100) * audio.duration;
    const progressBar = document.getElementById('music-modal-progress');
    progressBar.style.width = percent + '%';
  }
}

function copyMusicModalLyrics() {
  const lyricsText = document.getElementById('music-modal-lyrics-text').textContent;
  copyToClipboard(lyricsText);
}

function copyToClipboard(text) {
  navigator.clipboard.writeText(text).then(() => {
    toast('✅ Copied to clipboard');
  }).catch(() => {
    toast('❌ Failed to copy', true);
  });
}

// Delete User Functions
function deleteUser() {
  if (!currentUser) {
    toast('No user selected', true);
    return;
  }
  
  document.getElementById('delete-user-modal').classList.remove('hidden');
}

async function deleteUserDirect(userId) {
  if (!userId) {
    toast('No user ID provided', true);
    return;
  }
  
  // Set the current user and show the existing delete modal
  currentUser = { user_id: userId };
  document.getElementById('delete-user-modal').classList.remove('hidden');
}

function closeDeleteUserModal() {
  document.getElementById('delete-user-modal').classList.add('hidden');
}

async function confirmDeleteUser() {
  if (!currentUser) {
    toast('No user selected', true);
    return;
  }
  
  try {
    const res = await authenticatedFetch('/api/users', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: currentUser.user_id })
    });
    
    if (res.ok) {
      toast('✅ User deleted successfully');
      closeDeleteUserModal();
      
      // Check if we're on the users page or need to navigate back
      const currentPage = document.querySelector('.page.active');
      if (!currentPage || currentPage.id !== 'page-users') {
        showPage('users'); // Go back to users page
      }
      
      await refreshUsers(); // Refresh users list
    } else {
      const errorData = await res.json();
      toast('❌ Failed to delete user: ' + (errorData.error || 'Unknown error'), true);
    }
  } catch (err) {
    toast('❌ Error: ' + err.message, true);
  }
}

let pendingDeleteTaskId = null;

function deleteTask(taskId) {
  pendingDeleteTaskId = taskId;
  document.getElementById('delete-task-modal').classList.remove('hidden');
}

async function syncTask(taskId) {
  try {
    toast('🔄 Syncing task...', false);
    
    const response = await authenticatedFetch(`/api/details/music/${taskId}`);
    
    if (response.ok) {
      const result = await response.json();
      toast('✅ Task synced successfully!', false);
      
      // Refresh the tasks to show updated data
      await refreshTasks();
      
      // If on user detail page, refresh that too
      if (currentUser) {
        await viewUserDetail(currentUser.user_id);
      }
    } else {
      const errorData = await response.json();
      toast(`❌ Sync failed: ${errorData.error || 'Unknown error'}`, true);
    }
  } catch (err) {
    console.error('Sync task error:', err);
    toast(`❌ Sync error: ${err.message}`, true);
  }
}

function closeDeleteTaskModal() {
  document.getElementById('delete-task-modal').classList.add('hidden');
  pendingDeleteTaskId = null;
}

async function confirmDeleteTask() {
  if (!pendingDeleteTaskId) return;
  
  try {
    const res = await fetch(`/api/admin/tasks/${pendingDeleteTaskId}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer ' + token }
    });
    
    if (res.ok) {
      toast('✅ Task deleted successfully');
      await refreshTasks();
      
      // Refresh user tasks if on user detail page
      if (currentUser) {
        await viewUserDetail(currentUser.user_id);
      }
    } else {
      toast('❌ Failed to delete task', true);
    }
  } catch (err) {
    toast('❌ Error: ' + err.message, true);
  } finally {
    document.getElementById('delete-task-modal').classList.add('hidden');
    pendingDeleteTaskId = null;
  }
}


async function saveSetting(ev) {
  ev.preventDefault();
  const key = document.getElementById('app-setKey').value;
  const value = document.getElementById('app-setValue').value;
  
  if (!key || !value) {
    toast('Please fill in both key and value', true);
    return;
  }
  
  try {
    const res = await authenticatedFetch('/api/admin/app-settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, value })
    });
    
    if (res.ok) {
      await loadSettings();
      document.getElementById('app-setKey').value = '';
      document.getElementById('app-setValue').value = '';
      toast('✅ App setting saved successfully');
    } else {
      const json = await res.json();
      toast(`❌ Failed to save app setting: ${json.error || 'Unknown error'}`, true);
    }
  } catch (err) {
    console.error('Failed to save setting:', err);
    toast('❌ Error: ' + err.message, true);
  }
}

function escapeHtml(str) {
  if (typeof str !== 'string') str = String(str);
  return str.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

// Dashboard Analytics Functions
let taskStatusChart = null;
let userActivityChart = null;

async function refreshDashboard() {
  const icon = document.getElementById('refresh-dashboard-icon');
  if (icon) {
    icon.classList.add('animate-spin');
  }
  
  try {
    // Make a single analytics call and share the data
    const analyticsRes = await authenticatedFetch('/api/admin/analytics');
    const analyticsData = await analyticsRes.json();
    
    if (!analyticsRes.ok) {
      throw new Error('Failed to load analytics data');
    }
    
    // Load all dashboard data with the shared analytics data
    await Promise.all([
      loadDashboardStats(analyticsData.data),
      loadRecentTasks(),
      updateCharts(analyticsData.data),
      updateDashboardWorldMap(analyticsData.data),
      updateSystemHealth(analyticsData.data)
    ]);
    
    if (icon) {
      icon.classList.remove('animate-spin');
    }
  } catch (err) {
    console.error('Failed to refresh dashboard:', err);
    if (icon) {
      icon.classList.remove('animate-spin');
    }
    toast('Failed to refresh dashboard', true);
  }
}

async function loadDashboardStats(analyticsData = null) {
  try {
    console.log('[loadDashboardStats] Starting dashboard stats load...');
    console.log('[loadDashboardStats] Token exists:', !!token);
    
    if (!token) {
      console.log('[loadDashboardStats] No token available, skipping');
      return;
    }
    
    // Use provided analytics data or fetch it
    if (!analyticsData) {
      const analyticsRes = await authenticatedFetch('/api/admin/analytics');
      const response = await analyticsRes.json();
      analyticsData = response.data;
    }
    
    console.log('[loadDashboardStats] Analytics data received:', analyticsData);
    
    const stats = analyticsData.stats;
    console.log('[loadDashboardStats] Stats data:', stats);
    
    // Update main stats cards using analytics data
    animateCounter('stat-users', stats.totalUsers || 0);
    animateCounter('stat-tasks', stats.totalTasks || 0);
    animateCounter('stat-completed', stats.completedTasks || 0);
    
    // Get Suno API credits from system health data
    const sunoCredits = analyticsData.systemHealth?.sunoCredit || 0;
    animateCounter('stat-suno-credits', sunoCredits);
    
    // Load additional metrics from analytics
    await loadDashboardMetrics(analyticsData);
    
    console.log('[loadDashboardStats] Dashboard stats loaded successfully');
  } catch (err) {
    console.error('[loadDashboardStats] Failed to load dashboard stats:', err);
    console.error('[loadDashboardStats] Error message:', err.message);
    console.error('[loadDashboardStats] Error stack:', err.stack);
  }
}

async function loadDashboardMetrics(analyticsData = null) {
  try {
    console.log('[loadDashboardMetrics] Loading additional metrics...');
    
    // Use provided analytics data or fetch it
    if (!analyticsData) {
      const analyticsRes = await authenticatedFetch('/api/admin/analytics');
      const response = await analyticsRes.json();
      analyticsData = response.data;
    }
    
    if (analyticsData.metrics) {
      const metrics = analyticsData.metrics;
      console.log('[loadDashboardMetrics] Metrics:', metrics);
      
      // Update success rate
      const successRateElement = document.getElementById('success-rate');
      if (successRateElement) {
        successRateElement.textContent = `${metrics.successRate}% success rate`;
      }
      
      // Update growth rate
      const growthRateElement = document.getElementById('users-growth');
      if (growthRateElement) {
        const growthText = metrics.growthRate >= 0 ? `+${metrics.growthRate}% from last period` : `${metrics.growthRate}% from last period`;
        growthRateElement.textContent = growthText;
      }
      
      // Update tasks growth (same as users for now)
      const tasksGrowthElement = document.getElementById('tasks-growth');
      if (tasksGrowthElement) {
        const growthText = metrics.growthRate >= 0 ? `+${metrics.growthRate}% from last period` : `${metrics.growthRate}% from last period`;
        tasksGrowthElement.textContent = growthText;
      }
      
      // Update Suno API credits status
      const sunoCreditsStatusElement = document.getElementById('suno-credits-status');
      if (sunoCreditsStatusElement && analyticsData.systemHealth) {
        const sunoApiStatus = analyticsData.systemHealth.sunoApi;
        const sunoCredits = analyticsData.systemHealth.sunoCredit || 0;
        
        let statusText = '';
        switch (sunoApiStatus) {
          case 'online':
            statusText = sunoCredits > 10 ? 'Available' : 'Low credits';
            break;
          case 'no_credit':
            statusText = 'No credits';
            break;
          case 'offline':
            statusText = 'Offline';
            break;
          case 'unauthorized':
            statusText = 'Unauthorized';
            break;
          case 'rate_limited':
            statusText = 'Rate limited';
            break;
          case 'not_configured':
            statusText = 'Not configured';
            break;
          default:
            statusText = 'Limited';
        }
        
        sunoCreditsStatusElement.textContent = statusText;
      }
      
      console.log('[loadDashboardMetrics] Metrics updated successfully');
    } else {
      console.error('[loadDashboardMetrics] Failed to load metrics:', analyticsData);
    }
  } catch (err) {
    console.error('[loadDashboardMetrics] Error loading metrics:', err);
  }
}

async function loadRecentTasks() {
  try {
    console.log('[loadRecentTasks] Starting to load recent tasks...');
    if (!token) {
      console.log('[loadRecentTasks] No token available');
      return;
    }
    
    const res = await authenticatedFetch('/api/admin/tasks');
    const json = await res.json();
    console.log('[loadRecentTasks] Tasks response:', json);
    
    const recentTasksList = document.getElementById('recent-tasks-list');
    if (!recentTasksList) {
      console.log('[loadRecentTasks] Recent tasks list element not found');
      return;
    }
    
    // Sort tasks by created_at descending (most recent first) and take first 5
    const recentTasks = (json.data || [])
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, 5);
    console.log('[loadRecentTasks] Recent tasks to display:', recentTasks);
    
    if (recentTasks.length === 0) {
      recentTasksList.innerHTML = `
        <div class="text-center py-8">
          <i class="fas fa-music text-4xl text-gray-400 mb-3"></i>
          <p class="text-gray-500 dark:text-gray-400">No recent tasks found</p>
        </div>
      `;
      return;
    }
    
    recentTasksList.innerHTML = recentTasks.map(task => {
      console.log('[loadRecentTasks] Processing task:', task);
      
      // Fix status checking to include both 'completed' and 'succeeded'
      const isCompleted = task.status === 'completed' || task.status === 'succeeded';
      const isFailed = task.status === 'failed' || task.status === 'error';
      
      const statusColor = isCompleted ? 'text-green-600 dark:text-green-400' : 
                         isFailed ? 'text-red-600 dark:text-red-400' : 
                         'text-yellow-600 dark:text-yellow-400';
      const statusIcon = isCompleted ? 'fa-check-circle' : 
                        isFailed ? 'fa-times-circle' : 
                        'fa-clock';
      
      // Get title from payload if available
      const title = task.payload?.request?.title || task.title || 'Untitled';
      
      return `
        <div class="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 bg-indigo-100 dark:bg-indigo-900/40 rounded-lg flex items-center justify-center">
              <i class="fas fa-music text-indigo-600 dark:text-indigo-400"></i>
            </div>
            <div>
              <p class="text-sm font-medium text-gray-900 dark:text-gray-100">${escapeHtml(title)}</p>
              <p class="text-xs text-gray-500 dark:text-gray-400">${escapeHtml(task.user_id || task.userId || 'Unknown User')}</p>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <span class="text-xs ${statusColor}">
              <i class="fas ${statusIcon} mr-1"></i>
              ${task.status}
            </span>
            <span class="text-xs text-gray-500 dark:text-gray-400">
              ${new Date(task.created_at).toLocaleDateString()}
            </span>
          </div>
        </div>
      `;
    }).join('');
    
    console.log('[loadRecentTasks] Recent tasks rendered successfully');
    
  } catch (err) {
    console.error('[loadRecentTasks] Failed to load recent tasks:', err);
  }
}

function animateCounter(elementId, targetValue) {
  const element = document.getElementById(elementId);
  if (!element) return;
  
  const startValue = parseInt(element.textContent) || 0;
  const duration = 1000;
  const startTime = performance.now();
  
  function updateCounter(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const currentValue = Math.floor(startValue + (targetValue - startValue) * progress);
    
    element.textContent = currentValue;
    
    if (progress < 1) {
      requestAnimationFrame(updateCounter);
    }
  }
  
  requestAnimationFrame(updateCounter);
}

async function updateCharts(analyticsData = null) {
  await updateTaskStatusChart(analyticsData);
  await updateUserActivityChart(analyticsData);
  await updateWorldMap(analyticsData);
  await updateSystemHealth(analyticsData);
}

async function updateSystemHealth(analyticsData = null) {
  try {
    // Use provided analytics data or fetch it
    if (!analyticsData) {
      const res = await authenticatedFetch('/api/admin/analytics');
      const json = await res.json();
      
      if (!res.ok) {
        console.error('Failed to load analytics for system health:', json);
        return;
      }
      analyticsData = json.data;
    }
    
    const systemHealth = analyticsData.systemHealth;
    console.log('[updateSystemHealth] System health data:', systemHealth);
    
    // Update system health indicators
    const healthItems = [
      { key: 'api', selector: '.system-health .api-status' },
      { key: 'database', selector: '.system-health .database-status' },
      { key: 'firebase', selector: '.system-health .firebase-status' },
      { key: 'sunoApi', selector: '.system-health .suno-api-status' }
    ];
    
    healthItems.forEach(item => {
      const element = document.querySelector(item.selector);
      if (element) {
        const status = systemHealth[item.key];
        const statusElement = element.querySelector('.status-text');
        const indicatorElement = element.querySelector('.status-indicator');
        
        if (statusElement) {
          // Special handling for Suno API to show credit count
          if (item.key === 'sunoApi' && systemHealth.sunoCredit !== undefined) {
            statusElement.textContent = `${systemHealth.sunoCredit} Credits`;
          } else {
            statusElement.textContent = status.charAt(0).toUpperCase() + status.slice(1);
          }
        }
        
        if (indicatorElement) {
          // Remove existing color classes
          indicatorElement.classList.remove('bg-green-500', 'bg-yellow-500', 'bg-red-500', 'bg-gray-500');
          
          // Add appropriate color class based on status
          if (status === 'online' || status === 'connected' || status === 'active') {
            indicatorElement.classList.add('bg-green-500');
          } else if (status === 'limited' || status === 'rate_limited' || status === 'not_configured' || status === 'no_credit') {
            indicatorElement.classList.add('bg-yellow-500');
          } else if (status === 'offline' || status === 'disconnected' || status === 'inactive' || status === 'error' || status === 'unauthorized') {
            indicatorElement.classList.add('bg-red-500');
          } else {
            indicatorElement.classList.add('bg-gray-500');
          }
        }
      }
    });
    
    // Show/hide low credit warning
    updateLowCreditWarning(systemHealth);
  } catch (err) {
    console.error('Error updating system health:', err);
  }
}

function updateLowCreditWarning(systemHealth) {
  const warningElement = document.getElementById('low-credit-warning');
  if (!warningElement) return;
  
  const credit = systemHealth.sunoCredit || 0;
  const isLowCredit = credit > 0 && credit < 500;
  
  if (isLowCredit) {
    warningElement.classList.remove('hidden');
    // Update the warning text with current credit count
    const warningText = warningElement.querySelector('p');
    if (warningText) {
      warningText.textContent = `Your Suno API credits are running low (${credit} remaining). Consider topping up to avoid service interruptions.`;
    }
  } else {
    warningElement.classList.add('hidden');
  }
}

function changeActivityPeriod(period) {
  console.log('[changeActivityPeriod] Changing to period:', period);
  currentActivityPeriod = period;
  
  // Update button states
  document.querySelectorAll('.activity-period-btn').forEach(btn => {
    btn.classList.remove('bg-indigo-600', 'text-white');
    btn.classList.add('text-gray-600', 'dark:text-gray-400', 'hover:text-indigo-600', 'dark:hover:text-indigo-400');
  });
  
  const activeBtn = document.getElementById(`period-${period}`);
  if (activeBtn) {
    activeBtn.classList.add('bg-indigo-600', 'text-white');
    activeBtn.classList.remove('text-gray-600', 'dark:text-gray-400', 'hover:text-indigo-600', 'dark:hover:text-indigo-400');
  }
  
  // Update the chart with new period
  updateUserActivityChart();
}

async function updateTaskStatusChart(analyticsData = null) {
  const ctx = document.getElementById('taskStatusChart');
  if (!ctx) return;
  
  // Destroy existing chart if it exists
  if (taskStatusChart) {
    taskStatusChart.destroy();
  }
  
  try {
    // Use provided analytics data or fetch it
    if (!analyticsData) {
      const res = await authenticatedFetch('/api/admin/analytics');
      const json = await res.json();
      
      if (!res.ok) {
        console.error('Failed to load analytics:', json);
        return;
      }
      analyticsData = json.data;
    }
    
    const taskData = analyticsData.taskStatusDistribution;
    console.log('[updateTaskStatusChart] Task data:', taskData);
    
    // Prepare chart data
    const labels = [];
    const data = [];
    const colors = [];
    
    if (taskData.pending > 0) {
      labels.push('Pending');
      data.push(taskData.pending);
      colors.push('rgb(59, 130, 246)'); // blue-500
    }
    
    if (taskData.completed > 0) {
      labels.push('Completed');
      data.push(taskData.completed);
      colors.push('rgb(34, 197, 94)'); // green-500
    }
    
    if (taskData.failed > 0) {
      labels.push('Failed');
      data.push(taskData.failed);
      colors.push('rgb(239, 68, 68)'); // red-500
    }
    
    if (taskData.processing > 0) {
      labels.push('Processing');
      data.push(taskData.processing);
      colors.push('rgb(245, 158, 11)'); // yellow-500
    }
    
    // If no data, show empty state
    if (data.length === 0) {
      labels.push('No Data');
      data.push(1);
      colors.push('rgb(156, 163, 175)'); // gray-400
    }
    
    taskStatusChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: labels,
        datasets: [{
          data: data,
          backgroundColor: colors,
          borderWidth: 0,
          hoverOffset: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: false
          }
        },
        cutout: '60%'
      }
    });
  } catch (err) {
    console.error('Error updating task status chart:', err);
  }
}

async function updateUserActivityChart(analyticsData = null) {
  const ctx = document.getElementById('userActivityChart');
  if (!ctx) return;
  
  // Destroy existing chart if it exists
  if (userActivityChart) {
    userActivityChart.destroy();
  }
  
  try {
    // Use provided analytics data or fetch it with current period
    if (!analyticsData) {
      const res = await authenticatedFetch(`/api/admin/analytics?period=${currentActivityPeriod}`);
      const json = await res.json();
      
      if (!res.ok) {
        console.error('Failed to load analytics:', json);
        return;
      }
      analyticsData = json.data;
    }
    
    const activityData = analyticsData.dailyActivity;
    console.log(`[updateUserActivityChart] ${currentActivityPeriod} activity data:`, activityData);
    
    // Prepare chart data
    const labels = activityData.map(item => item.label);
    const userData = activityData.map(item => item.users);
    const taskData = activityData.map(item => item.tasks);
    const totalData = activityData.map(item => item.total);
    
    userActivityChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'New Users',
            data: userData,
            borderColor: 'rgb(99, 102, 241)', // indigo-500
            backgroundColor: 'rgba(99, 102, 241, 0.1)',
            borderWidth: 3,
            fill: false,
            tension: 0.4,
            pointBackgroundColor: 'rgb(99, 102, 241)',
            pointBorderColor: '#fff',
            pointBorderWidth: 2,
            pointRadius: 6,
            pointHoverRadius: 8
          },
          {
            label: 'New Tasks',
            data: taskData,
            borderColor: 'rgb(34, 197, 94)', // green-500
            backgroundColor: 'rgba(34, 197, 94, 0.1)',
            borderWidth: 3,
            fill: false,
            tension: 0.4,
            pointBackgroundColor: 'rgb(34, 197, 94)',
            pointBorderColor: '#fff',
            pointBorderWidth: 2,
            pointRadius: 6,
            pointHoverRadius: 8
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: true,
            position: 'top',
            labels: {
              usePointStyle: true,
              padding: 20
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: {
              color: 'rgba(0, 0, 0, 0.1)'
            },
            ticks: {
              stepSize: 1
            }
          },
          x: {
            grid: {
              display: false
            }
          }
        },
        elements: {
          point: {
            hoverBackgroundColor: 'rgb(99, 102, 241)'
          }
        }
      }
    });
  } catch (err) {
    console.error('Error updating user activity chart:', err);
  }
}

let worldMapInstance = null;
let dashboardWorldMapInstance = null;

async function updateWorldMap(analyticsData = null) {
  try {
    // Use provided analytics data or fetch it
    if (!analyticsData) {
      const res = await authenticatedFetch('/api/admin/analytics');
      const json = await res.json();
      
      if (!res.ok) {
        console.error('Failed to load analytics:', json);
        return;
      }
      analyticsData = json.data;
    }
    
    const countryData = analyticsData.countryDistribution;
    console.log('[updateWorldMap] Country data:', countryData);
    
    const worldMapContainer = document.getElementById('worldMap');
    const countryListContainer = document.getElementById('countryList');
    const totalCountriesElement = document.getElementById('total-countries');
    
    if (!worldMapContainer || !countryListContainer || !totalCountriesElement) {
      console.error('World map elements not found');
      return;
    }
    
    // Clear previous content
    worldMapContainer.innerHTML = '';
    countryListContainer.innerHTML = '';
    
    // Update total countries count
    const totalCountries = Object.keys(countryData).length;
    totalCountriesElement.textContent = totalCountries;

    if (totalCountries === 0) {
      // Hide the entire map container when no data
      const mapCard = worldMapContainer.closest('.map-container');
      if (mapCard) {
        mapCard.style.display = 'none';
      }
      return;

    }

    // Show the map container when there's data
    const mapCard = worldMapContainer.closest('.map-container');
    if (mapCard) {
      mapCard.style.display = 'block';
    }
    
    // Initialize Leaflet map
    if (worldMapInstance) {
      worldMapInstance.remove();
    }
    
    worldMapInstance = L.map('worldMap', {
      center: [20, 0],
      zoom: 2,
      zoomControl: true,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      boxZoom: false,
      keyboard: false,
      dragging: true,
      touchZoom: true,
      tap: false,
      tapTolerance: 15
    });
    
    // Add clean base map
    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png', {
      attribution: '© OpenStreetMap contributors © CARTO',
      maxZoom: 8,
      minZoom: 2,
      subdomains: 'abcd',
      ext: 'png'
    }).addTo(worldMapInstance);
    
    // Country name to country code mapping for GeoJSON
    const countryCodeMapping = {
      'United States of America': 'US',
      'United States': 'US',
      'USA': 'US',
      'US': 'US',
      'United Kingdom': 'GB',
      'Canada': 'CA',
      'Germany': 'DE',
      'France': 'FR',
      'Italy': 'IT',
      'Spain': 'ES',
      'Netherlands': 'NL',
      'Sweden': 'SE',
      'Norway': 'NO',
      'Denmark': 'DK',
      'Finland': 'FI',
      'Australia': 'AU',
      'Japan': 'JP',
      'South Korea': 'KR',
      'China': 'CN',
      'India': 'IN',
      'Brazil': 'BR',
      'Mexico': 'MX',
      'Argentina': 'AR',
      'Russia': 'RU',
      'Turkey': 'TR',
      'Poland': 'PL',
      'Czech Republic': 'CZ',
      'Hungary': 'HU',
      'Romania': 'RO',
      'Bulgaria': 'BG',
      'Greece': 'GR',
      'Portugal': 'PT',
      'Ireland': 'IE',
      'Belgium': 'BE',
      'Switzerland': 'CH',
      'Austria': 'AT',
      'Luxembourg': 'LU',
      'Iceland': 'IS',
      'New Zealand': 'NZ',
      'South Africa': 'ZA',
      'Egypt': 'EG',
      'Nigeria': 'NG',
      'Kenya': 'KE',
      'Morocco': 'MA',
      'Israel': 'IL',
      'Saudi Arabia': 'SA',
      'United Arab Emirates': 'AE',
      'Thailand': 'TH',
      'Vietnam': 'VN',
      'Indonesia': 'ID',
      'Malaysia': 'MY',
      'Singapore': 'SG',
      'Philippines': 'PH',
      'Taiwan': 'TW',
      'Hong Kong': 'HK'
    };
    
    // Function to get color based on user count
    function getCountryColor(count) {
      if (count === 0) return '#e5e7eb'; // Light gray for no users
      if (count >= 10) return '#1e40af'; // Dark blue for high
      if (count >= 5) return '#2563eb';  // Medium-dark blue for medium-high
      if (count >= 2) return '#3b82f6';  // Medium blue for medium
      return '#60a5fa'; // Light blue for low
    }
    
    // Function to get country style
    function getCountryStyle(feature) {
      const countryName = feature.properties.NAME || feature.properties.name;
      // Map GeoJSON country names to country codes
      const countryCode = countryCodeMapping[countryName];
      const userCount = countryCode ? (countryData[countryCode] || 0) : 0;
      
      // Debug logging for USA and similar names
      if (countryName && (countryName.includes('United States') || countryName.includes('USA') || countryName.includes('America'))) {
        console.log('[getCountryStyle] USA Debug:', {
          countryName,
          countryCode,
          userCount,
          countryData,
          countryCodeMapping: countryCodeMapping[countryName]
        });
      }
      
      return {
        fillColor: getCountryColor(userCount),
        weight: 1,
        opacity: 1,
        color: '#ffffff',
        dashArray: '3',
        fillOpacity: userCount > 0 ? 0.8 : 0.3
      };
    }
    
    // Function to highlight feature on hover
    function highlightFeature(e) {
      const layer = e.target;
      const countryName = layer.feature.properties.NAME || layer.feature.properties.name;
      // Map GeoJSON country names to country codes
      const countryCode = countryCodeMapping[countryName];
      const userCount = countryCode ? (countryData[countryCode] || 0) : 0;
      const displayCountryName = countryCode ? getCountryNameFromCode(countryCode) : countryName;
      
      layer.setStyle({
        weight: 3,
        color: '#666',
        dashArray: '',
        fillOpacity: 0.9
      });
      
      if (!L.Browser.ie && !L.Browser.opera && !L.Browser.edge) {
        layer.bringToFront();
      }
      
      // Show tooltip on hover
      const tooltipContent = `
        <div class="country-tooltip">
          <div class="tooltip-content">
            <div class="flex items-center gap-2 mb-1">
              <span class="text-lg">${getCountryFlag(displayCountryName)}</span>
              <span class="font-semibold">${displayCountryName}</span>
            </div>
            <div class="text-sm text-gray-300">${userCount} user${userCount !== 1 ? 's' : ''}</div>
          </div>
        </div>
      `;
      
      layer.bindTooltip(tooltipContent, {
        className: 'country-tooltip',
        direction: 'top',
        offset: [0, -10],
        permanent: false,
        sticky: true
      }).openTooltip();
    }
    
    // Function to reset highlight
    function resetHighlight(e) {
      const layer = e.target;
      const countryName = layer.feature.properties.NAME || layer.feature.properties.name;
      // Map GeoJSON country names to country codes
      const countryCode = countryCodeMapping[countryName];
      const userCount = countryCode ? (countryData[countryCode] || 0) : 0;
      const displayCountryName = countryCode ? getCountryNameFromCode(countryCode) : countryName;
      
      layer.setStyle({
        weight: 1,
        opacity: 1,
        color: '#ffffff',
        dashArray: '3',
        fillOpacity: userCount > 0 ? 0.8 : 0.3
      });
      
      // Close tooltip
      layer.closeTooltip();
    }
    
    // Function to zoom to feature
    function zoomToFeature(e) {
      worldMapInstance.fitBounds(e.target.getBounds());
    }
    
    
    // Add event listeners to each feature
    function onEachFeature(feature, layer) {
      // Detect if device is mobile/touch
      const isMobile = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      
      layer.on({
        mouseover: highlightFeature,
        mouseout: resetHighlight,
        click: function(e) {
          if (isMobile) {
            // On mobile, show tooltip on click instead of just zooming
            const countryName = e.target.feature.properties.NAME || e.target.feature.properties.name;
            const countryCode = countryCodeMapping[countryName];
            const userCount = countryCode ? (countryData[countryCode] || 0) : 0;
            const displayCountryName = countryCode ? getCountryNameFromCode(countryCode) : countryName;
            
            const tooltipContent = `
              <div class="country-tooltip">
                <div class="tooltip-content">
                  <div class="flex items-center gap-2 mb-1">
                    <span class="text-lg">${getCountryFlag(displayCountryName)}</span>
                    <span class="font-semibold">${displayCountryName}</span>
                  </div>
                  <div class="text-sm text-gray-300">${userCount} user${userCount !== 1 ? 's' : ''}</div>
                </div>
              </div>
            `;
            
            // Remove any existing popup
            if (worldMapInstance.getPopup()) {
              worldMapInstance.closePopup();
            }
            
            // Show popup on mobile
            L.popup()
              .setLatLng(e.latlng)
              .setContent(tooltipContent)
              .openOn(worldMapInstance);
          } else {
            // On desktop, just zoom
            zoomToFeature(e);
          }
        }
      });
    }
    
    // Load world countries GeoJSON
    fetch('https://raw.githubusercontent.com/holtzy/D3-graph-gallery/master/DATA/world.geojson')
      .then(response => response.json())
      .then(data => {
        // Debug: Find all country names that might be USA
        console.log('[GeoJSON] All country names containing "United" or "States":');
        data.features.forEach(feature => {
          const name = feature.properties.NAME || feature.properties.name;
          if (name && (name.includes('United') || name.includes('States') || name.includes('America'))) {
            console.log('Found:', name);
          }
        });
        
        L.geoJSON(data, {
          style: getCountryStyle,
          onEachFeature: onEachFeature
        }).addTo(worldMapInstance);
      })
      .catch(error => {
        console.error('Error loading world countries data:', error);
        // Fallback: show error message
        worldMapContainer.innerHTML = '<div class="flex items-center justify-center h-full text-red-500"><div class="text-center"><i class="fas fa-exclamation-triangle text-4xl mb-2"></i><p>Error loading world map</p><p class="text-sm mt-1">Please refresh the page</p></div></div>';
      });
    
    // Create country list below the map
    const sortedCountries = Object.entries(countryData)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 8); // Show top 8 countries
    
    sortedCountries.forEach(([countryCode, count]) => {
      const countryName = getCountryNameFromCode(countryCode);
      const countryItem = document.createElement('div');
      countryItem.className = 'flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-800 rounded-lg text-sm hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors cursor-pointer';
      countryItem.innerHTML = `
        <div class="flex items-center gap-2">
          <span class="text-lg">${getCountryFlag(countryName)}</span>
          <span class="font-medium text-gray-900 dark:text-gray-100">${countryName}</span>
        </div>
        <span class="text-indigo-600 dark:text-indigo-400 font-semibold">${count}</span>
      `;
      
      // Add click handler to zoom to country
      countryItem.addEventListener('click', () => {
        if (worldMapInstance) {
          // Find the country layer and zoom to it
          worldMapInstance.eachLayer((layer) => {
            if (layer.feature && layer.feature.properties) {
              const layerCountryName = layer.feature.properties.NAME || layer.feature.properties.name;
              const featureCountryCode = countryCodeMapping[layerCountryName];
              if (featureCountryCode === countryCode) {
                worldMapInstance.fitBounds(layer.getBounds());
                layer.fire('click', { latlng: layer.getBounds().getCenter() });
              }
            }
          });
        }
      });
      
      countryListContainer.appendChild(countryItem);
    });
    
  } catch (err) {
    console.error('Error updating world map:', err);
    const worldMapContainer = document.getElementById('worldMap');
    if (worldMapContainer) {
      worldMapContainer.innerHTML = '<div class="flex items-center justify-center h-full text-red-500"><div class="text-center"><i class="fas fa-exclamation-triangle text-4xl mb-2"></i><p>Error loading world map</p><p class="text-sm mt-1">Please refresh the page</p></div></div>';
    }
  }
}

async function updateDashboardWorldMap(analyticsData = null) {
  try {
    // Use provided analytics data or fetch it
    if (!analyticsData) {
      const res = await authenticatedFetch('/api/admin/analytics');
      const json = await res.json();

      if (!res.ok) {
        console.error('Failed to load analytics:', json);
        return;
      }
      analyticsData = json.data;
    }

    const countryData = analyticsData.countryDistribution;
    console.log('[updateDashboardWorldMap] Country data:', countryData);

    const worldMapContainer = document.getElementById('dashboardWorldMap');
    const countryListContainer = document.getElementById('dashboardCountryList');
    const totalCountriesElement = document.getElementById('dashboard-total-countries');

    if (!worldMapContainer || !countryListContainer || !totalCountriesElement) {
      console.error('Dashboard world map elements not found');
      return;
    }

    // Clear previous content
    worldMapContainer.innerHTML = '';
    countryListContainer.innerHTML = '';

    // Update total countries count
    const totalCountries = Object.keys(countryData).length;
    totalCountriesElement.textContent = totalCountries;

    if (totalCountries === 0) {
      // Hide the entire map container when no data
      const mapCard = worldMapContainer.closest('.map-container');
      if (mapCard) {
        mapCard.style.display = 'none';
      }
      return;

    }

    // Show the map container when there's data
    const mapCard = worldMapContainer.closest('.map-container');
    if (mapCard) {
      mapCard.style.display = 'block';
    }

    // Initialize Leaflet map
    if (dashboardWorldMapInstance) {
      dashboardWorldMapInstance.remove();
    }

    dashboardWorldMapInstance = L.map('dashboardWorldMap', {
      center: [20, 0],
      zoom: 2,
      zoomControl: true,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      boxZoom: false,
      keyboard: false,
      dragging: true,
      touchZoom: true,
      tap: false,
      tapTolerance: 15
    });

    // Add clean base map
    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png', {
      attribution: '© OpenStreetMap contributors © CARTO',
      maxZoom: 8,
      minZoom: 2,
      subdomains: 'abcd',
      ext: 'png'
    }).addTo(dashboardWorldMapInstance);

    // Country name to country code mapping for GeoJSON
    const countryCodeMapping = {
      'United States of America': 'US',
      'United States': 'US',
      'USA': 'US',
      'US': 'US',
      'United Kingdom': 'GB',
      'Canada': 'CA',
      'Germany': 'DE',
      'France': 'FR',
      'Italy': 'IT',
      'Spain': 'ES',
      'Netherlands': 'NL',
      'Sweden': 'SE',
      'Norway': 'NO',
      'Denmark': 'DK',
      'Finland': 'FI',
      'Australia': 'AU',
      'Japan': 'JP',
      'South Korea': 'KR',
      'China': 'CN',
      'India': 'IN',
      'Brazil': 'BR',
      'Mexico': 'MX',
      'Argentina': 'AR',
      'Russia': 'RU',
      'Turkey': 'TR',
      'Poland': 'PL',
      'Czech Republic': 'CZ',
      'Hungary': 'HU',
      'Romania': 'RO',
      'Bulgaria': 'BG',
      'Greece': 'GR',
      'Portugal': 'PT',
      'Ireland': 'IE',
      'Belgium': 'BE',
      'Switzerland': 'CH',
      'Austria': 'AT',
      'Luxembourg': 'LU',
      'Iceland': 'IS',
      'New Zealand': 'NZ',
      'South Africa': 'ZA',
      'Egypt': 'EG',
      'Nigeria': 'NG',
      'Kenya': 'KE',
      'Morocco': 'MA',
      'Israel': 'IL',
      'Saudi Arabia': 'SA',
      'United Arab Emirates': 'AE',
      'Thailand': 'TH',
      'Vietnam': 'VN',
      'Indonesia': 'ID',
      'Malaysia': 'MY',
      'Singapore': 'SG',
      'Philippines': 'PH',
      'Taiwan': 'TW',
      'Hong Kong': 'HK'
    };

    // Function to get color based on user count
    function getCountryColor(count) {
      if (count === 0) return '#e5e7eb'; // Light gray for no users
      if (count >= 10) return '#1e40af'; // Dark blue for high
      if (count >= 5) return '#2563eb';  // Medium-dark blue for medium-high
      if (count >= 2) return '#3b82f6';  // Medium blue for medium
      return '#60a5fa'; // Light blue for low
    }

    // Function to get country style
    function getCountryStyle(feature) {
      const countryName = feature.properties.NAME || feature.properties.name;
      // Map GeoJSON country names to country codes
      const countryCode = countryCodeMapping[countryName];
      const userCount = countryCode ? (countryData[countryCode] || 0) : 0;
      
      // Debug logging for USA and similar names
      if (countryName && (countryName.includes('United States') || countryName.includes('USA') || countryName.includes('America'))) {
        console.log('[Dashboard getCountryStyle] USA Debug:', {
          countryName,
          countryCode,
          userCount,
          countryData,
          countryCodeMapping: countryCodeMapping[countryName]
        });
      }
      
      return {
        fillColor: getCountryColor(userCount),
        weight: 1,
        opacity: 1,
        color: '#ffffff',
        dashArray: '3',
        fillOpacity: userCount > 0 ? 0.8 : 0.3
      };
    }

    // Function to highlight feature on hover
    function highlightFeature(e) {
      const layer = e.target;
      const countryName = layer.feature.properties.NAME || layer.feature.properties.name;
      // Map GeoJSON country names to country codes
      const countryCode = countryCodeMapping[countryName];
      const userCount = countryCode ? (countryData[countryCode] || 0) : 0;
      const displayCountryName = countryCode ? getCountryNameFromCode(countryCode) : countryName;
      
      layer.setStyle({
        weight: 3,
        color: '#666',
        dashArray: '',
        fillOpacity: 0.9
      });
      
      if (!L.Browser.ie && !L.Browser.opera && !L.Browser.edge) {
        layer.bringToFront();
      }
      
      // Show tooltip on hover
      const tooltipContent = `
        <div class="country-tooltip">
          <div class="tooltip-content">
            <div class="flex items-center gap-2 mb-1">
              <span class="text-lg">${getCountryFlag(displayCountryName)}</span>
              <span class="font-semibold">${displayCountryName}</span>
            </div>
            <div class="text-sm text-gray-300">${userCount} user${userCount !== 1 ? 's' : ''}</div>
          </div>
        </div>
      `;
      
      layer.bindTooltip(tooltipContent, {
        className: 'country-tooltip',
        direction: 'top',
        offset: [0, -10],
        permanent: false,
        sticky: true
      }).openTooltip();
    }

    // Function to reset highlight
    function resetHighlight(e) {
      const layer = e.target;
      const countryName = layer.feature.properties.NAME || layer.feature.properties.name;
      // Map GeoJSON country names to country codes
      const countryCode = countryCodeMapping[countryName];
      const userCount = countryCode ? (countryData[countryCode] || 0) : 0;
      const displayCountryName = countryCode ? getCountryNameFromCode(countryCode) : countryName;
      
      layer.setStyle({
        weight: 1,
        opacity: 1,
        color: '#ffffff',
        dashArray: '3',
        fillOpacity: userCount > 0 ? 0.8 : 0.3
      });
      
      // Close tooltip
      layer.closeTooltip();
    }

    // Function to zoom to feature
    function zoomToFeature(e) {
      dashboardWorldMapInstance.fitBounds(e.target.getBounds());
    }
    

    // Add event listeners to each feature
    function onEachFeature(feature, layer) {
      // Detect if device is mobile/touch
      const isMobile = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      
      layer.on({
        mouseover: highlightFeature,
        mouseout: resetHighlight,
        click: function(e) {
          if (isMobile) {
            // On mobile, show tooltip on click instead of just zooming
            const countryName = e.target.feature.properties.NAME || e.target.feature.properties.name;
            const countryCode = countryCodeMapping[countryName];
            const userCount = countryCode ? (countryData[countryCode] || 0) : 0;
            const displayCountryName = countryCode ? getCountryNameFromCode(countryCode) : countryName;
            
            const tooltipContent = `
              <div class="country-tooltip">
                <div class="tooltip-content">
                  <div class="flex items-center gap-2 mb-1">
                    <span class="text-lg">${getCountryFlag(displayCountryName)}</span>
                    <span class="font-semibold">${displayCountryName}</span>
                  </div>
                  <div class="text-sm text-gray-300">${userCount} user${userCount !== 1 ? 's' : ''}</div>
                </div>
              </div>
            `;
            
            // Remove any existing popup
            if (dashboardWorldMapInstance.getPopup()) {
              dashboardWorldMapInstance.closePopup();
            }
            
            // Show popup on mobile
            L.popup()
              .setLatLng(e.latlng)
              .setContent(tooltipContent)
              .openOn(dashboardWorldMapInstance);
          } else {
            // On desktop, just zoom
            zoomToFeature(e);
          }
        }
      });
    }

    // Load world countries GeoJSON
    fetch('https://raw.githubusercontent.com/holtzy/D3-graph-gallery/master/DATA/world.geojson')
      .then(response => response.json())
      .then(data => {
        // Debug: Find all country names that might be USA
        console.log('[Dashboard GeoJSON] All country names containing "United" or "States":');
        data.features.forEach(feature => {
          const name = feature.properties.NAME || feature.properties.name;
          if (name && (name.includes('United') || name.includes('States') || name.includes('America'))) {
            console.log('Found:', name);
          }
        });
        
        L.geoJSON(data, {
          style: getCountryStyle,
          onEachFeature: onEachFeature
        }).addTo(dashboardWorldMapInstance);
      })
      .catch(error => {
        console.error('Error loading world countries data:', error);
        // Fallback: show error message
        worldMapContainer.innerHTML = '<div class="flex items-center justify-center h-full text-red-500"><div class="text-center"><i class="fas fa-exclamation-triangle text-4xl mb-2"></i><p>Error loading world map</p><p class="text-sm mt-1">Please refresh the page</p></div></div>';
      });

    // Create country list below the map
    const sortedCountries = Object.entries(countryData)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 8); // Show top 8 countries

    sortedCountries.forEach(([countryCode, count]) => {
      const countryName = getCountryNameFromCode(countryCode);
      const countryItem = document.createElement('div');
      countryItem.className = 'flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-800 rounded-lg text-sm hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors cursor-pointer';
      countryItem.innerHTML = `
        <div class="flex items-center gap-2">
          <span class="text-lg">${getCountryFlag(countryName)}</span>
          <span class="font-medium text-gray-900 dark:text-gray-100">${countryName}</span>
        </div>
        <span class="text-indigo-600 dark:text-indigo-400 font-semibold">${count}</span>
      `;

      // Add click handler to zoom to country
      countryItem.addEventListener('click', () => {
        if (dashboardWorldMapInstance) {
          // Find the country layer and zoom to it
          dashboardWorldMapInstance.eachLayer((layer) => {
            if (layer.feature && layer.feature.properties) {
              const layerCountryName = layer.feature.properties.NAME || layer.feature.properties.name;
              const featureCountryCode = countryCodeMapping[layerCountryName];
              if (featureCountryCode === countryCode) {
                dashboardWorldMapInstance.fitBounds(layer.getBounds());
                layer.fire('click', { latlng: layer.getBounds().getCenter() });
              }
            }
          });
        }
      });

      countryListContainer.appendChild(countryItem);
    });

  } catch (err) {
    console.error('Error updating dashboard world map:', err);
    const worldMapContainer = document.getElementById('dashboardWorldMap');
    if (worldMapContainer) {
      worldMapContainer.innerHTML = '<div class="flex items-center justify-center h-full text-red-500"><div class="text-center"><i class="fas fa-exclamation-triangle text-4xl mb-2"></i><p>Error loading world map</p><p class="text-sm mt-1">Please refresh the page</p></div></div>';
    }
  }
}

// Country name to country code mapping
function getCountryCode(countryName) {
  const countryCodeMap = {
    'United States': 'US',
    'United Kingdom': 'GB',
    'Canada': 'CA',
    'Germany': 'DE',
    'France': 'FR',
    'Italy': 'IT',
    'Spain': 'ES',
    'Netherlands': 'NL',
    'Sweden': 'SE',
    'Norway': 'NO',
    'Denmark': 'DK',
    'Finland': 'FI',
    'Australia': 'AU',
    'Japan': 'JP',
    'South Korea': 'KR',
    'China': 'CN',
    'India': 'IN',
    'Brazil': 'BR',
    'Mexico': 'MX',
    'Argentina': 'AR',
    'Russia': 'RU',
    'Turkey': 'TR',
    'Poland': 'PL',
    'Czech Republic': 'CZ',
    'Hungary': 'HU',
    'Romania': 'RO',
    'Bulgaria': 'BG',
    'Greece': 'GR',
    'Portugal': 'PT',
    'Ireland': 'IE',
    'Belgium': 'BE',
    'Switzerland': 'CH',
    'Austria': 'AT',
    'Luxembourg': 'LU',
    'Iceland': 'IS',
    'New Zealand': 'NZ',
    'South Africa': 'ZA',
    'Egypt': 'EG',
    'Nigeria': 'NG',
    'Kenya': 'KE',
    'Morocco': 'MA',
    'Israel': 'IL',
    'Saudi Arabia': 'SA',
    'United Arab Emirates': 'AE',
    'Thailand': 'TH',
    'Vietnam': 'VN',
    'Indonesia': 'ID',
    'Malaysia': 'MY',
    'Singapore': 'SG',
    'Philippines': 'PH',
    'Taiwan': 'TW',
    'Hong Kong': 'HK'
  };
  
  return countryCodeMap[countryName] || null;
}

// Country name to country code mapping
function getCountryCode(countryName) {
  if (!countryName) return null;
  
  const countryCodeMap = {
    'United States': 'US',
    'United Kingdom': 'GB',
    'Canada': 'CA',
    'Germany': 'DE',
    'France': 'FR',
    'Italy': 'IT',
    'Spain': 'ES',
    'Netherlands': 'NL',
    'Sweden': 'SE',
    'Norway': 'NO',
    'Denmark': 'DK',
    'Finland': 'FI',
    'Australia': 'AU',
    'Japan': 'JP',
    'South Korea': 'KR',
    'China': 'CN',
    'India': 'IN',
    'Brazil': 'BR',
    'Mexico': 'MX',
    'Argentina': 'AR',
    'Russia': 'RU',
    'Turkey': 'TR',
    'Türkiye': 'TR',
    'Poland': 'PL',
    'Czech Republic': 'CZ',
    'Hungary': 'HU',
    'Romania': 'RO',
    'Bulgaria': 'BG',
    'Greece': 'GR',
    'Portugal': 'PT',
    'Ireland': 'IE',
    'Belgium': 'BE',
    'Switzerland': 'CH',
    'Austria': 'AT',
    'Luxembourg': 'LU',
    'Iceland': 'IS',
    'New Zealand': 'NZ',
    'South Africa': 'ZA',
    'Egypt': 'EG',
    'Nigeria': 'NG',
    'Kenya': 'KE',
    'Morocco': 'MA',
    'Israel': 'IL',
    'Saudi Arabia': 'SA',
    'United Arab Emirates': 'AE',
    'Thailand': 'TH',
    'Vietnam': 'VN',
    'Indonesia': 'ID',
    'Malaysia': 'MY',
    'Singapore': 'SG',
    'Philippines': 'PH',
    'Taiwan': 'TW',
    'Hong Kong': 'HK'
  };
  
  return countryCodeMap[countryName] || null;
}

// Country code to country name mapping (for display)
function getCountryNameFromCode(countryCode) {
  const codeToNameMap = {
    'US': 'United States',
    'GB': 'United Kingdom',
    'CA': 'Canada',
    'DE': 'Germany',
    'FR': 'France',
    'IT': 'Italy',
    'ES': 'Spain',
    'NL': 'Netherlands',
    'SE': 'Sweden',
    'NO': 'Norway',
    'DK': 'Denmark',
    'FI': 'Finland',
    'AU': 'Australia',
    'JP': 'Japan',
    'KR': 'South Korea',
    'CN': 'China',
    'IN': 'India',
    'BR': 'Brazil',
    'MX': 'Mexico',
    'AR': 'Argentina',
    'RU': 'Russia',
    'TR': 'Türkiye',
    'PL': 'Poland',
    'CZ': 'Czech Republic',
    'HU': 'Hungary',
    'RO': 'Romania',
    'BG': 'Bulgaria',
    'GR': 'Greece',
    'PT': 'Portugal',
    'IE': 'Ireland',
    'BE': 'Belgium',
    'CH': 'Switzerland',
    'AT': 'Austria',
    'LU': 'Luxembourg',
    'IS': 'Iceland',
    'NZ': 'New Zealand',
    'ZA': 'South Africa',
    'EG': 'Egypt',
    'NG': 'Nigeria',
    'KE': 'Kenya',
    'MA': 'Morocco',
    'IL': 'Israel',
    'SA': 'Saudi Arabia',
    'AE': 'United Arab Emirates',
    'TH': 'Thailand',
    'VN': 'Vietnam',
    'ID': 'Indonesia',
    'MY': 'Malaysia',
    'SG': 'Singapore',
    'PH': 'Philippines',
    'TW': 'Taiwan',
    'HK': 'Hong Kong'
  };
  
  return codeToNameMap[countryCode] || countryCode;
}

function getCountryFlag(countryName) {
  // First try to get country code from country name
  const countryCode = getCountryCode(countryName);
  
  if (countryCode) {
    return getFlagFromCountryCode(countryCode);
  }
  
  // If no country code found, return globe
  return '🌍';
}

function getFlagFromCountryCode(countryCode) {
  if (!countryCode || countryCode.length !== 2) {
    return '🌍';
  }
  
  // Convert country code to flag emoji
  // Each flag emoji is made of two regional indicator symbols
  const codePoints = countryCode
    .toUpperCase()
    .split('')
    .map(char => 127397 + char.charCodeAt(0));
  
  return String.fromCodePoint(...codePoints);
}

// Populate countries datalist with dynamic flags
function populateCountriesList() {
  const countriesList = document.getElementById('countries-list');
  if (!countriesList) return;
  
  const countries = [
    'United States', 'United Kingdom', 'Canada', 'Germany', 'France', 'Italy', 'Spain',
    'Netherlands', 'Sweden', 'Norway', 'Denmark', 'Finland', 'Australia', 'Japan',
    'South Korea', 'China', 'India', 'Brazil', 'Mexico', 'Argentina', 'Russia',
    'Turkey', 'Türkiye', 'Poland', 'Czech Republic', 'Hungary', 'Romania', 'Bulgaria',
    'Greece', 'Portugal', 'Ireland', 'Belgium', 'Switzerland', 'Austria', 'Luxembourg',
    'Iceland', 'New Zealand', 'South Africa', 'Egypt', 'Nigeria', 'Kenya', 'Morocco',
    'Israel', 'Saudi Arabia', 'United Arab Emirates', 'Thailand', 'Vietnam', 'Indonesia',
    'Malaysia', 'Singapore', 'Philippines', 'Taiwan', 'Hong Kong'
  ];
  
  // Clear existing options
  countriesList.innerHTML = '';
  
  // Add countries with dynamic flags
  countries.forEach(country => {
    const option = document.createElement('option');
    const flag = getCountryFlag(country);
    option.value = country;
    option.textContent = `${flag} ${country}`;
    countriesList.appendChild(option);
  });
}

function applyTableFilters(tableId) {
  const input = document.querySelector(`#${tableId}-filter`);
  if (!input) return;
  const q = (input.value || '').toLowerCase();
  
  if (tableId === 'tasks') {
    const cards = document.querySelectorAll('#tasks-container > div');
    cards.forEach(card => {
      card.style.display = card.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  } else {
    const rows = document.querySelectorAll(`#${tableId} tbody tr`);
    rows.forEach(r => {
      r.style.display = r.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  }
}

// Notification functions
let allUsers = [];
let allPublicMusics = [];
let currentActivityPeriod = 'weekly';

// Helper function to handle unauthorized responses
function handleUnauthorized() {
  console.log('[handleUnauthorized] Token expired or unauthorized, redirecting to login');
  localStorage.removeItem(TOKEN_KEY);
  token = null;
  
  // Hide all pages and show login page
  document.querySelectorAll('.page').forEach(page => {
    page.classList.remove('active');
  });
  document.getElementById('login-page').classList.add('active');
  
  // Show error message
  toast('Session expired. Please login again.', true);
}

// Check for missing environment variables and redirect if needed
async function checkEnvironmentVariables() {
  try {
    if (!token) return true; // Skip check if not logged in
    
    const analyticsRes = await authenticatedFetch('/api/admin/analytics');
    const analyticsData = await analyticsRes.json();
    
    let missingVars = [];
    if (analyticsRes.ok && analyticsData.data.missingEnvVars && analyticsData.data.missingEnvVars.length > 0) {
      missingVars = analyticsData.data.missingEnvVars;
    }
    
    // Check Firebase key status
    let firebaseKeyMissing = false;
    try {
      const firebaseResponse = await authenticatedFetch('/api/admin/firebase-key/status');
      const firebaseResult = await firebaseResponse.json();
      firebaseKeyMissing = !firebaseResult.exists;
    } catch (error) {
      console.error('[checkEnvironmentVariables] Error checking Firebase key:', error);
      firebaseKeyMissing = true; // Assume missing if check fails
    }
    
    if (missingVars.length > 0 || firebaseKeyMissing) {
      console.log('[checkEnvironmentVariables] Missing environment variables:', missingVars);
      envVarsConfigured = false; // Set flag to false
      
      let missingItems = [...missingVars];
      if (firebaseKeyMissing) {
        missingItems.push('Firebase Service Account Key');
      }
      
      toast(`Missing configuration: ${missingItems.join(', ')}. Please configure them in API Settings.`, true);
      
      // Force show API settings page
      document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
      const apiSettingsPage = document.getElementById('page-api-settings');
      if (apiSettingsPage) {
        apiSettingsPage.classList.add('active');
        console.log('[checkEnvironmentVariables] Redirected to API settings page');
        
        // Load the API settings to show the warning
        if (typeof loadEnvSettings === 'function') {
          loadEnvSettings();
        }
      }
      
      showMissingEnvVarsWarning(missingVars);
      return false; // Indicates missing env vars were found
    }
    
    console.log('[checkEnvironmentVariables] All environment variables are configured');
    envVarsConfigured = true; // Set flag to true
    return true; // No missing env vars
  } catch (err) {
    console.error('[checkEnvironmentVariables] Error checking environment variables:', err);
    return false;
  }
}

// Enhanced fetch function with automatic unauthorized handling
async function authenticatedFetch(url, options = {}) {
  const defaultOptions = {
    headers: {
      'Content-Type': 'application/json',
      ...(token && { 'Authorization': 'Bearer ' + token }),
      ...options.headers
    }
  };
  
  const response = await fetch(url, { ...options, headers: defaultOptions.headers });
  
  // Check for unauthorized responses
  if (response.status === 401 || response.status === 403) {
    handleUnauthorized();
    throw new Error('Unauthorized');
  }
  
  return response;
}

async function loadUsersForNotifications() {
  try {
    console.log('Loading users for notifications...');
    console.log('Using token:', token ? 'Token exists' : 'No token found');
    console.log('Token value:', token);
    
    const res = await authenticatedFetch('/api/admin/users');
    
    console.log('Users response status:', res.status);
    console.log('Users response headers:', Object.fromEntries(res.headers.entries()));
    
    if (!res.ok) {
      const errorText = await res.text();
      console.error('Users API error response:', errorText);
      throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    }
    
    const json = await res.json();
    console.log('Users API response:', json);
    
    allUsers = json.data || [];
    
    console.log('Loaded users for notifications:', allUsers.length, 'users');
    populateUserCheckboxes();
  } catch (err) {
    console.error('Failed to load users - Detailed error:', err);
    console.error('Error details:', {
      message: err.message,
      stack: err.stack,
      name: err.name
    });
    toast(`Failed to load users: ${err.message}`, 'error');
  }
}

function populateUserCheckboxes() {
  const container = document.getElementById('user-checkboxes');
  container.innerHTML = '';
  
  if (allUsers.length === 0) {
    container.innerHTML = `
      <div class="p-4 text-center text-gray-500 dark:text-gray-400">
        <svg class="w-8 h-8 mx-auto mb-2 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
        </svg>
        <p class="text-sm">No users found</p>
      </div>
    `;
    return;
  }
  
  allUsers.forEach(user => {
    const div = document.createElement('div');
    div.className = 'flex items-center space-x-3 p-3 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors cursor-pointer';
    div.onclick = () => toggleUserCheckbox(user.user_id);
    div.innerHTML = `
      <input type="checkbox" id="user-${user.user_id}" value="${user.user_id}" onchange="updateSelectedCount()" class="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 focus:ring-2">
      <div class="flex-1 min-w-0">
        <div class="flex items-center justify-between">
          <label for="user-${user.user_id}" class="text-sm font-medium text-gray-900 dark:text-gray-100 truncate cursor-pointer">
            ${user.user_id}
          </label>
          <span class="text-xs px-2 py-1 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 rounded-full">
            ${user.platform || 'Unknown'}
          </span>
        </div>
        <div class="text-xs text-gray-500 dark:text-gray-400 mt-1">
          Credits: ${user.remaining_credit || 0}
        </div>
      </div>
    `;
    container.appendChild(div);
  });
  
  updateSelectedCount();
}

function handleTargetUsersChange() {
  const targetUsers = document.getElementById('target-users').value;
  const userSelection = document.getElementById('user-selection');
  
  if (targetUsers === 'specific') {
    userSelection.classList.remove('hidden');
    if (allUsers.length === 0) {
      // Show loading state
      const container = document.getElementById('user-checkboxes');
      container.innerHTML = `
        <div class="p-4 text-center text-gray-500 dark:text-gray-400">
          <svg class="w-6 h-6 mx-auto mb-2 animate-spin text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <p class="text-sm">Loading users...</p>
        </div>
      `;
      loadUsersForNotifications();
    } else {
      populateUserCheckboxes();
    }
  } else {
    userSelection.classList.add('hidden');
  }
}

function toggleUserCheckbox(userId) {
  const checkbox = document.getElementById(`user-${userId}`);
  if (checkbox) {
    const currentChecked = document.querySelectorAll('#user-checkboxes input[type="checkbox"]:checked').length;
    
    if (!checkbox.checked && currentChecked >= 10) {
      toast('You can only select up to 10 users at a time', 'error');
      return;
    }
    
    checkbox.checked = !checkbox.checked;
    updateSelectedCount();
  }
}

function deselectAllUsers() {
  const checkboxes = document.querySelectorAll('#user-checkboxes input[type="checkbox"]');
  checkboxes.forEach(checkbox => {
    checkbox.checked = false;
  });
  updateSelectedCount();
}

function updateSelectedCount() {
  const checkboxes = document.querySelectorAll('#user-checkboxes input[type="checkbox"]:checked');
  const count = checkboxes.length;
  const countElement = document.getElementById('selected-count');
  if (countElement) {
    countElement.textContent = count;
  }
}

function filterUsers() {
  const searchTerm = document.getElementById('user-search').value.toLowerCase();
  const userRows = document.querySelectorAll('#user-checkboxes > div');
  
  userRows.forEach(row => {
    const userId = row.querySelector('label').textContent.toLowerCase();
    const platform = row.querySelector('span').textContent.toLowerCase();
    
    if (userId.includes(searchTerm) || platform.includes(searchTerm)) {
      row.style.display = '';
    } else {
      row.style.display = 'none';
    }
  });
}


async function sendNotification(event) {
  event.preventDefault();
  
  const title = document.getElementById('notification-title').value;
  const body = document.getElementById('notification-body').value;
  const targetUsers = document.getElementById('target-users').value;
  let targetUserIds = 'all';
  if (targetUsers === 'specific') {
    const checkboxes = document.querySelectorAll('#user-checkboxes input[type="checkbox"]:checked');
    targetUserIds = Array.from(checkboxes).map(cb => cb.value);
    
    console.log('Selected users for notification:', targetUserIds);
    
    if (targetUserIds.length === 0) {
      toast('Please select at least one user', 'error');
      return;
    }
    
    if (targetUserIds.length > 10) {
      toast('You can only select up to 10 users at a time', 'error');
      return;
    }
  }
  
  try {
    console.log('Using token:', token ? 'Token exists' : 'No token found');
    console.log('Token value:', token);
    
    let successCount = 0;
    let errorCount = 0;
    const errors = [];
    
    if (targetUserIds === 'all') {
      // Send to all users (no topic)
  

      const payload = {
        notification: {
          title: title,
          body: body,
        },
        topic: 'all',
      };
      
      console.log('Sending notification to all users with payload:', payload);
      
      const response = await authenticatedFetch('/api/admin/notifications/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      
      console.log('Response status:', response.status);
      const result = await response.json();
      console.log('Response body:', result);
      
      if (response.ok) {
        successCount = 1;
      } else {
        errorCount = 1;
        errors.push(result.error || response.statusText);
      }
    } else {
      // Send to specific users (loop through each user)
      console.log('Sending notifications to specific users:', targetUserIds);
      
      for (const userId of targetUserIds) {
     
        const payload = {
          notification: {
            title: title,
            body: body,
          },
          topic: userId,
        };
          
        console.log(`Sending notification to user ${userId}:`, payload);
        
        const response = await authenticatedFetch('/api/admin/notifications/send', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(payload)
        });
        
        console.log(`Response status for user ${userId}:`, response.status);
        const result = await response.json();
        console.log(`Response body for user ${userId}:`, result);
        
        if (response.ok) {
          successCount++;
        } else {
          errorCount++;
          errors.push(`${userId}: ${result.error || response.statusText}`);
        }
        
        // Small delay between requests to avoid overwhelming the server
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
    
    // Show result
    if (errorCount === 0) {
      if (targetUserIds === 'all') {
        toast('🎉 Notification sent to all users successfully!');
      } else {
        toast(`Notification sent successfully to ${successCount} user(s)!`);
      }
    } else if (successCount === 0) {
      if (targetUserIds === 'all') {
        toast('❌ Failed to send notification to all users. Please try again.', true);
      } else {
        toast(`Failed to send notification to any users. Errors: ${errors.join(', ')}`, true);
      }
    } else {
      toast(`Notification sent to ${successCount} user(s), failed for ${errorCount} user(s). Errors: ${errors.join(', ')}`, true);
    }
    
    // Clear form only if all notifications were successful
    if (errorCount === 0) {
      document.getElementById('notification-title').value = '';
      document.getElementById('notification-body').value = '';
      document.getElementById('target-users').value = 'all';
      document.getElementById('user-selection').classList.add('hidden');
      // Uncheck all checkboxes
      document.querySelectorAll('#user-checkboxes input[type="checkbox"]').forEach(cb => cb.checked = false);
      updateSelectedCount();
    }
    
  } catch (err) {
    console.error('Failed to send notification - Network/Parse error:', err);
    console.error('Error details:', {
      message: err.message,
      stack: err.stack,
      name: err.name
    });
    toast(`Failed to send notification: ${err.message}`, 'error');
  }
}

// User logs functions
async function loadUserLogs(userId) {
  try {
    const response = await fetch(`/api/logs/user/${userId}?limit=50`, {
      headers: { 'Authorization': `Bearer ${localStorage.getItem('adminToken')}` }
    });
    const json = await response.json();
    const logs = json.data || [];
    
    renderUserLogs(logs);
    document.getElementById('user-logs-count').textContent = logs.length;
  } catch (err) {
    console.error('Failed to load user logs:', err);
    toast('Failed to load user logs', 'error');
  }
}

async function refreshUserLogs() {
  const userId = document.getElementById('detail-user-id').value;
  if (userId) {
    await loadUserLogs(userId);
  }
}

function renderUserLogs(logs) {
  const container = document.getElementById('user-logs-container');
  container.innerHTML = '';
  
  if (logs.length === 0) {
    container.innerHTML = `
      <div class="p-6 text-center text-gray-500 dark:text-gray-400">
        <i class="fas fa-file-alt text-4xl mx-auto mb-3 text-gray-400"></i>
        <p class="text-sm">No logs found for this user</p>
      </div>
    `;
    return;
  }
  
  logs.forEach(log => {
    const logElement = document.createElement('div');
    logElement.className = 'p-4 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors';
    
    const createdAt = new Date(log.created_at).toLocaleString();
    const groupInfo = getGroupInfo(log.group);
    
    logElement.innerHTML = `
      <div class="flex items-start justify-between">
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 mb-2">
            <span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${groupInfo.badgeClass}">
              <i class="${groupInfo.icon} mr-1"></i>
              ${groupInfo.label}
            </span>
            <span class="text-xs text-gray-500 dark:text-gray-400">${createdAt}</span>
          </div>
          <p class="text-sm text-gray-900 dark:text-gray-100 break-words">${log.log}</p>
        </div>
      </div>
    `;
    
    container.appendChild(logElement);
  });
}

function getGroupInfo(group) {
  const groupMap = {
    'music_generation': {
      label: 'Music Generation',
      icon: 'fas fa-music',
      badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200'
    },
    'lyrics_generation': {
      label: 'Lyrics Generation',
      icon: 'fas fa-file-alt',
      badgeClass: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-200'
    },
    'music_callback': {
      label: 'Music Callback',
      icon: 'fas fa-bell',
      badgeClass: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200'
    },
    'user_management': {
      label: 'User Management',
      icon: 'fas fa-users',
      badgeClass: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-200'
    },
    'system': {
      label: 'System',
      icon: 'fas fa-cog',
      badgeClass: 'bg-gray-100 text-gray-800 dark:bg-gray-900/40 dark:text-gray-200'
    }
  };
  
  return groupMap[group] || {
    label: 'General',
    icon: 'fas fa-info-circle',
    badgeClass: 'bg-gray-100 text-gray-800 dark:bg-gray-900/40 dark:text-gray-200'
  };
}

// Logs page functions
let allLogs = [];
let filteredLogs = [];

async function loadLogs() {
  try {
    if (!token) {
      toast('Please login first', true);
      return;
    }

    const response = await authenticatedFetch('/api/admin/logs');
    const json = await response.json();
    allLogs = json.data || [];
    filteredLogs = [...allLogs];
    
    renderLogs();
    updateLogsCount();
    populateUserFilter();
  } catch (err) {
    console.error('Failed to load logs:', err);
    toast('Failed to load logs', true);
  }
}

async function refreshLogs() {
  const refreshIcon = document.getElementById('refresh-logs-icon');
  refreshIcon.classList.add('animate-spin');
  
  try {
    await loadLogs();
  } finally {
    refreshIcon.classList.remove('animate-spin');
  }
}

function populateUserFilter() {
  const userFilter = document.getElementById('logs-user-filter');
  const uniqueUsers = [...new Set(allLogs.map(log => log.user_id))];
  
  // Clear existing options except "All Users"
  userFilter.innerHTML = '<option value="">All Users</option>';
  
  // Add user options
  uniqueUsers.forEach(userId => {
    const option = document.createElement('option');
    option.value = userId;
    option.textContent = userId;
    userFilter.appendChild(option);
  });
}

function filterLogs() {
  const userFilter = document.getElementById('logs-user-filter').value;
  const dateFrom = document.getElementById('logs-date-from').value;
  const dateTo = document.getElementById('logs-date-to').value;
  
  filteredLogs = allLogs.filter(log => {
    // User filter
    if (userFilter && log.user_id !== userFilter) {
      return false;
    }
    
    // Date range filter
    const logDate = new Date(log.created_at);
    if (dateFrom) {
      const fromDate = new Date(dateFrom);
      if (logDate < fromDate) {
        return false;
      }
    }
    if (dateTo) {
      const toDate = new Date(dateTo);
      toDate.setHours(23, 59, 59, 999); // End of day
      if (logDate > toDate) {
        return false;
      }
    }
    
    return true;
  });
  
  renderLogs();
  updateLogsCount();
}

function clearLogsFilters() {
  document.getElementById('logs-user-filter').value = '';
  document.getElementById('logs-date-from').value = '';
  document.getElementById('logs-date-to').value = '';
  
  filteredLogs = [...allLogs];
  renderLogs();
  updateLogsCount();
}

function renderLogs() {
  const container = document.getElementById('logs-container');
  container.innerHTML = '';
  
  if (filteredLogs.length === 0) {
    container.innerHTML = `
      <div class="p-6 text-center text-gray-500 dark:text-gray-400">
        <i class="fas fa-file-alt text-4xl mx-auto mb-3 text-gray-400"></i>
        <p class="text-sm">No logs found</p>
      </div>
    `;
    return;
  }
  
  // Sort logs by date (newest first)
  const sortedLogs = [...filteredLogs].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  
  sortedLogs.forEach(log => {
    const logElement = document.createElement('div');
    logElement.className = 'p-4 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors';
    
    const createdAt = new Date(log.created_at).toLocaleString();
    const groupInfo = getGroupInfo(log.group);
    
    logElement.innerHTML = `
      <div class="flex items-start justify-between">
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 mb-2">
            <span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${groupInfo.badgeClass}">
              <i class="${groupInfo.icon} mr-1"></i>
              ${groupInfo.label}
            </span>
            <span class="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200">
              <i class="fas fa-user mr-1"></i>
              ${log.user_id}
            </span>
            <span class="text-xs text-gray-500 dark:text-gray-400">${createdAt}</span>
          </div>
          <p class="text-sm text-gray-900 dark:text-gray-100 break-words">${log.log}</p>
        </div>
      </div>
    `;
    
    container.appendChild(logElement);
  });
}

function updateLogsCount() {
  document.getElementById('logs-count').textContent = filteredLogs.length;
}

// Initialize active nav button on load
// Settings page functions
let currentEnvSettings = {};

async function loadEnvSettings() {
  try {
    if (!token) {
      toast('Please login first', true);
      return;
    }

    const response = await authenticatedFetch('/api/admin/settings');
    const json = await response.json();
    
    if (response.ok) {
      currentEnvSettings = json.data || {};
      console.log('[loadEnvSettings] Received settings:', currentEnvSettings);
      console.log('[loadEnvSettings] REVENUECAT_API_KEY value:', currentEnvSettings.REVENUECAT_API_KEY);
      
      populateEnvSettingsForm();
      renderCurrentSettings();
      
      // Check for missing variables and show warning
      const requiredVars = [
        'SUNO_API_BASE', 'SUNO_API_KEY', 'PUBLIC_CALLBACK_BASE_URL', 'SUNO_API_MODEL', 'REVENUECAT_API_KEY',
        'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_DB_URL',
        'ADMIN_USERNAME', 'ADMIN_PASSWORD', 'ADMIN_JWT_SECRET'
      ];
      const missingVars = requiredVars.filter(varName => !currentEnvSettings[varName] || currentEnvSettings[varName].trim() === '');
      console.log('[loadEnvSettings] Missing variables:', missingVars);
      
      if (missingVars.length > 0) {
        showMissingEnvVarsWarning(missingVars);
        envVarsConfigured = false; // Set flag to false
      } else {
        hideMissingEnvVarsWarning();
        envVarsConfigured = true; // Set flag to true
      }
      
      // Check Firebase key status when loading API settings
      checkFirebaseKeyStatus();
    } else {
      if (response.status === 401) {
        toast('❌ Please login first to access settings', true);
      } else if (response.status === 403) {
        toast('❌ Access denied. Invalid admin credentials', true);
      } else {
        toast(`❌ Failed to load settings: ${json.error || 'Unknown error'}`, true);
      }
    }
  } catch (err) {
    console.error('Failed to load settings:', err);
    toast('Failed to load settings', true);
  }
}

function populateEnvSettingsForm() {
  const envVars = [
    'SUNO_API_BASE',
    'SUNO_API_KEY', 
    'PUBLIC_CALLBACK_BASE_URL',
    'SUNO_API_MODEL',
    'REVENUECAT_API_KEY',
    'SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'SUPABASE_DB_URL',
    'ADMIN_USERNAME',
    'ADMIN_PASSWORD',
    'ADMIN_JWT_SECRET'
  ];

  envVars.forEach(key => {
    const input = document.getElementById(key);
    if (input) {
      input.value = currentEnvSettings[key] || '';
    }
  });
}

function renderCurrentSettings() {
  const container = document.getElementById('current-settings-container');
  container.innerHTML = '';

  if (Object.keys(currentEnvSettings).length === 0) {
    container.innerHTML = `
      <div class="p-6 text-center text-gray-500 dark:text-gray-400">
        <i class="fas fa-cog text-4xl mx-auto mb-3 text-gray-400"></i>
        <p class="text-sm">No environment variables loaded</p>
      </div>
    `;
    return;
  }

  Object.entries(currentEnvSettings).forEach(([key, value]) => {
    // Skip processed_transactions from display
    if (key === 'processed_transactions') {
      return;
    }
    
    const settingElement = document.createElement('div');
    settingElement.className = 'p-4 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors';
    
    const maskedValue = isPasswordField(key) ? '••••••••' : value;
    
    settingElement.innerHTML = `
      <div class="flex items-start justify-between">
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 mb-2">
            <span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-200">
              <i class="fas fa-key mr-1"></i>
              ${key}
            </span>
          </div>
          <p class="text-sm text-gray-900 dark:text-gray-100 break-words font-mono">${maskedValue}</p>
        </div>
      </div>
    `;
    
    container.appendChild(settingElement);
  });
}

function isPasswordField(key) {
  const passwordFields = ['SUNO_API_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'ADMIN_PASSWORD', 'ADMIN_JWT_SECRET', 'REVENUECAT_API_KEY'];
  return passwordFields.includes(key);
}

async function saveEnvSettings(event) {
  event.preventDefault();
  
  try {
    if (!token) {
      toast('Please login first', true);
      return;
    }

    const envVars = [
      'SUNO_API_BASE',
      'SUNO_API_KEY', 
      'PUBLIC_CALLBACK_BASE_URL',
      'SUNO_API_MODEL',
      'REVENUECAT_API_KEY',
      'SUPABASE_URL',
      'SUPABASE_SERVICE_ROLE_KEY',
      'SUPABASE_DB_URL',
      'ADMIN_USERNAME',
      'ADMIN_PASSWORD',
      'ADMIN_JWT_SECRET'
    ];

    const settings = {};
    envVars.forEach(key => {
      const input = document.getElementById(key);
      if (input && input.value.trim()) {
        settings[key] = input.value.trim();
      }
    });

    const response = await authenticatedFetch('/api/admin/settings', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ settings })
    });

    const json = await response.json();
    
    if (response.ok) {
      // Check if we're in production mode (read-only environment)
      const isProductionMode = json.warning && (
        json.warning.includes('read-only environment') || 
        json.warning.includes('In production, please set these as actual environment variables')
      );
      
      if (isProductionMode) {
        toast('✅ Environment settings saved in memory (production mode)!');
        // Show download dialog after a short delay
        setTimeout(() => {
          showDownloadEnvDialog();
        }, 1000);
      } else {
        toast('✅ Environment settings saved successfully!');
      }
      
      await loadEnvSettings(); // Reload to show updated values
      
      // Check if all required variables are now filled
      const requiredVars = [
        'SUNO_API_BASE', 'SUNO_API_KEY', 'PUBLIC_CALLBACK_BASE_URL', 'SUNO_API_MODEL', 'REVENUECAT_API_KEY',
        'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_DB_URL',
        'ADMIN_USERNAME', 'ADMIN_PASSWORD', 'ADMIN_JWT_SECRET'
      ];
      const missingVars = requiredVars.filter(varName => !settings[varName] || settings[varName].trim() === '');
      
      if (missingVars.length === 0) {
        hideMissingEnvVarsWarning();
        envVarsConfigured = true; // Set global flag to true
        if (!isProductionMode) {
          toast('🎉 All environment variables configured! You can now use all features.', false);
        }
        console.log('[saveEnvSettings] All environment variables configured, navigation unlocked');
      }
    } else {
      toast(`❌ Failed to save settings: ${json.error || 'Unknown error'}`, true);
    }
  } catch (err) {
    console.error('Failed to save settings:', err);
    toast('Failed to save settings', true);
  }
}

function resetEnvSettings() {
  populateEnvSettingsForm();
  toast('Settings reset to current values');
}

// Debug function to check environment variables
async function debugEnvVariables() {
  try {
    if (!token) {
      console.log('❌ Not logged in');
      return;
    }

    console.log('🔍 Debugging environment variables...');
    
    // Check current settings
    console.log('📋 Current settings:', currentEnvSettings);
    
    // Fetch fresh settings from backend
    const response = await authenticatedFetch('/api/admin/settings');
    const json = await response.json();
    
    if (response.ok) {
      console.log('✅ Backend response:', json.data);
      console.log('🔑 REVENUECAT_API_KEY from backend:', json.data.REVENUECAT_API_KEY);
      console.log('📊 REVENUECAT_API_KEY length:', json.data.REVENUECAT_API_KEY ? json.data.REVENUECAT_API_KEY.length : 'undefined');
    } else {
      console.log('❌ Backend error:', json);
    }
    
    // Check debug endpoint
    const debugResponse = await authenticatedFetch('/api/admin/debug-env');
    const debugJson = await debugResponse.json();
    
    if (debugResponse.ok) {
      console.log('🐛 Debug endpoint response:', debugJson.data);
    } else {
      console.log('❌ Debug endpoint error:', debugJson);
    }
    
  } catch (error) {
    console.error('❌ Debug error:', error);
  }
}

// Make debug function available globally
window.debugEnvVariables = debugEnvVariables;

function togglePasswordVisibility() {
  const passwordFields = ['SUNO_API_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'ADMIN_PASSWORD', 'ADMIN_JWT_SECRET', 'REVENUECAT_API_KEY'];
  const toggleIcon = document.getElementById('password-toggle-icon');
  const toggleText = document.getElementById('password-toggle-text');
  
  const isCurrentlyVisible = document.getElementById('SUNO_API_KEY').type === 'text';
  
  passwordFields.forEach(key => {
    const input = document.getElementById(key);
    if (input) {
      input.type = isCurrentlyVisible ? 'password' : 'text';
    }
  });
  
  if (isCurrentlyVisible) {
    toggleIcon.className = 'fas fa-eye text-lg';
    toggleText.textContent = 'Show Passwords';
  } else {
    toggleIcon.className = 'fas fa-eye-slash text-lg';
    toggleText.textContent = 'Hide Passwords';
  }
}

async function refreshSettings() {
  const icon = document.getElementById('refresh-settings-icon');
  icon.classList.add('animate-spin');
  
  try {
    await loadEnvSettings();
  } finally {
    setTimeout(() => {
      icon.classList.remove('animate-spin');
    }, 500);
  }
}

// Show download .env dialog
function showDownloadEnvDialog() {
  const modal = document.getElementById('download-env-modal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

// Close download .env dialog
function closeDownloadEnvModal() {
  const modal = document.getElementById('download-env-modal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

// Download .env file function
async function downloadEnvFile() {
  try {
    if (!token) {
      toast('Please login first', true);
      return;
    }

    const response = await fetch('/api/admin/download-env', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`
        // Don't set Content-Type for file downloads
      }
    });

    // Check for unauthorized responses
    if (response.status === 401 || response.status === 403) {
      handleUnauthorized();
      throw new Error('Unauthorized');
    }

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Failed to download .env file');
    }

    // Get the file content
    const envContent = await response.text();
    
    // Create a blob and download it
    const blob = new Blob([envContent], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '.env';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    
    // Close the modal
    closeDownloadEnvModal();
    
    toast('.env file downloaded successfully');
  } catch (error) {
    console.error('Error downloading .env file:', error);
    toast('Failed to download .env file: ' + error.message, true);
  }
}

// App Settings page functions
let appSettings = [];
let currentEditingSetting = null;
let ckEditorInstance = null;
let isRichTextMode = true;

async function loadAppSettings() {
  try {
    if (!token) {
      toast('Please login first', true);
      return;
    }

    const response = await authenticatedFetch('/api/admin/app-settings');
    const json = await response.json();
    
    if (response.ok) {
      appSettings = json.data || [];
      renderAppSettings();
    } else {
      if (response.status === 401) {
        toast('❌ Please login first to access app settings', true);
      } else if (response.status === 403) {
        toast('❌ Access denied. Invalid admin credentials', true);
      } else {
        toast(`❌ Failed to load app settings: ${json.error || 'Unknown error'}`, true);
      }
    }
  } catch (err) {
    console.error('Failed to load app settings:', err);
    toast('Failed to load app settings', true);
  }
}

function renderAppSettings() {
  const tbody = document.querySelector('#app-settings tbody');
  tbody.innerHTML = '';

  if (appSettings.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="4" class="px-4 sm:px-6 py-4 text-center text-gray-500 dark:text-gray-400">
          <i class="fas fa-cog text-4xl mx-auto mb-3 text-gray-400"></i>
          <p class="text-sm">No app settings found</p>
        </td>
      </tr>
    `;
    return;
  }

  // Define setting metadata
  const settingMetadata = {
    'privacy_policy': {
      name: 'Privacy Policy',
      description: 'Website privacy policy and data handling information'
    },
    'terms_of_usage': {
      name: 'Terms of Usage',
      description: 'Terms and conditions for using the service'
    }
  };

  appSettings.forEach(setting => {
    // Skip product_packages and processed_transactions from the Application Settings table
    if (setting.key === 'product_packages' || setting.key === 'processed_transactions') {
      return;
    }
    
    const row = document.createElement('tr');
    row.className = 'hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors';
    
    const metadata = settingMetadata[setting.key] || {
      name: setting.key,
      description: 'Custom setting'
    };
    
    // Format last updated date
    const lastUpdated = setting.updated_at ? new Date(setting.updated_at).toLocaleDateString() : 'Never';
    
    row.innerHTML = `
      <td class="px-4 sm:px-6 py-4 text-sm font-medium text-gray-900 dark:text-gray-100">
        ${metadata.name}
      </td>
      <td class="px-4 sm:px-6 py-4 text-sm text-gray-500 dark:text-gray-400">
        ${metadata.description}
      </td>
      <td class="px-4 sm:px-6 py-4 text-sm text-gray-500 dark:text-gray-400">
        ${lastUpdated}
      </td>
      <td class="px-4 sm:px-6 py-4 text-sm">
        <div class="flex gap-2">
          <button onclick="editSetting('${setting.key}')" class="inline-flex items-center gap-1 px-3 py-1.5 text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors" title="Edit">
            <i class="fas fa-edit text-sm"></i>
            Edit
        </button>
        </div>
      </td>
    `;
    
    tbody.appendChild(row);
  });
}

// Hardcoded Product Packages
const HARDCODED_PRODUCT_PACKAGES = [
  {
    productId: 'starter',
    name: 'Starter',
    credits: 10,
    description: 'Perfect for trying out our AI music generation',
    color: 'from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20',
    borderColor: 'border-blue-200 dark:border-blue-800',
    icon: 'fas fa-star',
    popular: false
  },
  {
    productId: 'creator',
    name: 'Creator',
    credits: 50,
    description: 'Great for content creators and musicians',
    color: 'from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20',
    borderColor: 'border-purple-200 dark:border-purple-800',
    icon: 'fas fa-music',
    popular: true
  },
  {
    productId: 'pro',
    name: 'Pro',
    credits: 200,
    description: 'For professional music production and heavy usage',
    color: 'from-emerald-50 to-teal-50 dark:from-emerald-900/20 dark:to-teal-900/20',
    borderColor: 'border-emerald-200 dark:border-emerald-800',
    icon: 'fas fa-crown',
    popular: false
  }
];

// Product Packages Functions
async function loadProductPackages() {
  try {
    if (!token) {
      console.log('[loadProductPackages] No token, skipping');
      return;
    }

    // Use hardcoded packages for UI, but save only productId and credits to database
    productPackages = [...HARDCODED_PRODUCT_PACKAGES];
    
    // Create simplified packages for database (only productId and credits)
    const simplifiedPackages = HARDCODED_PRODUCT_PACKAGES.map(pkg => ({
      productId: pkg.productId,
      credits: pkg.credits
    }));
    
    // Save simplified packages to database for backend compatibility
    const response = await authenticatedFetch('/api/admin/app-settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: 'product_packages',
        value: JSON.stringify(simplifiedPackages)
      })
    });

    if (response.ok) {
      console.log('[loadProductPackages] Hardcoded packages saved to database');
    } else {
      console.warn('[loadProductPackages] Failed to save packages to database, but using hardcoded ones');
    }
    
    renderProductPackages();
  } catch (err) {
    console.error('[loadProductPackages] Error loading product packages:', err);
    // Fallback to hardcoded packages even if there's an error
    productPackages = [...HARDCODED_PRODUCT_PACKAGES];
    renderProductPackages();
  }
}

function renderProductPackages() {
  const container = document.getElementById('product-packages-container');
  if (!container) return;

  container.innerHTML = '';

  if (productPackages.length === 0) {
    container.innerHTML = `
      <div class="col-span-full text-center py-8">
        <i class="fas fa-box text-4xl text-gray-400 mb-3"></i>
        <p class="text-gray-500 dark:text-gray-400">No product packages found</p>
        <p class="text-sm text-gray-400 dark:text-gray-500 mt-1">Hardcoded packages will be loaded automatically</p>
      </div>
    `;
    return;
  }

  productPackages.forEach((pkg, index) => {
    const packageCard = document.createElement('div');
    const popularBadge = pkg.popular ? `
      <div class="absolute -top-2 -right-2 bg-gradient-to-r from-yellow-400 to-orange-500 text-white text-xs font-bold px-2 py-1 rounded-full shadow-lg">
        <i class="fas fa-star mr-1"></i>
        Popular
      </div>
    ` : '';

    packageCard.className = `relative bg-gradient-to-br ${pkg.color} border ${pkg.borderColor} rounded-xl p-6 hover:shadow-lg transition-all duration-200 transform hover:scale-105`;

    packageCard.innerHTML = `
      ${popularBadge}
      <div class="flex items-start justify-between mb-4">
        <div class="flex-1">
          <div class="flex items-center gap-3 mb-2">
            <div class="w-12 h-12 bg-white dark:bg-gray-800 rounded-lg flex items-center justify-center shadow-sm">
              <i class="${pkg.icon} text-xl text-gray-600 dark:text-gray-300"></i>
            </div>
            <div>
              <h4 class="font-bold text-gray-900 dark:text-gray-100 text-xl">
                ${pkg.name}
              </h4>
              <p class="text-sm text-gray-600 dark:text-gray-400">
                ${pkg.description}
              </p>
            </div>
          </div>
          <div class="bg-white dark:bg-gray-800 rounded-lg p-3 mb-3">
            <div class="flex items-center justify-between">
              <span class="text-sm text-gray-600 dark:text-gray-400">Credits</span>
              <span class="text-2xl font-bold text-gray-900 dark:text-gray-100">${pkg.credits}</span>
            </div>
          </div>
          <div class="text-xs text-gray-500 dark:text-gray-400 font-mono bg-gray-100 dark:bg-gray-800 rounded px-2 py-1">
            ${pkg.productId}
          </div>
        </div>
      </div>
      <div class="flex gap-2">
        <button onclick="editProductPackage(${index})" class="w-full bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 px-4 py-2 rounded-lg transition-colors text-sm font-medium">
          <i class="fas fa-edit mr-2"></i>
          Edit Credits
        </button>
      </div>
    `;

    container.appendChild(packageCard);
  });
}

function showAddProductDialog() {
  toast('Cannot add new packages. Using hardcoded Starter, Creator, and Pro packages only.', true);
}

function closeProductDialog() {
  const dialog = document.getElementById('product-package-dialog');
  if (dialog) {
    dialog.classList.add('hidden');
  }
}

function editProductPackage(index) {
  const pkg = productPackages[index];
  if (!pkg) return;

  const dialog = document.getElementById('product-package-dialog');
  const form = document.getElementById('product-package-form');
  const title = document.getElementById('product-dialog-title');
  
  if (dialog && form && title) {
    // Populate form
    const productIdInput = document.getElementById('product-id');
    const creditsInput = document.getElementById('product-credits');
    
    productIdInput.value = pkg.productId;
    productIdInput.readOnly = true;
    productIdInput.classList.add('bg-gray-100', 'dark:bg-gray-700');
    productIdInput.classList.remove('bg-white', 'dark:bg-gray-800');
    
    creditsInput.value = pkg.credits;
    creditsInput.focus();
    
    form.dataset.editIndex = index;
    title.textContent = `Edit ${pkg.name} Package Credits`;
    
    // Show dialog
    dialog.classList.remove('hidden');
  }
}

async function saveProductPackage(event) {
  event.preventDefault();

  const credits = parseInt(document.getElementById('product-credits').value);
  const editIndex = document.getElementById('product-package-form').dataset.editIndex;

  if (!credits || credits < 1) {
    toast('Please enter a valid credit amount (minimum 1)', true);
    return;
  }

  try {
    if (editIndex !== undefined && editIndex !== '') {
      // Edit existing package - only update credits
      const originalPackage = HARDCODED_PRODUCT_PACKAGES[editIndex];
      productPackages[editIndex] = {
        ...originalPackage,
        credits: credits
      };
      
      toast(`✅ ${originalPackage.name} package credits updated to ${credits}`);
    } else {
      // This shouldn't happen with hardcoded packages, but handle gracefully
      toast('Cannot add new packages - using hardcoded packages only', true);
      return;
    }

    // Create simplified packages for database (only productId and credits)
    const simplifiedPackages = productPackages.map(pkg => ({
      productId: pkg.productId,
      credits: pkg.credits
    }));
    
    // Save simplified packages to database for backend compatibility
    const response = await authenticatedFetch('/api/admin/app-settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: 'product_packages',
        value: JSON.stringify(simplifiedPackages)
      })
    });

    if (response.ok) {
      closeProductDialog();
      renderProductPackages(); // Re-render with updated credits
    } else {
      const error = await response.json();
      toast(`Failed to save package: ${error.error || 'Unknown error'}`, true);
    }
  } catch (error) {
    console.error('Failed to save product package:', error);
    toast('Failed to save product package', true);
  }
}


async function saveProductPackagesToServer() {
  try {
    // Create simplified packages for database (only productId and credits)
    const simplifiedPackages = productPackages.map(pkg => ({
      productId: pkg.productId,
      credits: pkg.credits
    }));
    
    const response = await authenticatedFetch('/api/admin/app-settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: 'product_packages',
        value: JSON.stringify(simplifiedPackages)
      })
    });

    if (response.ok) {
      toast('Product packages updated successfully');
      await loadProductPackages();
    } else {
      const error = await response.json();
      toast(`Failed to update packages: ${error.error || 'Unknown error'}`, true);
    }
  } catch (error) {
    console.error('Failed to save product packages:', error);
    toast('Failed to save product packages', true);
  }
}

// Edit setting function - navigate to edit page
function editSetting(key) {
  console.log('Edit setting called with key:', key);
  console.log('Available app settings:', appSettings);
  
  const setting = appSettings.find(s => s.key === key);
  if (!setting) {
    console.error('Setting not found for key:', key);
    toast('Setting not found', true);
    return;
  }
  
  console.log('Found setting:', setting);
  currentEditingSetting = setting;
  
  // Update page content
  const settingMetadata = {
    'privacy_policy': {
      name: 'Privacy Policy',
      description: 'Edit the privacy policy content using the rich text editor'
    },
    'terms_of_usage': {
      name: 'Terms of Usage',
      description: 'Edit the terms of usage content using the rich text editor'
    }
  };
  
  const metadata = settingMetadata[key] || {
    name: key,
    description: 'Edit the setting content using the rich text editor'
  };
  
  document.getElementById('edit-page-title').textContent = `Edit ${metadata.name}`;
  document.getElementById('edit-page-description').textContent = metadata.description;
  document.getElementById('editor-title').textContent = `${metadata.name} Editor`;
  
  // Navigate to edit page
  showPage('app-settings-edit');
  
  // Initialize CKEditor 5 if not already done
  setTimeout(() => {
    console.log('Initializing CKEditor 5 with setting:', currentEditingSetting);
    initializeCKEditor5();
  }, 100);
}

// Initialize CKEditor 5
async function initializeCKEditor5() {
  if (ckEditorInstance) {
    await ckEditorInstance.destroy();
    ckEditorInstance = null;
  }
  
  const editorElement = document.getElementById('html-editor');
  if (!editorElement) return;
  
  // Clear the element first
  editorElement.innerHTML = '';
  
  // Get the content to load
  const contentToLoad = currentEditingSetting ? currentEditingSetting.value : '';
  console.log('Current editing setting:', currentEditingSetting);
  console.log('Content to load:', contentToLoad);
  console.log('Content length:', contentToLoad ? contentToLoad.length : 0);
  
  try {
    // Initialize CKEditor 5 with enhanced features
    ckEditorInstance = await ClassicEditor.create(editorElement, {
      toolbar: {
        items: [
          'heading', '|',
          'fontSize', 'fontFamily', 'fontColor', 'fontBackgroundColor', '|',
          'bold', 'italic', 'underline', 'strikethrough', 'subscript', 'superscript', '|',
          'alignment', '|',
          'link', 'insertImage', 'mediaEmbed', '|',
          'bulletedList', 'numberedList', 'todoList', '|',
          'outdent', 'indent', '|',
          'blockQuote', 'codeBlock', '|',
          'insertTable', 'horizontalLine', '|',
          'specialCharacters', '|',
          'findAndReplace', '|',
          'selectAll', '|',
          'undo', 'redo', '|',
          'sourceEditing'
        ],
        shouldNotGroupWhenFull: true
      },
      language: 'en',
      fontSize: {
        options: [
          9, 11, 13, 'default', 17, 19, 21, 24, 28, 32, 36, 48, 60, 72
        ],
        supportAllValues: true
      },
      fontFamily: {
        options: [
          'default',
          'Arial, Helvetica, sans-serif',
          'Courier New, Courier, monospace',
          'Georgia, serif',
          'Lucida Sans Unicode, Lucida Grande, sans-serif',
          'Tahoma, Geneva, sans-serif',
          'Times New Roman, Times, serif',
          'Trebuchet MS, Helvetica, sans-serif',
          'Verdana, Geneva, sans-serif'
        ],
        supportAllValues: true
      },
      fontColor: {
        colors: [
          { color: 'hsl(0, 0%, 0%)', label: 'Black' },
          { color: 'hsl(0, 0%, 30%)', label: 'Dim grey' },
          { color: 'hsl(0, 0%, 60%)', label: 'Grey' },
          { color: 'hsl(0, 0%, 90%)', label: 'Light grey' },
          { color: 'hsl(0, 0%, 100%)', label: 'White', hasBorder: true },
          { color: 'hsl(0, 75%, 60%)', label: 'Red' },
          { color: 'hsl(30, 75%, 60%)', label: 'Orange' },
          { color: 'hsl(60, 75%, 60%)', label: 'Yellow' },
          { color: 'hsl(90, 75%, 60%)', label: 'Light green' },
          { color: 'hsl(120, 75%, 60%)', label: 'Green' },
          { color: 'hsl(150, 75%, 60%)', label: 'Aquamarine' },
          { color: 'hsl(180, 75%, 60%)', label: 'Turquoise' },
          { color: 'hsl(210, 75%, 60%)', label: 'Light blue' },
          { color: 'hsl(240, 75%, 60%)', label: 'Blue' },
          { color: 'hsl(270, 75%, 60%)', label: 'Purple' }
        ]
      },
      fontBackgroundColor: {
        colors: [
          { color: 'hsl(0, 0%, 0%)', label: 'Black' },
          { color: 'hsl(0, 0%, 30%)', label: 'Dim grey' },
          { color: 'hsl(0, 0%, 60%)', label: 'Grey' },
          { color: 'hsl(0, 0%, 90%)', label: 'Light grey' },
          { color: 'hsl(0, 0%, 100%)', label: 'White', hasBorder: true },
          { color: 'hsl(0, 75%, 60%)', label: 'Red' },
          { color: 'hsl(30, 75%, 60%)', label: 'Orange' },
          { color: 'hsl(60, 75%, 60%)', label: 'Yellow' },
          { color: 'hsl(90, 75%, 60%)', label: 'Light green' },
          { color: 'hsl(120, 75%, 60%)', label: 'Green' },
          { color: 'hsl(150, 75%, 60%)', label: 'Aquamarine' },
          { color: 'hsl(180, 75%, 60%)', label: 'Turquoise' },
          { color: 'hsl(210, 75%, 60%)', label: 'Light blue' },
          { color: 'hsl(240, 75%, 60%)', label: 'Blue' },
          { color: 'hsl(270, 75%, 60%)', label: 'Purple' }
        ]
      },
      alignment: {
        options: ['left', 'center', 'right', 'justify']
      },
      image: {
        toolbar: [
          'imageTextAlternative', '|',
          'imageStyle:inline', 'imageStyle:wrapText', 'imageStyle:breakText', '|',
          'imageStyle:full', 'imageStyle:side', '|',
          'resizeImage'
        ],
        styles: [
          'full',
          'side',
          'alignLeft',
          'alignCenter',
          'alignRight',
          'inline',
          'wrapText',
          'breakText'
        ]
      },
      mediaEmbed: {
        previewsInData: true
      },
      table: {
        contentToolbar: [
          'tableColumn',
          'tableRow',
          'mergeTableCells',
          'tableProperties',
          'tableCellProperties'
        ]
      },
      codeBlock: {
        languages: [
          { language: 'plaintext', label: 'Plain text' },
          { language: 'html', label: 'HTML' },
          { language: 'css', label: 'CSS' },
          { language: 'javascript', label: 'JavaScript' },
          { language: 'json', label: 'JSON' },
          { language: 'xml', label: 'XML' },
          { language: 'sql', label: 'SQL' },
          { language: 'php', label: 'PHP' },
          { language: 'python', label: 'Python' },
          { language: 'java', label: 'Java' },
          { language: 'cpp', label: 'C++' },
          { language: 'csharp', label: 'C#' }
        ]
      },
      link: {
        addTargetToExternalLinks: true,
        decorators: {
          openInNewTab: {
            mode: 'manual',
            label: 'Open in a new tab',
            attributes: {
              target: '_blank',
              rel: 'noopener noreferrer'
            }
          }
        }
      },
      findAndReplace: {
        ui: {
          viewportTopOffset: 56
        }
      },
      sourceEditing: {
        allowCollaborationFeatures: true
      },
      // Enhanced styling configuration
      ui: {
        viewportOffset: {
          top: 0,
          bottom: 0
        }
      },
      // Enhanced content styling for all features
      contentStyles: `
        .ck-editor__editable {
          min-height: 500px !important;
          background: white !important;
          color: #1f2937 !important;
          border: 1px solid #d1d5db !important;
          border-radius: 0.5rem !important;
          padding: 1rem !important;
          font-family: 'Urbanist', system-ui, -apple-system, sans-serif !important;
        }
        
        .dark .ck-editor__editable {
          background: #1f2937 !important;
          color: #f9fafb !important;
          border-color: #4b5563 !important;
        }
        
        /* Typography */
        .ck-editor__editable h1,
        .ck-editor__editable h2,
        .ck-editor__editable h3,
        .ck-editor__editable h4,
        .ck-editor__editable h5,
        .ck-editor__editable h6 {
          color: #1f2937 !important;
          font-weight: 600 !important;
          margin: 1rem 0 0.5rem 0 !important;
        }
        
        .dark .ck-editor__editable h1,
        .dark .ck-editor__editable h2,
        .dark .ck-editor__editable h3,
        .dark .ck-editor__editable h4,
        .dark .ck-editor__editable h5,
        .dark .ck-editor__editable h6 {
          color: #f9fafb !important;
        }
        
        .ck-editor__editable p {
          color: #1f2937 !important;
          line-height: 1.6 !important;
          margin: 0.5rem 0 !important;
        }
        
        .dark .ck-editor__editable p {
          color: #f9fafb !important;
        }
        
        /* Lists */
        .ck-editor__editable ul,
        .ck-editor__editable ol {
          margin: 0.5rem 0 !important;
          padding-left: 1.5rem !important;
        }
        
        .ck-editor__editable li {
          margin: 0.25rem 0 !important;
        }
        
        /* Todo Lists */
        .ck-editor__editable .todo-list {
          list-style: none !important;
          padding-left: 0 !important;
        }
        
        .ck-editor__editable .todo-list .todo-list__item {
          display: flex !important;
          align-items: flex-start !important;
          margin: 0.25rem 0 !important;
        }
        
        .ck-editor__editable .todo-list .todo-list__item .todo-list__item__checkbox {
          margin-right: 0.5rem !important;
          margin-top: 0.125rem !important;
        }
        
        /* Code Blocks */
        .ck-editor__editable .code-block {
          background: #f3f4f6 !important;
          border: 1px solid #d1d5db !important;
          border-radius: 0.375rem !important;
          padding: 1rem !important;
          margin: 1rem 0 !important;
          font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace !important;
          font-size: 0.875rem !important;
          line-height: 1.5 !important;
          overflow-x: auto !important;
        }
        
        .dark .ck-editor__editable .code-block {
          background: #374151 !important;
          border-color: #4b5563 !important;
          color: #f9fafb !important;
        }
        
        /* Tables */
        .ck-editor__editable table {
          border-collapse: collapse !important;
          width: 100% !important;
          margin: 1rem 0 !important;
          border: 1px solid #d1d5db !important;
        }
        
        .ck-editor__editable table td,
        .ck-editor__editable table th {
          border: 1px solid #d1d5db !important;
          padding: 0.5rem !important;
          text-align: left !important;
        }
        
        .dark .ck-editor__editable table {
          border-color: #4b5563 !important;
        }
        
        .dark .ck-editor__editable table td,
        .dark .ck-editor__editable table th {
          border-color: #4b5563 !important;
        }
        
        .ck-editor__editable table th {
          background: #f9fafb !important;
          font-weight: 600 !important;
        }
        
        .dark .ck-editor__editable table th {
          background: #374151 !important;
        }
        
        /* Images */
        .ck-editor__editable img {
          max-width: 100% !important;
          height: auto !important;
          border-radius: 0.375rem !important;
          margin: 0.5rem 0 !important;
        }
        
        /* Media Embeds */
        .ck-editor__editable .media {
          margin: 1rem 0 !important;
          text-align: center !important;
        }
        
        .ck-editor__editable .media iframe {
          max-width: 100% !important;
          border-radius: 0.375rem !important;
        }
        
        /* Horizontal Lines */
        .ck-editor__editable hr {
          border: none !important;
          border-top: 2px solid #d1d5db !important;
          margin: 2rem 0 !important;
        }
        
        .dark .ck-editor__editable hr {
          border-top-color: #4b5563 !important;
        }
        
        /* Blockquotes */
        .ck-editor__editable blockquote {
          border-left: 4px solid #e5e7eb !important;
          padding-left: 1rem !important;
          margin: 1rem 0 !important;
          font-style: italic !important;
          color: #6b7280 !important;
          background: #f9fafb !important;
          padding: 1rem !important;
          border-radius: 0.375rem !important;
        }
        
        .dark .ck-editor__editable blockquote {
          border-left-color: #4b5563 !important;
          color: #9ca3af !important;
          background: #374151 !important;
        }
        
        /* Links */
        .ck-editor__editable a {
          color: #3b82f6 !important;
          text-decoration: underline !important;
        }
        
        .dark .ck-editor__editable a {
          color: #60a5fa !important;
        }
        
        .ck-editor__editable a:hover {
          color: #1d4ed8 !important;
        }
        
        .dark .ck-editor__editable a:hover {
          color: #93c5fd !important;
        }
        
        /* Text Formatting */
        .ck-editor__editable strong {
          font-weight: 600 !important;
        }
        
        .ck-editor__editable em {
          font-style: italic !important;
        }
        
        .ck-editor__editable u {
          text-decoration: underline !important;
        }
        
        .ck-editor__editable s {
          text-decoration: line-through !important;
        }
        
        .ck-editor__editable sub {
          vertical-align: sub !important;
          font-size: 0.75em !important;
        }
        
        .ck-editor__editable sup {
          vertical-align: super !important;
          font-size: 0.75em !important;
        }
        
        /* Alignment */
        .ck-editor__editable .text-left {
          text-align: left !important;
        }
        
        .ck-editor__editable .text-center {
          text-align: center !important;
        }
        
        .ck-editor__editable .text-right {
          text-align: right !important;
        }
        
        .ck-editor__editable .text-justify {
          text-align: justify !important;
        }
        
        /* Special Characters */
        .ck-editor__editable .special-character {
          font-family: 'Times New Roman', serif !important;
          font-size: 1.2em !important;
        }
      `
    });
    
    // Set the content if we have it
    if (contentToLoad && contentToLoad.trim()) {
      console.log('Setting content in CKEditor 5:', contentToLoad);
      ckEditorInstance.setData(contentToLoad);
    }
    
  console.log('CKEditor 5 initialized successfully');
} catch (error) {
  console.error('Error initializing CKEditor 5:', error);
  toast('Error initializing editor', true);
}
}

// Toggle between rich text and raw HTML editing
function toggleEditorMode() {
  const richEditorContainer = document.getElementById('rich-editor-container');
  const htmlEditorContainer = document.getElementById('html-editor-container');
  const modeIcon = document.getElementById('mode-icon');
  const modeText = document.getElementById('mode-text');
  const rawHtmlEditor = document.getElementById('raw-html-editor');
  
  isRichTextMode = !isRichTextMode;
  
  if (isRichTextMode) {
    // Switch to rich text mode
    richEditorContainer.classList.remove('hidden');
    htmlEditorContainer.classList.add('hidden');
    modeIcon.className = 'fas fa-code text-sm';
    modeText.textContent = 'View HTML';
    
    // Sync content from raw HTML to rich text editor
    if (ckEditorInstance && rawHtmlEditor.value) {
      ckEditorInstance.setData(rawHtmlEditor.value);
    }
  } else {
    // Switch to raw HTML mode
    richEditorContainer.classList.add('hidden');
    htmlEditorContainer.classList.remove('hidden');
    modeIcon.className = 'fas fa-edit text-sm';
    modeText.textContent = 'Rich Text';
    
    // Sync content from rich text editor to raw HTML
    if (ckEditorInstance) {
      const htmlContent = ckEditorInstance.getData();
      rawHtmlEditor.value = htmlContent;
    }
    
    // Focus on the textarea
    rawHtmlEditor.focus();
  }
}

// Save current setting
async function saveCurrentSetting() {
  if (!currentEditingSetting) {
    toast('No setting selected for editing', true);
    return;
  }
  
  try {
    if (!token) {
      toast('Please login first', true);
      return;
    }

    // Get content based on current mode
    let content = '';
    if (isRichTextMode) {
      // Get content from rich text editor
      if (ckEditorInstance) {
        try {
          content = ckEditorInstance.getData();
          console.log('CKEditor 5 content:', content);
        } catch (error) {
          console.error('Error getting content from CKEditor 5:', error);
          toast('Error getting content from editor', true);
          return;
        }
      }
    } else {
      // Get content from raw HTML editor
      const rawHtmlEditor = document.getElementById('raw-html-editor');
      if (rawHtmlEditor) {
        content = rawHtmlEditor.value;
        console.log('Raw HTML content:', content);
      } else {
        toast('Raw HTML editor not found', true);
        return;
      }
    }

    if (!content.trim()) {
      toast('Please enter some content', true);
      return;
    }

    const response = await authenticatedFetch('/api/admin/app-settings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ 
        key: currentEditingSetting.key, 
        value: content 
      })
    });

    const json = await response.json();
    
    if (response.ok) {
      toast('✅ Setting saved successfully!');
      await loadAppSettings();
      showPage('app-settings');
    } else {
      toast(`❌ Failed to save setting: ${json.error || 'Unknown error'}`, true);
    }
  } catch (err) {
    console.error('Failed to save setting:', err);
    toast('Failed to save setting', true);
  }
}

// Preview current setting
function previewCurrentSetting() {
  if (!currentEditingSetting) {
    toast('No setting selected for preview', true);
    return;
  }

  // Get content based on current mode
  let content = '';
  if (isRichTextMode) {
    // Get content from rich text editor
    if (ckEditorInstance) {
      try {
        content = ckEditorInstance.getData();
      } catch (error) {
        console.error('Error getting content from CKEditor 5 for preview:', error);
        content = '';
      }
    }
    } else {
    // Get content from raw HTML editor
    const rawHtmlEditor = document.getElementById('raw-html-editor');
    if (rawHtmlEditor) {
      content = rawHtmlEditor.value;
    }
  }
  
  if (!content.trim()) {
    toast('Please enter some content to preview', true);
    return;
  }
  
  const previewWindow = window.open('', '_blank', 'width=800,height=600,scrollbars=yes,resizable=yes');
  previewWindow.document.write(content);
  previewWindow.document.title = `${currentEditingSetting.key} Preview`;
}


async function refreshAppSettings() {
  const icon = document.getElementById('refresh-app-settings-icon');
  icon.classList.add('animate-spin');
  
  try {
    await loadAppSettings();
    await loadProductPackages();
    toast('Settings refreshed successfully');
  } finally {
    setTimeout(() => {
      icon.classList.remove('animate-spin');
    }, 500);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  checkSavedToken();
  populateCountriesList();
});



