// SparkJournal - Professional Trading Journal Application
// Data Storage and State Management

let trades = [];
let filteredTrades = [];
let editingTradeId = null;
let currentCalendarDate = new Date();
let settings = {
    currency: 'USD'
};

// Analytics mode: 'daily' (default) or 'monthly'
let analyticsMode = 'daily';
// The selected day date string (YYYY-MM-DD), or null meaning "use today in the current month"
let selectedAnalyticsDay = null;

// Currency symbols
const currencySymbols = {
    USD: '$',
    EUR: '€',
    GBP: '£',
    GHS: '₵',
    JPY: '¥'
};

const TRADING_SESSIONS = [
    { value: 'asian-session', label: 'Asian Session' },
    { value: 'london-session', label: 'London Session' },
    { value: 'new-york-session', label: 'New York Session' }
];

const LEGACY_SESSION_MAP = {
    '1st-session': 'asian-session',
    'free-zone': 'london-session',
    '2nd-session': 'new-york-session'
};

function normalizeSession(session) {
    return LEGACY_SESSION_MAP[session] || session;
}

function formatSessionDisplay(session) {
    if (!session) return '--';
    const normalized = normalizeSession(session);
    const match = TRADING_SESSIONS.find(s => s.value === normalized);
    if (match) return match.label;
    return session.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

// Tips of the day
const tips = [
    "Consistency is key - journal every trade, even the small ones. Patterns emerge from complete data.",
    "Review your losing trades more than your winning ones. That's where the real lessons are.",
    "Set realistic profit targets and stick to them. Greed is the enemy of good trading.",
    "Always define your risk before entering a trade. Never trade without a stop loss.",
    "Take screenshots of your setups. Visual patterns are easier to recognize over time.",
    "Keep your emotions in check. The best trades are made with a clear, calm mind.",
    "Track your trading psychology. Note how you felt before, during, and after each trade.",
    "Quality over quantity. One well-planned trade is better than ten impulsive ones.",
    "Review your journal weekly. Look for patterns in your winning and losing trades.",
    "Your trading journal is your best teacher. Learn from your own data, not just others' advice."
];

// Chart instances
let charts = {
    day: null,
    time: null,
    strategy: null
};

// Preset Avatars mapping
const PRESET_AVATARS = {
    default: null,
    bull: '🐂',
    bear: '🐻',
    rocket: '🚀',
    chart: '📈',
    crown: '👑',
    diamond: '💎',
    trader: '⚡'
};

// Authentication & Profile Functions
function checkAuthentication() {
    const currentUser = localStorage.getItem('sparkjournal_current_user') ||
        sessionStorage.getItem('sparkjournal_current_user');

    if (!currentUser) {
        // No user logged in, redirect to auth page
        window.location.href = 'index.html';
        return false;
    }

    // User is logged in, display welcome message & profile data
    const user = JSON.parse(currentUser);
    displayUserWelcome(user);
    
    // Asynchronously fetch fresh user profile settings from MySQL backend
    syncUserProfileWithServer();
    return true;
}

async function syncUserProfileWithServer() {
    try {
        const response = await fetch('api/check_auth.php', { cache: 'no-store' });
        const data = await response.json();
        if (data.authenticated && data.user) {
            const user = data.user;
            localStorage.setItem('sparkjournal_current_user', JSON.stringify(user));
            sessionStorage.setItem('sparkjournal_current_user', JSON.stringify(user));
            displayUserWelcome(user);
        }
    } catch (e) {
        console.error('Server profile sync error:', e);
    }
}

function getInitials(name) {
    if (!name) return 'U';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) {
        return parts[0].substring(0, 2).toUpperCase();
    }
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

function displayUserWelcome(user) {
    if (!user) return;
    
    const currentDisplayName = user.displayName || user.username || 'User';

    // 1. Sidebar Display Name & Settings Headers
    const userNameEl = document.getElementById('user-name');
    if (userNameEl) {
        userNameEl.textContent = currentDisplayName;
    }

    const displayNameEl = document.getElementById('settings-display-name');
    const displayEmailEl = document.getElementById('settings-display-email');
    if (displayNameEl) displayNameEl.textContent = currentDisplayName;
    if (displayEmailEl) displayEmailEl.textContent = user.email || (user.username ? `${user.username.toLowerCase()}@sparkjournal.app` : 'user@sparkjournal.app');

    // 2. Render Avatars (Sidebar, Mobile Header, Settings Preview)
    const avatarElements = [
        document.getElementById('user-avatar'),
        document.getElementById('mobile-user-avatar'),
        document.getElementById('settings-avatar-preview')
    ];

    const initials = getInitials(currentDisplayName);

    avatarElements.forEach(el => {
        if (!el) return;
        
        if (user.avatarType === 'custom' && user.profileImage) {
            el.innerHTML = `<img src="${user.profileImage}" alt="User Avatar">`;
        } else if (user.avatarType === 'preset' && user.presetAvatar && PRESET_AVATARS[user.presetAvatar]) {
            el.innerHTML = `<span style="font-size: 1.25rem; line-height: 1;">${PRESET_AVATARS[user.presetAvatar]}</span>`;
        } else {
            el.innerHTML = `<span id="settings-avatar-text">${initials}</span>`;
        }
    });

    // 3. Pre-fill Settings Form Fields
    const settingsDisplayNameInput = document.getElementById('settings-display-name-input');
    const settingsUsernameInput = document.getElementById('settings-username');
    const settingsEmailInput = document.getElementById('settings-email');

    if (settingsDisplayNameInput) {
        settingsDisplayNameInput.value = user.displayName || user.username || '';
    }
    if (settingsUsernameInput) {
        settingsUsernameInput.value = user.username || '';
    }
    if (settingsEmailInput) {
        settingsEmailInput.value = user.email || (user.username ? `${user.username.toLowerCase()}@sparkjournal.app` : 'user@sparkjournal.app');
    }

    // 4. Highlight Active Preset Avatar Button in Settings
    const activeAvatarType = user.avatarType === 'preset' ? (user.presetAvatar || 'default') : (user.avatarType === 'custom' ? null : 'default');
    document.querySelectorAll('.preset-avatar-option').forEach(btn => {
        const btnAvatar = btn.getAttribute('data-avatar');
        if (btnAvatar === activeAvatarType) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    // Enable/Disable Remove Photo button appropriately
    const removeBtn = document.getElementById('remove-photo-btn');
    if (removeBtn) {
        if (user.avatarType === 'custom' && user.profileImage) {
            removeBtn.disabled = false;
            removeBtn.style.opacity = '1';
            removeBtn.style.cursor = 'pointer';
        } else {
            removeBtn.disabled = true;
            removeBtn.style.opacity = '0.5';
            removeBtn.style.cursor = 'not-allowed';
        }
    }
}

function toggleAvatarDrawer() {
    const drawer = document.getElementById('preset-avatar-drawer');
    if (!drawer) return;
    if (drawer.style.display === 'none' || !drawer.style.display) {
        drawer.style.display = 'block';
    } else {
        drawer.style.display = 'none';
    }
}

function checkPasswordStrength(password) {
    const container = document.getElementById('password-strength-container');
    const fill = document.getElementById('strength-fill');
    const text = document.getElementById('strength-text');

    if (!container || !fill || !text) return;

    if (!password) {
        container.style.display = 'none';
        return;
    }

    container.style.display = 'block';

    let score = 0;
    if (password.length >= 8) score++;
    if (password.match(/[a-z]/) && password.match(/[A-Z]/)) score++;
    if (password.match(/[0-9]/)) score++;
    if (password.match(/[^a-zA-Z0-9]/)) score++;

    if (score <= 1) {
        fill.className = 'strength-fill weak';
        text.textContent = 'Weak';
        text.style.color = 'var(--danger)';
    } else if (score <= 3) {
        fill.className = 'strength-fill medium';
        text.textContent = 'Medium';
        text.style.color = 'var(--warning)';
    } else {
        fill.className = 'strength-fill strong';
        text.textContent = 'Strong';
        text.style.color = 'var(--success)';
    }
}

// Get current active user object from storage
function getCurrentUserObj() {
    const raw = localStorage.getItem('sparkjournal_current_user') || sessionStorage.getItem('sparkjournal_current_user');
    return raw ? JSON.parse(raw) : null;
}

// Update current user in storage & sparkjournal_users list & MySQL backend
async function saveUserObj(updatedUser) {
    if (localStorage.getItem('sparkjournal_current_user')) {
        localStorage.setItem('sparkjournal_current_user', JSON.stringify(updatedUser));
    }
    if (sessionStorage.getItem('sparkjournal_current_user')) {
        sessionStorage.setItem('sparkjournal_current_user', JSON.stringify(updatedUser));
    }

    // Also update in registered users array in localStorage
    const users = JSON.parse(localStorage.getItem('sparkjournal_users') || '[]');
    const userIndex = users.findIndex(u => u.username === updatedUser._previousUsername || u.email === updatedUser.email || u.username === updatedUser.username);
    
    if (userIndex !== -1) {
        delete updatedUser._previousUsername;
        users[userIndex] = { ...users[userIndex], ...updatedUser };
        localStorage.setItem('sparkjournal_users', JSON.stringify(users));
    }

    // Refresh UI across all components immediately
    displayUserWelcome(updatedUser);

    // Sync to MySQL Database backend so changes persist across all devices & browsers
    try {
        await fetch('api/update_profile.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                displayName: updatedUser.displayName,
                avatarType: updatedUser.avatarType || 'default',
                presetAvatar: updatedUser.presetAvatar || null,
                profileImage: updatedUser.profileImage || null
            })
        });
    } catch (e) {
        console.error('Profile sync error:', e);
    }
}

// Handle Profile Image Upload (File -> DataURL)
function handleProfileImageUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
        showFeedback('profile-feedback', 'Please select a valid image file (PNG, JPG, WEBP).', 'error');
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        showFeedback('profile-feedback', 'Image size must be less than 5MB.', 'error');
        return;
    }

    // Shrink the photo first: the cloud database stores it inside the profile record.
    window.SparkCloud.shrinkAvatar(file).then(function (dataUrl) {
        const user = getCurrentUserObj();
        if (!user) return;

        user.profileImage = dataUrl;
        user.avatarType = 'custom';
        user.presetAvatar = null;

        saveUserObj(user);
        showFeedback('profile-feedback', 'Profile image uploaded and updated successfully!', 'success');
    }).catch(function (error) {
        console.error('Profile image error:', error);
        showFeedback('profile-feedback', error.message || 'Could not use that image.', 'error');
    });
}

// Select Preset Avatar
function selectPresetAvatar(avatarKey, event) {
    if (event) event.preventDefault();
    const user = getCurrentUserObj();
    if (!user) return;

    if (avatarKey === 'default') {
        user.avatarType = 'default';
        user.presetAvatar = null;
        user.profileImage = null;
    } else {
        user.avatarType = 'preset';
        user.presetAvatar = avatarKey;
        user.profileImage = null;
    }

    saveUserObj(user);
    showFeedback('profile-feedback', 'Avatar updated successfully!', 'success');
}

// Remove / Reset Profile Image
function removeProfileImage() {
    const user = getCurrentUserObj();
    if (!user) return;

    user.avatarType = 'default';
    user.presetAvatar = null;
    user.profileImage = null;

    // Reset file input
    const fileInput = document.getElementById('profile-image-input');
    if (fileInput) fileInput.value = '';

    saveUserObj(user);
    showFeedback('profile-feedback', 'Profile photo removed. Reset to default avatar.', 'success');
}

// Save Display Name / Profile Info
function handleSaveProfile(event) {
    event.preventDefault();

    const displayNameInput = document.getElementById('settings-display-name-input');
    if (!displayNameInput) return;

    const newDisplayName = displayNameInput.value.trim();

    if (!newDisplayName) {
        showFeedback('profile-feedback', 'Display name cannot be empty.', 'error');
        return;
    }

    const user = getCurrentUserObj();
    if (!user) return;

    user.displayName = newDisplayName;

    saveUserObj(user);
    displayUserWelcome(user);
    showFeedback('profile-feedback', `Display name updated to "${newDisplayName}"!`, 'success');
}

// Handle Password Change via Server API
async function handleChangePassword(event) {
    event.preventDefault();

    const currentPwd = document.getElementById('current-password').value;
    const newPwd = document.getElementById('new-password').value;
    const confirmPwd = document.getElementById('confirm-password').value;

    if (!currentPwd || !newPwd || !confirmPwd) {
        showFeedback('password-feedback', 'Please fill in all password fields.', 'error');
        return;
    }

    if (newPwd !== confirmPwd) {
        showFeedback('password-feedback', 'New password and Confirm password do not match.', 'error');
        return;
    }

    if (newPwd.length < 6) {
        showFeedback('password-feedback', 'New password must be at least 6 characters long.', 'error');
        return;
    }

    const saveBtn = document.getElementById('change-pwd-btn');
    if (saveBtn) saveBtn.disabled = true;

    try {
        const response = await fetch('api/update_password.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                currentPassword: currentPwd,
                newPassword: newPwd
            })
        });
        const result = await response.json();

        if (result.success) {
            document.getElementById('password-form').reset();
            showFeedback('password-feedback', result.message || 'Password updated successfully across account!', 'success');
        } else {
            showFeedback('password-feedback', result.message || 'Failed to update password.', 'error');
        }
    } catch (error) {
        console.error('Error changing password:', error);
        showFeedback('password-feedback', 'Network error changing password.', 'error');
    } finally {
        if (saveBtn) saveBtn.disabled = false;
    }
}

// Toggle Password Field Visibility
function togglePasswordVisibility(inputId, btnEl) {
    const input = document.getElementById(inputId);
    if (!input || !btnEl) return;

    const eyeOpen = btnEl.querySelector('.eye-open');
    const eyeClosed = btnEl.querySelector('.eye-closed');

    if (input.type === 'password') {
        input.type = 'text';
        if (eyeOpen) eyeOpen.style.display = 'none';
        if (eyeClosed) eyeClosed.style.display = 'block';
    } else {
        input.type = 'password';
        if (eyeOpen) eyeOpen.style.display = 'block';
        if (eyeClosed) eyeClosed.style.display = 'none';
    }
}

// Display Feedback Banner Helper
function showFeedback(elementId, message, type = 'success') {
    const el = document.getElementById(elementId);
    if (!el) return;

    el.className = `feedback-banner ${type}`;
    const iconSvg = type === 'success'
        ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`
        : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`;

    el.innerHTML = `${iconSvg} <span>${message}</span>`;
    el.style.display = 'flex';

    if (el._timer) clearTimeout(el._timer);
    el._timer = setTimeout(() => {
        el.style.display = 'none';
    }, 5000);
}

async function handleLogout(event) {
    if (event) event.stopPropagation();
    if (confirm('Are you sure you want to log out?')) {
        try {
            await fetch('api/logout.php');
        } catch (error) {
            console.error('Logout API error:', error);
        }
        sessionStorage.removeItem('sparkjournal_current_user');
        localStorage.removeItem('sparkjournal_current_user');
        window.location.href = 'index.html';
    }
}

// Initialize Navigation
function initializeNavigation() {
    const navItems = document.querySelectorAll('.nav-item');

    navItems.forEach(item => {
        item.addEventListener('click', function (e) {
            e.preventDefault();
            const page = this.getAttribute('data-page');
            navigateToPage(page);

            // Close mobile menu if open
            const sidebar = document.getElementById('sidebar');
            const overlay = document.getElementById('sidebar-overlay');
            if (sidebar && sidebar.classList.contains('open')) {
                sidebar.classList.remove('open');
                if (overlay) overlay.classList.remove('active');
                document.body.style.overflow = '';
            }
        });
    });
}

// Mobile Menu Toggle
function initializeMobileMenu() {
    const menuToggle = document.getElementById('menu-toggle');
    const closeSidebarBtn = document.getElementById('close-sidebar-btn');
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebar-overlay');

    const openMenu = () => {
        if (sidebar) sidebar.classList.add('open');
        if (overlay) overlay.classList.add('active');
        document.body.style.overflow = 'hidden';
    };

    const closeMenu = () => {
        if (sidebar) sidebar.classList.remove('open');
        if (overlay) overlay.classList.remove('active');
        document.body.style.overflow = '';
    };

    if (menuToggle) menuToggle.addEventListener('click', openMenu);
    if (closeSidebarBtn) closeSidebarBtn.addEventListener('click', closeMenu);
    if (overlay) overlay.addEventListener('click', closeMenu);
}

// Initialize Application
document.addEventListener('DOMContentLoaded', function () {
    // Check authentication first (fast, uses localStorage)
    if (!checkAuthentication()) {
        return;
    }

    // Load critical data and settings immediately
    loadSettings();
    loadData();

    // Initialize core UI components (synchronous, fast)
    initializeMobileMenu();
    initializeNavigation();
    initializeTradeForm();
    initializeSearch();
    initializeKeyboardShortcuts();
    initializeDatePicker();

    // Update UI
    updateDailyTip();

    // Restore last visited page
    const savedPage = localStorage.getItem('sparkjournal_active_page') || 'home';
    navigateToPage(savedPage);

    // Defer non-critical inits until browser is idle
    const deferInit = window.requestIdleCallback || (fn => setTimeout(fn, 200));
    deferInit(function() {
        initializeAnnualReport();
        initializeDiary();
    });

    // Initialize analytics only if Chart.js is ready
    if (typeof Chart !== 'undefined') {
        updateAnalytics();
    } else {
        // Chart.js is deferred — wait for it
        document.querySelector('script[src*="chart.js"]')?.addEventListener('load', updateAnalytics);
    }
});

function navigateToPage(page) {
    // Update active nav item
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
    });

    const targetNav = document.querySelector(`[data-page="${page}"]`);
    if (targetNav) {
        targetNav.classList.add('active');
    }

    // Save current page to localStorage for persistence
    localStorage.setItem('sparkjournal_active_page', page);

    // Show active page
    document.querySelectorAll('.page').forEach(p => {
        p.classList.remove('active');
    });

    const targetPage = document.getElementById(`page-${page}`);
    if (targetPage) {
        targetPage.classList.add('active');
    }

    // Update analytics if navigating to analytics page
    if (page === 'analytics') {
        updateAnalytics();
        renderCalendar();
    }

    // Update reports if navigating to reports page
    if (page === 'reports') {
        updateReportSummary();
    }

    // Update annual review if navigating to annual review page
    if (page === 'annual-review') {
        updateAnnualReport();
    }

    // Render diary calendar if navigating to diary page
    if (page === 'diary') {
        renderDiaryCalendar();
    }

    // Initialize/Update News if navigating to news page
    if (page === 'impact-news') {
        initializeNews();
    }
}

// Trade Form
function initializeTradeForm() {
    const form = document.getElementById('trade-form');
    const dateInput = document.getElementById('trade-date');

    // Set default date to today
    dateInput.valueAsDate = new Date();

    form.addEventListener('submit', function (e) {
        e.preventDefault();
        addTrade();
    });
}

async function addTrade() {
    const tradeData = {
        date: document.getElementById('trade-date').value,
        symbol: document.getElementById('trade-symbol').value.toUpperCase(),
        direction: document.getElementById('trade-direction') ? document.getElementById('trade-direction').value : 'buy',
        size: document.getElementById('trade-size') ? (parseFloat(document.getElementById('trade-size').value) || 0) : 0,
        positions: document.getElementById('trade-positions') ? (parseInt(document.getElementById('trade-positions').value) || 1) : 1,
        pnl: parseFloat(document.getElementById('trade-pnl').value) || 0,
        session: document.getElementById('trade-session').value,
        tags: document.getElementById('trade-tags').value,
        notes: document.getElementById('trade-notes') ? document.getElementById('trade-notes').value : '',
        id: editingTradeId
    };

    try {
        const response = await fetch('api/save_trade.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(tradeData)
        });
        const result = await response.json();

        if (result.success) {
            tradeData.id = result.id;

            if (editingTradeId) {
                // Update existing trade in the array
                const index = trades.findIndex(t => String(t.id) === String(editingTradeId));
                if (index !== -1) {
                    trades[index] = tradeData;
                }
                showNotification('Trade updated successfully!', 'success');
            } else {
                // Add new trade
                trades.unshift(tradeData);
                showNotification('Trade saved to cloud!', 'success');
            }

            filterTrades();
            updateAnalytics();
            resetForm();
        } else {
            showNotification(result.message || 'Failed to save trade', 'error');
        }
    } catch (error) {
        console.error('Save trade error:', error);
        showNotification('Network error saving trade', 'error');
    }
}

function resetForm() {
    document.getElementById('trade-form').reset();
    document.getElementById('trade-date').valueAsDate = new Date();
    editingTradeId = null;

    // Reset button text
    const submitBtn = document.querySelector('#trade-form button[type="submit"]');
    if (submitBtn) {
        submitBtn.textContent = 'Add Trade';
    }
}

async function deleteTrade(id) {
    if (confirm('Are you sure you want to delete this trade?')) {
        try {
            const response = await fetch('api/delete_trade.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: id })
            });
            const result = await response.json();

            if (result.success) {
                trades = trades.filter(t => String(t.id) !== String(id));
                filterTrades();
                updateAnalytics();
                showNotification('Trade deleted', 'info');
            } else {
                showNotification('Failed to delete trade', 'error');
            }
        } catch (error) {
            showNotification('Network error', 'error');
        }
    }
}

function editTrade(id) {
    const trade = trades.find(t => String(t.id) === String(id));
    if (!trade) return;

    editingTradeId = trade.id;

    // Populate form
    document.getElementById('trade-date').value = trade.date;
    document.getElementById('trade-symbol').value = trade.symbol;
    if (document.getElementById('trade-direction')) document.getElementById('trade-direction').value = trade.direction;
    if (document.getElementById('trade-size')) document.getElementById('trade-size').value = trade.size;
    if (document.getElementById('trade-positions')) document.getElementById('trade-positions').value = trade.positions || 1;
    document.getElementById('trade-pnl').value = trade.pnl || 0;
    document.getElementById('trade-session').value = normalizeSession(trade.session) || '';
    document.getElementById('trade-tags').value = trade.tags;
    if (document.getElementById('trade-notes')) document.getElementById('trade-notes').value = trade.notes;

    // Update button text to indicate edit mode
    const submitBtn = document.querySelector('#trade-form button[type="submit"]');
    if (submitBtn) {
        submitBtn.textContent = 'Update Trade';
    }

    // Scroll to form
    document.querySelector('.trade-form-card').scrollIntoView({ behavior: 'smooth' });
}

// Search and Filter
function initializeSearch() {
    const searchInput = document.getElementById('search-trades');
    if (searchInput) {
        searchInput.addEventListener('input', filterTrades);
    }
}

function filterTrades() {
    const searchTerm = document.getElementById('search-trades')?.value.toLowerCase() || '';
    const resultFilter = document.getElementById('filter-result')?.value || 'all';

    filteredTrades = trades.filter(trade => {
        // Search filter
        const matchesSearch = !searchTerm ||
            trade.symbol.toLowerCase().includes(searchTerm) ||
            (trade.tags && trade.tags.toLowerCase().includes(searchTerm)) ||
            (trade.notes && trade.notes.toLowerCase().includes(searchTerm));

        // Result filter
        const matchesResult = resultFilter === 'all' ||
            (resultFilter === 'win' && trade.pnl > 0) ||
            (resultFilter === 'loss' && trade.pnl < 0);

        return matchesSearch && matchesResult;
    });

    renderTrades();
}

// Render Trades Table
function renderTrades() {
    const tbody = document.getElementById('trades-tbody');
    const tradesToRender = filteredTrades.length > 0 || document.getElementById('search-trades')?.value ? filteredTrades : trades;

    if (tradesToRender.length === 0 && trades.length === 0) {
        tbody.innerHTML = `
            <tr class="empty-state">
                <td colspan="10">
                    <div class="empty-message">
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                        </svg>
                        <p>No trades yet. Start by adding your first trade above!</p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }

    if (tradesToRender.length === 0 && trades.length > 0) {
        tbody.innerHTML = `
            <tr class="empty-state">
                <td colspan="10">
                    <div class="empty-message">
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                            <circle cx="11" cy="11" r="8"></circle>
                            <path d="m21 21-4.35-4.35"></path>
                        </svg>
                        <p>No trades match your filters. Try adjusting your search.</p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = tradesToRender.map(trade => {
        const pnlClass = (trade.pnl || 0) >= 0 ? 'pnl-positive' : 'pnl-negative';
        const directionClass = trade.direction === 'buy' ? 'buy' : 'sell';
        const symbol = getCurrencySymbol();
        const sessionDisplay = formatSessionDisplay(trade.session);

        return `
            <tr class="trade-row">
                <td>${formatDate(trade.date)}</td>
                <td><strong class="trade-symbol-text">${trade.symbol}</strong></td>
                <td><span class="trade-direction ${directionClass}">${(trade.direction || 'buy').toUpperCase()}</span></td>
                <td><span class="trade-size">${(trade.size || 1).toFixed(2)}</span></td>
                <td><span class="trade-session-badge">${sessionDisplay}</span></td>
                <td class="${pnlClass}">${formatMoney(trade.pnl || 0)}</td>
                <td><span class="trade-tag-badge">${trade.tags || '--'}</span></td>
                <td>
                    <div class="trade-actions">
                        <button class="btn-icon" onclick="event.stopPropagation(); editTrade('${trade.id}')" title="Edit">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                            </svg>
                        </button>
                        <button class="btn-icon delete" onclick="deleteTrade('${trade.id}')" title="Delete">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="3 6 5 6 21 6"></polyline>
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            </svg>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

// Analytics
function updateAnalytics() {
    if (analyticsMode === 'daily') {
        // Get the target date: selectedAnalyticsDay if set, otherwise today clamped to the current calendar month
        let targetDateStr = selectedAnalyticsDay;
        if (!targetDateStr) {
            const today = new Date();
            const y = currentCalendarDate.getFullYear();
            const m = currentCalendarDate.getMonth();
            // Only use today if it's within the current calendar month
            if (today.getFullYear() === y && today.getMonth() === m) {
                targetDateStr = today.toISOString().slice(0, 10);
            } else {
                // Fall back to first day of selected month that has trades, or first day of month
                const monthTrades = getTradesForMonth(y, m);
                if (monthTrades.length > 0) {
                    targetDateStr = [...monthTrades].sort((a, b) => new Date(a.date) - new Date(b.date))[0].date;
                } else {
                    targetDateStr = `${y}-${String(m + 1).padStart(2, '0')}-01`;
                }
            }
        }

        const dayTrades = getTradesForDay(targetDateStr);
        updateAnalyticsModeBar('daily', targetDateStr);

        if (dayTrades.length === 0) {
            resetAnalytics();
            // Still update charts with month trades so charts remain useful
            const monthTrades = getTradesForMonth(currentCalendarDate.getFullYear(), currentCalendarDate.getMonth());
            if (monthTrades.length > 0) {
                const monthStats = calculateStats(monthTrades);
                updateCharts(monthStats, monthTrades);
            }
            return;
        }

        const stats = calculateStats(dayTrades);
        updateStatsCards(stats);
        // Charts still use full month data
        const monthTrades = getTradesForMonth(currentCalendarDate.getFullYear(), currentCalendarDate.getMonth());
        updateCharts(stats, monthTrades.length > 0 ? monthTrades : dayTrades);
    } else {
        // Monthly mode — existing behaviour
        const monthTrades = getTradesForMonth(currentCalendarDate.getFullYear(), currentCalendarDate.getMonth());
        updateAnalyticsModeBar('monthly', null);

        if (monthTrades.length === 0) {
            resetAnalytics();
            return;
        }

        const stats = calculateStats(monthTrades);
        updateStatsCards(stats);
        updateCharts(stats, monthTrades);
    }
}

function toggleAnalyticsMode() {
    analyticsMode = analyticsMode === 'daily' ? 'monthly' : 'daily';
    // Reflect the new active state on the toggle button
    const btn = document.getElementById('analytics-toggle-btn');
    if (btn) {
        btn.classList.toggle('is-monthly', analyticsMode === 'monthly');
    }
    updateAnalytics();
}

function getTradesForDay(dateStr) {
    return trades.filter(t => t.date === dateStr);
}

function updateAnalyticsModeBar(mode, dateStr) {
    const label = document.getElementById('analytics-mode-label');
    const dateEl = document.getElementById('analytics-mode-date');
    const iconEl = document.getElementById('analytics-mode-icon');
    const btn = document.getElementById('analytics-toggle-btn');

    if (mode === 'daily') {
        if (label) label.textContent = 'Daily Analytics';
        if (dateEl) {
            if (dateStr) {
                const d = new Date(dateStr + 'T00:00:00');
                dateEl.textContent = d.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
            } else {
                dateEl.textContent = 'No day selected — showing today';
            }
        }
        if (iconEl) iconEl.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <circle cx="12" cy="12" r="5"></circle>
            <line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line>
            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
            <line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line>
            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
        </svg>`;
        if (btn) btn.classList.remove('is-monthly');
    } else {
        if (label) label.textContent = 'Monthly Analytics';
        if (dateEl) {
            const monthName = currentCalendarDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
            dateEl.textContent = `Full month · ${monthName}`;
        }
        if (iconEl) iconEl.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
            <line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line>
            <line x1="3" y1="10" x2="21" y2="10"></line>
        </svg>`;
        if (btn) btn.classList.add('is-monthly');
    }
}

function getTradesForMonth(year, month) {
    return trades.filter(trade => {
        const tradeDate = new Date(trade.date);
        return tradeDate.getFullYear() === year && tradeDate.getMonth() === month;
    });
}

function calculateStats(tradesToAnalyze) {
    // Default to all trades if no parameter provided
    if (!tradesToAnalyze) {
        tradesToAnalyze = trades;
    }

    const wins = tradesToAnalyze.filter(t => t.pnl > 0);
    const losses = tradesToAnalyze.filter(t => t.pnl < 0);
    const totalPnl = tradesToAnalyze.reduce((sum, t) => sum + t.pnl, 0);
    const winRate = tradesToAnalyze.length > 0 ? (wins.length / tradesToAnalyze.length) * 100 : 0;
    const avgPnl = tradesToAnalyze.length > 0 ? totalPnl / tradesToAnalyze.length : 0;
    const bestTrade = tradesToAnalyze.length > 0 ? Math.max(...tradesToAnalyze.map(t => t.pnl)) : 0;
    const worstTrade = tradesToAnalyze.length > 0 ? Math.min(...tradesToAnalyze.map(t => t.pnl)) : 0;

    const bestTradeObj = tradesToAnalyze.find(t => t.pnl === bestTrade);
    const worstTradeObj = tradesToAnalyze.find(t => t.pnl === worstTrade);

    // Calculate average R:R
    const tradesWithRR = tradesToAnalyze.filter(t => t.rr !== null);
    const avgRR = tradesWithRR.length > 0
        ? tradesWithRR.reduce((sum, t) => sum + parseFloat(t.rr), 0) / tradesWithRR.length
        : 0;

    // Calculate profit factor & total wins sum
    const totalWinsAmount = wins.reduce((sum, t) => sum + t.pnl, 0);
    const totalLosses = Math.abs(losses.reduce((sum, t) => sum + t.pnl, 0));
    const profitFactor = totalLosses > 0 ? totalWinsAmount / totalLosses : totalWinsAmount > 0 ? 999 : 0;

    // Find best strategy
    const strategyStats = {};
    tradesToAnalyze.forEach(trade => {
        const strategy = trade.tags || 'Untagged';
        if (!strategyStats[strategy]) {
            strategyStats[strategy] = { wins: 0, total: 0, pnl: 0 };
        }
        strategyStats[strategy].total++;
        strategyStats[strategy].pnl += trade.pnl;
        if (trade.pnl > 0) strategyStats[strategy].wins++;
    });

    let bestStrategy = { name: 'N/A', winRate: 0, pnl: 0 };
    Object.keys(strategyStats).forEach(strategy => {
        const stats = strategyStats[strategy];
        const winRate = (stats.wins / stats.total) * 100;
        if (stats.pnl > bestStrategy.pnl) {
            bestStrategy = {
                name: strategy,
                winRate: winRate,
                pnl: stats.pnl,
                trades: stats.total
            };
        }
    });

    return {
        total: tradesToAnalyze.length,
        wins: wins.length,
        losses: losses.length,
        winRate,
        totalPnl,
        totalLosses,
        totalWinsAmount,
        avgPnl,
        bestTrade,
        worstTrade,
        bestTradeSymbol: bestTradeObj ? bestTradeObj.symbol : null,
        worstTradeSymbol: worstTradeObj ? worstTradeObj.symbol : null,
        avgRR,
        profitFactor,
        bestStrategy
    };
}

function updateStatsCards(stats) {
    const symbol = getCurrencySymbol();

    // 1. Total Wins
    const totalWinsEl = document.getElementById('stat-total-wins');
    if (totalWinsEl) {
        totalWinsEl.textContent = formatMoney(stats.totalWinsAmount);
    }
    const totalWinsCountEl = document.getElementById('stat-total-wins-count');
    if (totalWinsCountEl) {
        totalWinsCountEl.textContent = `${stats.wins} winning trade${stats.wins !== 1 ? 's' : ''}`;
    }

    // 2. Total P/L
    const pnlElement = document.getElementById('stat-pnl');
    if (pnlElement) {
        pnlElement.textContent = formatMoney(stats.totalPnl);
        pnlElement.className = 'stat-value ' + (stats.totalPnl >= 0 ? 'positive' : 'negative');
    }
    const changeElement = document.getElementById('stat-pnl-change');
    if (changeElement) {
        changeElement.textContent = stats.totalPnl >= 0 ? '↑ Profitable' : '↓ Loss';
        changeElement.style.color = stats.totalPnl >= 0 ? 'var(--success)' : 'var(--danger)';
    }

    // 3. Total Losses
    if (document.getElementById('stat-total-losses')) {
        const totalLossesVal = stats.totalLosses || 0;
        document.getElementById('stat-total-losses').textContent = totalLossesVal > 0 ? `-${formatMoney(totalLossesVal)}` : formatMoney(0);
        document.getElementById('stat-total-losses-count').textContent = `${stats.losses} losing trade${stats.losses !== 1 ? 's' : ''}`;
    }
    // Update the Total Wins inline display inside the Total Losses card
    const winsInlineEl = document.getElementById('stat-wins-inline-value');
    if (winsInlineEl) {
        winsInlineEl.textContent = formatMoney(stats.totalWinsAmount || 0);
    }

    // 4. Win Rate
    if (document.getElementById('stat-winrate')) {
        document.getElementById('stat-winrate').textContent = `${stats.winRate.toFixed(1)}%`;
        document.getElementById('stat-winrate-detail').textContent = `${stats.wins} wins / ${stats.losses} losses`;
    }

    // 5. Total Trades
    if (document.getElementById('stat-total')) {
        document.getElementById('stat-total').textContent = stats.total;
    }
    const totalDetailEl = document.getElementById('stat-total-detail');
    if (totalDetailEl) {
        totalDetailEl.textContent = `${stats.total} trade${stats.total !== 1 ? 's' : ''} logged`;
    }

    // 6. Best Trade
    if (document.getElementById('stat-best')) {
        document.getElementById('stat-best').textContent = formatMoney(stats.bestTrade);
    }
    const bestDetailEl = document.getElementById('stat-best-detail');
    if (bestDetailEl) {
        bestDetailEl.textContent = stats.bestTradeSymbol ? `${stats.bestTradeSymbol} max gain` : 'Highest single win';
    }

    // 7. Worst Trade
    if (document.getElementById('stat-worst')) {
        const worstVal = stats.worstTrade;
        document.getElementById('stat-worst').textContent = worstVal < 0 ? `-${formatMoney(Math.abs(worstVal))}` : formatMoney(worstVal);
    }
    const worstDetailEl = document.getElementById('stat-worst-detail');
    if (worstDetailEl) {
        worstDetailEl.textContent = stats.worstTradeSymbol ? `${stats.worstTradeSymbol} max drawdown` : 'Largest single loss';
    }

    // 8. Best Strategy Card
    if (document.getElementById('stat-pf')) {
        document.getElementById('stat-pf').textContent = stats.bestStrategy.name;
    }
    const pfDetail = document.getElementById('stat-pf-detail');
    if (pfDetail) {
        pfDetail.textContent = stats.bestStrategy.winRate ? `${stats.bestStrategy.winRate.toFixed(0)}% WR · ${stats.bestStrategy.trades} trades` : 'No strategy data';
    }
}

function resetAnalytics() {
    if (document.getElementById('stat-total-wins')) document.getElementById('stat-total-wins').textContent = '$0.00';
    if (document.getElementById('stat-total-wins-count')) document.getElementById('stat-total-wins-count').textContent = '0 winning trades';
    if (document.getElementById('stat-total')) document.getElementById('stat-total').textContent = '0';
    if (document.getElementById('stat-total-detail')) document.getElementById('stat-total-detail').textContent = 'Total executed trades';
    if (document.getElementById('stat-winrate')) document.getElementById('stat-winrate').textContent = '0%';
    if (document.getElementById('stat-winrate-detail')) document.getElementById('stat-winrate-detail').textContent = '0 wins / 0 losses';
    if (document.getElementById('stat-pnl')) document.getElementById('stat-pnl').textContent = '$0.00';
    if (document.getElementById('stat-pnl-change')) document.getElementById('stat-pnl-change').textContent = '--';
    if (document.getElementById('stat-total-losses')) {
        document.getElementById('stat-total-losses').textContent = '$0.00';
        document.getElementById('stat-total-losses-count').textContent = '0 losing trades';
    }
    if (document.getElementById('stat-best')) document.getElementById('stat-best').textContent = '$0.00';
    if (document.getElementById('stat-best-detail')) document.getElementById('stat-best-detail').textContent = 'Highest single win';
    if (document.getElementById('stat-worst')) document.getElementById('stat-worst').textContent = '$0.00';
    if (document.getElementById('stat-worst-detail')) document.getElementById('stat-worst-detail').textContent = 'Largest single loss';
    if (document.getElementById('stat-pf')) document.getElementById('stat-pf').textContent = 'N/A';
    if (document.getElementById('stat-pf-detail')) document.getElementById('stat-pf-detail').textContent = '--';

    // Destroy existing charts
    Object.values(charts).forEach(chart => {
        if (chart) chart.destroy();
    });
}

function updateCharts(stats, monthTrades) {
    updateEquityCurve();
    updateDayOfWeekChart(monthTrades);
    updateTimeOfDayChart(monthTrades);
    updateStrategyChart(monthTrades);
}

function updateEquityCurve() {
    const ctx = document.getElementById('equity-chart');
    if (!ctx || typeof Chart === 'undefined') return;

    if (charts.equity) charts.equity.destroy();

    const sortedTrades = [...trades].sort((a, b) => new Date(a.date) - new Date(b.date));
    if (sortedTrades.length === 0) return;

    let cumulative = 0;
    const data = sortedTrades.map(trade => {
        cumulative += (trade.pnl || 0);
        return parseFloat(cumulative.toFixed(2));
    });
    const labels = sortedTrades.map((_, i) => `Trade ${i + 1}`);

    // Dynamic gradient fill
    const gradient = ctx.getContext('2d').createLinearGradient(0, 0, 0, ctx.height || 260);
    gradient.addColorStop(0, 'rgba(212, 175, 55, 0.35)');
    gradient.addColorStop(1, 'rgba(212, 175, 55, 0.01)');

    charts.equity = new Chart(ctx, {
        type: 'line',
        data: {
            labels,
            datasets: [{
                label: 'Cumulative P/L',
                data,
                borderColor: '#D4AF37',
                backgroundColor: gradient,
                fill: true,
                tension: 0.45,
                pointRadius: data.length > 30 ? 0 : 4,
                pointBackgroundColor: '#D4AF37',
                pointBorderColor: '#1a1d27',
                pointBorderWidth: 2,
                borderWidth: 2.5
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: '#1a1d27',
                    borderColor: '#D4AF37',
                    borderWidth: 1,
                    titleColor: '#D4AF37',
                    bodyColor: '#e8eaed'
                }
            },
            scales: {
                y: {
                    ticks: { color: '#9ca3af', font: { size: 11 } },
                    grid: { color: 'rgba(255,255,255,0.05)' }
                },
                x: {
                    ticks: { color: '#6b7280', font: { size: 10 }, maxTicksLimit: 8 },
                    grid: { display: false }
                }
            }
        }
    });
}

function updateDayOfWeekChart(monthTrades) {
    const ctx = document.getElementById('day-chart');
    if (!ctx || typeof Chart === 'undefined') return;

    if (charts.day) charts.day.destroy();

    const dayStats = {
        'Monday': { wins: 0, total: 0 },
        'Tuesday': { wins: 0, total: 0 },
        'Wednesday': { wins: 0, total: 0 },
        'Thursday': { wins: 0, total: 0 },
        'Friday': { wins: 0, total: 0 },
        'Saturday': { wins: 0, total: 0 },
        'Sunday': { wins: 0, total: 0 }
    };

    const tradesToUse = monthTrades || trades;
    tradesToUse.forEach(trade => {
        const day = new Date(trade.date).toLocaleDateString('en-US', { weekday: 'long' });
        if (dayStats[day]) {
            dayStats[day].total++;
            if ((trade.pnl || 0) > 0) dayStats[day].wins++;
        }
    });

    const days = Object.keys(dayStats);
    const winRates = days.map(d => dayStats[d].total > 0 ? (dayStats[d].wins / dayStats[d].total) * 100 : 0);

    // Colour bars from cold (low win rate) → gold (high win rate)
    const bgColors = winRates.map(rate => {
        if (rate === 0) return 'rgba(107, 114, 128, 0.3)';
        if (rate >= 65) return 'rgba(212, 175, 55, 0.85)';
        if (rate >= 50) return 'rgba(139, 92, 246, 0.75)';
        return 'rgba(239, 68, 68, 0.65)';
    });

    charts.day = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: days,
            datasets: [{
                label: 'Win Rate %',
                data: winRates,
                backgroundColor: bgColors,
                borderColor: bgColors.map(c => c.replace(/[\d.]+\)$/, '1)')),
                borderWidth: 1.5,
                borderRadius: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: '#1a1d27',
                    borderColor: '#2d3147',
                    borderWidth: 1,
                    titleColor: '#D4AF37',
                    bodyColor: '#e8eaed',
                    callbacks: {
                        label: ctx => `Win Rate: ${ctx.raw.toFixed(1)}%`
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100,
                    ticks: { color: '#9ca3af', font: { size: 11 }, callback: v => v + '%' },
                    grid: { color: 'rgba(255,255,255,0.05)' }
                },
                x: {
                    ticks: { color: '#e8eaed', font: { weight: '600', size: 11 } },
                    grid: { display: false }
                }
            }
        }
    });
}

function updateTimeOfDayChart(monthTrades) {
    const ctx = document.getElementById('time-chart');
    if (!ctx || typeof Chart === 'undefined') return;

    if (charts.time) charts.time.destroy();

    // Sessions to track
    const sessions = TRADING_SESSIONS.map(s => s.label);
    const sessionKeys = TRADING_SESSIONS.map(s => s.value);

    const sessionStats = {};
    sessionKeys.forEach(key => {
        sessionStats[key] = { wins: 0, losses: 0, total: 0, pnl: 0 };
    });

    const tradesToUse = monthTrades || trades;
    tradesToUse.forEach(trade => {
        const key = normalizeSession(trade.session);
        if (key && sessionStats[key] !== undefined) {
            sessionStats[key].total++;
            sessionStats[key].pnl += (trade.pnl || 0);
            if ((trade.pnl || 0) > 0) sessionStats[key].wins++;
            else sessionStats[key].losses++;
        }
    });

    const pnlValues = sessionKeys.map(k => parseFloat((sessionStats[k].pnl).toFixed(2)));
    const winRates = sessionKeys.map(k => sessionStats[k].total > 0 ? Math.round((sessionStats[k].wins / sessionStats[k].total) * 100) : 0);

    const bgColors = [
        'rgba(251, 191, 36, 0.75)',   // Asian Session - gold
        'rgba(139, 92, 246, 0.75)',   // London Session - violet
        'rgba(16, 185, 129, 0.75)',   // New York Session - emerald
    ];

    charts.time = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: sessions,
            datasets: [
                {
                    label: 'P/L',
                    data: pnlValues,
                    backgroundColor: bgColors,
                    borderColor: bgColors.map(c => c.replace('0.75', '1')),
                    borderWidth: 1.5,
                    borderRadius: 8,
                    yAxisID: 'y'
                },
                {
                    label: 'Win Rate %',
                    data: winRates,
                    type: 'line',
                    borderColor: '#D4AF37',
                    backgroundColor: 'rgba(212, 175, 55, 0.1)',
                    borderWidth: 2,
                    pointBackgroundColor: '#D4AF37',
                    pointRadius: 5,
                    tension: 0.4,
                    fill: false,
                    yAxisID: 'y1'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: true,
                    labels: { color: '#e8eaed', font: { size: 12 } }
                },
                tooltip: {
                    callbacks: {
                        afterLabel: (context) => {
                            const key = sessionKeys[context.dataIndex];
                            const s = sessionStats[key];
                            return `Trades: ${s.total}  |  Wins: ${s.wins}  |  Losses: ${s.losses}`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    type: 'linear',
                    position: 'left',
                    ticks: { color: '#9ca3af' },
                    grid: { color: 'rgba(255,255,255,0.05)' },
                    title: { display: true, text: 'P/L', color: '#9ca3af' }
                },
                y1: {
                    type: 'linear',
                    position: 'right',
                    min: 0,
                    max: 100,
                    ticks: { color: '#D4AF37', callback: v => v + '%' },
                    grid: { display: false },
                    title: { display: true, text: 'Win Rate %', color: '#D4AF37' }
                },
                x: {
                    ticks: { color: '#e8eaed', font: { weight: '600' } },
                    grid: { display: false }
                }
            }
        }
    });
}


function updateStrategyChart(monthTrades) {
    const ctx = document.getElementById('strategy-chart');
    if (!ctx || typeof Chart === 'undefined') return;

    if (charts.strategy) charts.strategy.destroy();

    const strategyStats = {};
    const tradesToUse = monthTrades || trades;
    tradesToUse.forEach(trade => {
        const strategy = trade.tags ? trade.tags.split(',')[0].trim() : 'Untagged';
        if (!strategyStats[strategy]) strategyStats[strategy] = { pnl: 0, wins: 0, total: 0 };
        strategyStats[strategy].pnl += (trade.pnl || 0);
        strategyStats[strategy].total++;
        if ((trade.pnl || 0) > 0) strategyStats[strategy].wins++;
    });

    const strategies = Object.keys(strategyStats);
    const pnls = strategies.map(s => parseFloat(strategyStats[s].pnl.toFixed(2)));

    const bgColors = pnls.map(p =>
        p >= 0 ? 'rgba(212, 175, 55, 0.75)' : 'rgba(139, 92, 246, 0.75)'
    );
    const borderColors = pnls.map(p =>
        p >= 0 ? 'rgba(212, 175, 55, 1)' : 'rgba(139, 92, 246, 1)'
    );

    charts.strategy = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: strategies,
            datasets: [{
                label: 'P/L by Strategy',
                data: pnls,
                backgroundColor: bgColors,
                borderColor: borderColors,
                borderWidth: 1.5,
                borderRadius: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: '#1a1d27',
                    borderColor: '#2d3147',
                    borderWidth: 1,
                    titleColor: '#D4AF37',
                    bodyColor: '#e8eaed',
                    callbacks: {
                        afterLabel: ctx => {
                            const s = strategyStats[strategies[ctx.dataIndex]];
                            const wr = s.total > 0 ? ((s.wins / s.total) * 100).toFixed(1) : '0.0';
                            return `Trades: ${s.total}  |  Win Rate: ${wr}%`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    ticks: { color: '#9ca3af', font: { size: 11 } },
                    grid: { color: 'rgba(255,255,255,0.05)' }
                },
                x: {
                    ticks: { color: '#e8eaed', font: { weight: '600', size: 11 }, maxRotation: 30 },
                    grid: { display: false }
                }
            }
        }
    });
}

// Reports
function updateReportSummary() {
    const summary = document.getElementById('report-summary');

    if (trades.length === 0) {
        summary.innerHTML = '<p>No trades to report. Start journaling to see your summary!</p>';
        return;
    }

    const stats = calculateStats();
    const symbol = getCurrencySymbol();
    const firstTrade = new Date(Math.min(...trades.map(t => new Date(t.date))));
    const lastTrade = new Date(Math.max(...trades.map(t => new Date(t.date))));
    const daysDiff = Math.ceil((lastTrade - firstTrade) / (1000 * 60 * 60 * 24)) + 1;

    // Calculate best month
    const monthlyData = {};
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'];

    trades.forEach(trade => {
        const tradeDate = new Date(trade.date);
        const monthKey = `${tradeDate.getFullYear()}-${tradeDate.getMonth()}`;
        const monthName = `${monthNames[tradeDate.getMonth()]} ${tradeDate.getFullYear()}`;

        if (!monthlyData[monthKey]) {
            monthlyData[monthKey] = { name: monthName, pnl: 0 };
        }
        monthlyData[monthKey].pnl += trade.pnl;
    });

    let bestMonth = { name: 'N/A', pnl: 0 };
    Object.values(monthlyData).forEach(month => {
        if (month.pnl > bestMonth.pnl) {
            bestMonth = month;
        }
    });

    summary.innerHTML = `
        <p><strong>Trading Period:</strong> ${formatDate(firstTrade.toISOString().split('T')[0])} to ${formatDate(lastTrade.toISOString().split('T')[0])} (${daysDiff} days)</p>
        <p><strong>Total Trades:</strong> ${stats.total}</p>
        <p><strong>Win Rate:</strong> ${stats.winRate.toFixed(1)}% (${stats.wins} wins, ${stats.losses} losses)</p>
        <p><strong>Total P/L:</strong> ${symbol}${stats.totalPnl.toFixed(2)}</p>
        <p><strong>Average P/L per Trade:</strong> ${symbol}${stats.avgPnl.toFixed(2)}</p>
        <p><strong>Best Trade:</strong> ${symbol}${stats.bestTrade.toFixed(2)}</p>
        <p><strong>Worst Trade:</strong> ${symbol}${stats.worstTrade.toFixed(2)}</p>
        <p><strong>Best Month:</strong> ${bestMonth.name} (${symbol}${bestMonth.pnl.toFixed(2)})</p>
        <p><strong>Best Strategy:</strong> ${stats.bestStrategy.name} (${stats.bestStrategy.winRate ? stats.bestStrategy.winRate.toFixed(1) + '% WR' : 'N/A'})</p>
    `;
}

// Export Functions
function exportToCSV() {
    if (trades.length === 0) {
        showNotification('No trades to export', 'warning');
        return;
    }

    const headers = ['Date', 'Symbol', 'Direction', 'Entry', 'Exit', 'Entry Time', 'Exit Time', 'Lot Size', 'Positions', 'P/L', 'R:R', 'Tags', 'Notes'];
    const rows = trades.map(t => [
        t.date,
        t.symbol,
        t.direction,
        t.entry,
        t.exit,
        t.entryTime || '',
        t.exitTime || '',
        t.size,
        t.positions || 1,
        t.pnl.toFixed(2),
        t.rr || '',
        t.tags || '',
        t.notes || ''
    ]);

    let csv = headers.join(',') + '\n';
    rows.forEach(row => {
        csv += row.map(cell => `"${cell}"`).join(',') + '\n';
    });

    downloadFile(csv, 'sparkjournal-trades.csv', 'text/csv');
    showNotification('CSV exported successfully!', 'success');
}

async function exportToPDF() {
    if (trades.length === 0) {
        showNotification('No trades to export', 'warning');
        return;
    }

    showNotification('Preparing PDF...', 'info');
    await window._loadJsPDF();

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const stats = calculateStats();
    const symbol = getCurrencySymbol();

    // Title
    doc.setFontSize(20);
    doc.text('SparkJournal - Trading Report', 20, 20);

    // Date
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, 20, 30);

    // Statistics
    doc.setFontSize(14);
    doc.text('Performance Summary', 20, 45);

    doc.setFontSize(10);
    let y = 55;
    const lineHeight = 7;

    doc.text(`Total Trades: ${stats.total}`, 20, y); y += lineHeight;
    doc.text(`Win Rate: ${stats.winRate.toFixed(1)}% (${stats.wins} wins, ${stats.losses} losses)`, 20, y); y += lineHeight;
    doc.text(`Total P/L: ${symbol}${stats.totalPnl.toFixed(2)}`, 20, y); y += lineHeight;
    doc.text(`Average P/L: ${symbol}${stats.avgPnl.toFixed(2)}`, 20, y); y += lineHeight;
    doc.text(`Best Trade: ${symbol}${stats.bestTrade.toFixed(2)}`, 20, y); y += lineHeight;
    doc.text(`Worst Trade: ${symbol}${stats.worstTrade.toFixed(2)}`, 20, y); y += lineHeight;
    doc.text(`Avg Risk:Reward: 1:${stats.avgRR.toFixed(2)}`, 20, y); y += lineHeight;
    doc.text(`Profit Factor: ${stats.profitFactor.toFixed(2)}`, 20, y);

    // Recent Trades
    y += 15;
    doc.setFontSize(14);
    doc.text('Recent Trades', 20, y);

    y += 10;
    doc.setFontSize(8);

    const recentTrades = trades.slice(0, 10);
    recentTrades.forEach((trade) => {
        if (y > 270) { doc.addPage(); y = 20; }
        doc.text(`${formatDate(trade.date)} | ${trade.symbol} | ${(trade.direction || 'buy').toUpperCase()} | P/L: ${symbol}${trade.pnl.toFixed(2)}`, 20, y);
        y += 6;
    });

    doc.save('sparkjournal-report.pdf');
    showNotification('PDF exported successfully!', 'success');
}

function backupData() {
    const backup = {
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        trades: trades,
        settings: settings
    };

    const json = JSON.stringify(backup, null, 2);
    downloadFile(json, 'sparkjournal-backup.json', 'application/json');
    showNotification('Backup created successfully!', 'success');
}

async function restoreData(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async function (e) {
        try {
            const backup = JSON.parse(e.target.result);

            if (backup.trades) {
                trades = backup.trades;
            }
            if (backup.settings) {
                settings = backup.settings;
            }

            // Persist to server
            await fetch('api/reset_data.php', { method: 'POST' });
            await fetch('api/save_trades_bulk.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ trades: trades })
            });

            saveData(); // Save to local cache
            filterTrades();
            updateAnalytics();
            loadSettings();

            showNotification('Data restored and synced!', 'success');

            // Navigate to journal page
            navigateToPage('journal');
        } catch (error) {
            showNotification('Invalid backup file', 'error');
        }
    };
    reader.readAsText(file);

    // Reset file input
    event.target.value = '';
}

function downloadFile(content, filename, type) {
    const blob = new Blob([content], { type: type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

async function importFromCSV(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async function (e) {
        try {
            const csv = e.target.result;
            const lines = csv.split('\n').filter(line => line.trim());

            if (lines.length < 2) {
                showNotification('CSV file is empty or invalid', 'error');
                return;
            }

            // Parse header
            const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, '').toLowerCase());

            // Required columns
            const requiredColumns = ['date', 'symbol', 'direction', 'entry', 'exit', 'size'];
            const missingColumns = requiredColumns.filter(col => !headers.includes(col));

            if (missingColumns.length > 0) {
                showNotification(`Missing required columns: ${missingColumns.join(', ')}`, 'error');
                return;
            }

            // Parse trades
            let importedCount = 0;
            let errorCount = 0;

            for (let i = 1; i < lines.length; i++) {
                try {
                    const values = parseCSVLine(lines[i]);
                    if (values.length !== headers.length) continue;

                    const tradeData = {};
                    headers.forEach((header, index) => {
                        tradeData[header] = values[index];
                    });

                    // Create trade object
                    const direction = tradeData.direction.toLowerCase();
                    const entry = parseFloat(tradeData.entry);
                    const exit = parseFloat(tradeData.exit);
                    const size = parseFloat(tradeData.size);

                    if (!direction || isNaN(entry) || isNaN(exit) || isNaN(size)) {
                        errorCount++;
                        continue;
                    }

                    // Get positions
                    const positions = parseInt(tradeData.positions || 1);

                    // Calculate P/L
                    let pnl;
                    if (direction === 'buy' || direction === 'long') {
                        pnl = (exit - entry) * size * positions;
                    } else if (direction === 'sell' || direction === 'short') {
                        pnl = (entry - exit) * size * positions;
                    } else {
                        errorCount++;
                        continue;
                    }

                    // R:R not calculated without stop loss
                    let rr = null;

                    const trade = {
                        id: Date.now() + i,
                        date: tradeData.date,
                        symbol: tradeData.symbol.toUpperCase(),
                        direction: direction === 'long' ? 'buy' : direction === 'short' ? 'sell' : direction,
                        entry: entry,
                        exit: exit,
                        entryTime: tradeData['entry time'] || tradeData.entrytime || '',
                        exitTime: tradeData['exit time'] || tradeData.exittime || '',
                        size: size,
                        positions: positions,
                        pnl: pnl,
                        rr: rr,
                        tags: tradeData.tags || tradeData.strategy || '',
                        notes: tradeData.notes || ''
                    };

                    trades.push(trade);
                    importedCount++;
                } catch (err) {
                    errorCount++;
                }
            }

            if (importedCount > 0) {
                // Bulk save to database
                const newTrades = trades.slice(-importedCount);
                await fetch('api/save_trades_bulk.php', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ trades: newTrades })
                });

                saveData();
                filterTrades();
                updateAnalytics();
                showNotification(`Successfully imported ${importedCount} trades and synced to cloud!`, 'success');
                navigateToPage('journal');
            } else {
                showNotification('No valid trades found in CSV', 'error');
            }

        } catch (error) {
            showNotification('Error parsing CSV file: ' + error.message, 'error');
        }
    };
    reader.readAsText(file);

    // Reset file input
    event.target.value = '';
}

function parseCSVLine(line) {
    const values = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
        const char = line[i];

        if (char === '"') {
            inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
            values.push(current.trim());
            current = '';
        } else {
            current += char;
        }
    }

    values.push(current.trim());
    return values.map(v => v.replace(/^"|"$/g, ''));
}

// Settings
function loadSettings() {
    const savedSettings = localStorage.getItem('sparkjournal-settings');
    if (savedSettings) {
        settings = JSON.parse(savedSettings);
    }

    // Safely apply currency
    const currencySelect = document.getElementById('currency-select');
    if (currencySelect) {
        currencySelect.value = settings.currency;
    }
}

function updateCurrency() {
    settings.currency = document.getElementById('currency-select').value;
    saveSettings();
    filterTrades();
    updateAnalytics();
    updateReportSummary();
}

function getCurrencySymbol() {
    return currencySymbols[settings.currency] || '$';
}

function formatMoney(amount) {
    const symbol = getCurrencySymbol();
    const isNegative = amount < 0;
    const absAmount = Math.abs(amount);
    
    if (absAmount >= 1000000000) {
        const bAmount = (absAmount / 1000000000).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
        return (isNegative ? '-' : '') + symbol + bAmount + 'b';
    } else if (absAmount >= 1000000) {
        const mAmount = (absAmount / 1000000).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
        return (isNegative ? '-' : '') + symbol + mAmount + 'm';
    } else if (absAmount >= 1000) {
        const kAmount = (absAmount / 1000).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
        return (isNegative ? '-' : '') + symbol + kAmount + 'k';
    }
    
    const formattedAmount = absAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (isNegative ? '-' : '') + symbol + formattedAmount;
}

function saveSettings() {
    localStorage.setItem('sparkjournal-settings', JSON.stringify(settings));
}

async function resetAllData() {
    const confirmed = confirm('⚠️ WARNING: This will permanently delete all your trades and reset the journal. This action cannot be undone. Are you sure?');

    if (confirmed) {
        const doubleCheck = confirm('Are you ABSOLUTELY sure? All data will be lost forever.');

        if (doubleCheck) {
            try {
                await fetch('api/reset_data.php', { method: 'POST' });
                trades = [];
                filteredTrades = [];
                saveData();
                filterTrades();
                updateAnalytics();
                updateReportSummary();
                showNotification('All data cleared from cloud and local cache', 'info');
                navigateToPage('home');
            } catch (error) {
                showNotification('Failed to clear cloud data', 'error');
            }
        }
    }
}

// Daily Tip

// Daily Tip
function updateDailyTip() {
    const tipElement = document.getElementById('daily-tip');
    const today = new Date().toDateString();
    const savedTip = localStorage.getItem('sparkjournal-daily-tip');
    const savedDate = localStorage.getItem('sparkjournal-daily-tip-date');

    if (savedDate === today && savedTip) {
        tipElement.textContent = savedTip;
    } else {
        const randomTip = tips[Math.floor(Math.random() * tips.length)];
        tipElement.textContent = randomTip;
        localStorage.setItem('sparkjournal-daily-tip', randomTip);
        localStorage.setItem('sparkjournal-daily-tip-date', today);
    }
}

// Data Persistence
function saveData() {
    // Keep a local backup in case of server connection issues
    localStorage.setItem('sparkjournal-trades', JSON.stringify(trades));
}

async function loadData() {
    const CACHE_KEY = 'sparkjournal-trades-cache';
    const CACHE_TS_KEY = 'sparkjournal-trades-ts';
    const CACHE_TTL = 60000; // 60 seconds

    // 1. Render immediately from cache if fresh enough
    const cachedTs = parseInt(localStorage.getItem(CACHE_TS_KEY) || '0', 10);
    const cachedData = localStorage.getItem(CACHE_KEY);
    const isFresh = cachedData && (Date.now() - cachedTs < CACHE_TTL);

    if (isFresh) {
        trades = JSON.parse(cachedData);
        filterTrades();
        updateAnalytics();
    }

    // 2. Always fetch fresh data from server (stale-while-revalidate)
    try {
        const response = await fetch('api/get_trades.php', {
            cache: isFresh ? 'default' : 'no-store'
        });
        const data = await response.json();

        if (data.success) {
            trades = data.trades;
            // Persist to cache
            localStorage.setItem(CACHE_KEY, JSON.stringify(trades));
            localStorage.setItem(CACHE_TS_KEY, Date.now().toString());
            filterTrades();
            updateAnalytics();
        } else if (data.message === 'Unauthorized') {
            sessionStorage.removeItem('sparkjournal_current_user');
            localStorage.removeItem('sparkjournal_current_user');
            window.location.href = 'index.html';
        }
    } catch (error) {
        console.warn('Network fetch failed, using cached data:', error);
        if (!isFresh && cachedData) {
            trades = JSON.parse(cachedData);
            filterTrades();
            updateAnalytics();
        }
    }
}

// Utility Functions
function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

function formatTime(timeString) {
    if (!timeString) return '';
    const [hours, minutes] = timeString.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'pm' : 'am';
    const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    return `${displayHour}:${minutes}${ampm}`;
}

function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;

    // Style
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 1rem 1.5rem;
        background-color: ${type === 'success' ? '#10B981' : type === 'error' ? '#EF4444' : type === 'warning' ? '#F59E0B' : '#3B82F6'};
        color: white;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        z-index: 1000;
        animation: slideIn 0.3s ease-out;
    `;

    document.body.appendChild(notification);

    // Remove after 3 seconds
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease-out';
        setTimeout(() => {
            document.body.removeChild(notification);
        }, 300);
    }, 3000);
}

// Keyboard Shortcuts
function initializeKeyboardShortcuts() {
    document.addEventListener('keydown', function (e) {
        // Check for Ctrl/Cmd key
        const modifier = e.ctrlKey || e.metaKey;

        if (modifier && e.key === 'j') {
            e.preventDefault();
            navigateToPage('journal');
        } else if (modifier && e.key === 'a') {
            e.preventDefault();
            navigateToPage('analytics');
        } else if (modifier && e.key === 'h') {
            e.preventDefault();
            navigateToPage('home');
        } else if (modifier && e.key === 'e') {
            e.preventDefault();
            exportToCSV();
        } else if (modifier && e.key === '/') {
            e.preventDefault();
            const searchInput = document.getElementById('search-trades');
            if (searchInput) {
                searchInput.focus();
            }
        }
    });
}

// Symbol Statistics
function toggleSymbolStats() {
    const panel = document.getElementById('symbol-stats-panel');
    if (panel.style.display === 'none') {
        panel.style.display = 'block';
        updateSymbolStats();
    } else {
        panel.style.display = 'none';
    }
}

function updateSymbolStats() {
    // Get trades for current calendar month
    const monthTrades = getTradesForMonth(currentCalendarDate.getFullYear(), currentCalendarDate.getMonth());

    const symbolStats = {};

    monthTrades.forEach(trade => {
        if (!symbolStats[trade.symbol]) {
            symbolStats[trade.symbol] = {
                trades: 0,
                wins: 0,
                losses: 0,
                totalPnl: 0,
                totalWins: 0,
                totalLosses: 0
            };
        }

        symbolStats[trade.symbol].trades++;
        symbolStats[trade.symbol].totalPnl += trade.pnl;
        if (trade.pnl > 0) {
            symbolStats[trade.symbol].wins++;
            symbolStats[trade.symbol].totalWins += trade.pnl;
        }
        if (trade.pnl < 0) {
            symbolStats[trade.symbol].losses++;
            symbolStats[trade.symbol].totalLosses += trade.pnl;
        }
    });

    // Calculate win rates
    Object.keys(symbolStats).forEach(symbol => {
        const stats = symbolStats[symbol];
        stats.winRate = (stats.wins / stats.trades) * 100;
    });

    // Sort by total P/L
    const sortedSymbols = Object.keys(symbolStats).sort((a, b) =>
        symbolStats[b].totalPnl - symbolStats[a].totalPnl
    );

    const content = document.getElementById('symbol-stats-content');

    if (sortedSymbols.length === 0) {
        content.innerHTML = '<p>No trades to analyze yet.</p>';
        return;
    }

    const monthName = currentCalendarDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

    content.innerHTML = `
        <div class="symbol-stats-header">
            <p>Performance for <strong>${monthName}</strong></p>
        </div>
        <div class="symbol-stats-grid">
            ${sortedSymbols.map(sym => {
        const stats = symbolStats[sym];
        const pnlClass = stats.totalPnl >= 0 ? 'positive' : 'negative';
        const lossesClass = stats.totalLosses < 0 ? 'negative' : '';
        return `
                    <div class="symbol-stat-card clickable" onclick="navigateToTradesBySymbol('${sym}')">
                        <div class="symbol-name">${sym}</div>
                        <div class="symbol-stat-row">
                            <span>Trades:</span>
                            <strong>${stats.trades}</strong>
                        </div>
                        <div class="symbol-stat-row">
                            <span>Win Rate:</span>
                            <strong>${stats.winRate.toFixed(1)}%</strong>
                        </div>
                        <div class="symbol-stat-row">
                            <span>Total P/L:</span>
                            <strong class="${pnlClass}">${formatMoney(stats.totalPnl)}</strong>
                        </div>
                        <div class="symbol-stat-row">
                            <span>Total Wins:</span>
                            <strong class="positive">${formatMoney(stats.totalWins)}</strong>
                        </div>
                        <div class="symbol-stat-row">
                            <span>Total Losses:</span>
                            <strong class="${lossesClass}">${formatMoney(stats.totalLosses)}</strong>
                        </div>
                    </div>
                `;
    }).join('')}
        </div>
    `;
}

// Trading Calendar Functions
function renderCalendar() {
    const year = currentCalendarDate.getFullYear();
    const month = currentCalendarDate.getMonth();

    // Update header
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'];
    document.getElementById('calendar-month-year').textContent = `${monthNames[month]} ${year}`;

    // Update date picker dropdowns
    updateDatePickerValues(year, month);

    // Get first day of month and number of days
    let firstDay = new Date(year, month, 1).getDay();
    // Adjust so Monday = 0, Tuesday = 1, ..., Sunday = 6
    firstDay = (firstDay + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    // Calculate trades by date
    const tradesByDate = {};
    trades.forEach(trade => {
        const tradeDate = trade.date;
        if (!tradesByDate[tradeDate]) {
            tradesByDate[tradeDate] = [];
        }
        tradesByDate[tradeDate].push(trade);
    });

    // Build calendar grid with inline week summaries
    const calendarGrid = document.getElementById('trading-calendar');
    const symbol = getCurrencySymbol();

    // Day headers - Monday to Sunday (7 days) + Week header
    const dayHeaders = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    let html = '<div class="calendar-header-row">';
    dayHeaders.forEach(day => {
        html += `<div class="calendar-day-header">${day}</div>`;
    });
    html += `<div class="week-summary-header">Week</div>`;
    html += '</div>';

    // Calculate week data
    const weeks = [];
    let currentWeek = { days: [], pnl: 0, trades: 0, weekNum: 1 };
    let weekNum = 1;

    // Empty cells before first day
    for (let i = 0; i < firstDay; i++) {
        currentWeek.days.push({ empty: true });
    }

    // Process all days
    for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const date = new Date(year, month, day);
        const dayOfWeek = date.getDay();

        const dayTrades = tradesByDate[dateStr] || [];

        let dayClass = 'calendar-day';
        let pnlDisplay = '';
        let winrateDisplay = '';

        if (dayTrades.length > 0) {
            dayClass += ' has-trades';
            const totalPnl = dayTrades.reduce((sum, t) => sum + t.pnl, 0);
            const wins = dayTrades.filter(t => t.pnl > 0).length;
            const winRate = (wins / dayTrades.length) * 100;

            if (totalPnl > 0) {
                dayClass += ' profit';
            } else if (totalPnl < 0) {
                dayClass += ' loss';
            } else {
                dayClass += ' mixed';
            }

            // Using formatMoney without decimals for calendar view space
            const formattedPnl = formatMoney(totalPnl).replace('.00', '');
            pnlDisplay = `<div class="calendar-day-pnl">${formattedPnl}</div>`;
            winrateDisplay = `<div class="calendar-day-winrate">${winRate.toFixed(0)}%</div>`;

            currentWeek.pnl += totalPnl;
            currentWeek.trades += dayTrades.length;
        } else if (dayTrades.length === 0 && new Date() >= date) {
            dayClass += ' no-trades';
        }

        currentWeek.days.push({
            date: dateStr,
            dayClass,
            dayNumber: day,
            pnlDisplay,
            winrateDisplay,
            hasTrades: dayTrades.length > 0
        });

        // Check if week is full (7 days) or it's Sunday
        if (currentWeek.days.length === 7 || dayOfWeek === 0) {
            weeks.push(currentWeek);
            currentWeek = { days: [], pnl: 0, trades: 0, weekNum: ++weekNum };
        }
    }

    if (currentWeek.days.length > 0) {
        while (currentWeek.days.length < 7) {
            currentWeek.days.push({ empty: true });
        }
        weeks.push(currentWeek);
    }

    // Render weeks
    weeks.forEach(week => {
        html += '<div class="calendar-week-row">';

        // Render days
        week.days.forEach(dayData => {
            if (dayData.empty) {
                html += `<div class="calendar-day empty"></div>`;
            } else {
                const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayData.dayNumber).padStart(2, '0')}`;
                const hasTradesClass = dayData.dayClass.includes('has-trades') ? 'clickable' : '';
                // Check if this day is the currently selected analytics day
                const isSelected = dateStr === selectedAnalyticsDay ? 'analytics-day-selected' : '';
                html += `
                    <div class="${dayData.dayClass} ${hasTradesClass} ${isSelected}" onclick="${hasTradesClass ? `handleCalendarDayClick('${dateStr}')` : ''}">
                        <div class="calendar-day-number">${dayData.dayNumber}</div>
                        ${dayData.pnlDisplay}
                        ${dayData.winrateDisplay}
                    </div>
                `;
            }
        });

        // Render week summary
        const pnlClass = week.pnl >= 0 ? 'positive' : 'negative';
        const weekDates = week.days.filter(d => !d.empty).map(d => {
            return `${year}-${String(month + 1).padStart(2, '0')}-${String(d.dayNumber).padStart(2, '0')}`;
        });
        const weekClickable = week.trades > 0 ? 'clickable' : '';
        html += `
            <div class="week-item ${weekClickable}" onclick="${weekClickable ? `navigateToTradesByWeek(${JSON.stringify(weekDates).replace(/"/g, "'")},'Week ${week.weekNum}')` : ''}">
                <h4>Week ${week.weekNum}</h4>
                <div class="week-pnl ${pnlClass}">${formatMoney(week.pnl).replace('.00', '')}</div>
                <div class="week-trades">${week.trades} trade${week.trades !== 1 ? 's' : ''}</div>
            </div>
        `;
        html += '</div>';
    });

    // Build mobile week summaries section (visible only on mobile view)
    let mobileSummaryHtml = '<div class="mobile-week-summaries">';
    weeks.forEach(week => {
        const pnlClass = week.pnl >= 0 ? 'positive' : 'negative';
        const weekDates = week.days.filter(d => !d.empty).map(d => {
            return `${year}-${String(month + 1).padStart(2, '0')}-${String(d.dayNumber).padStart(2, '0')}`;
        });
        const weekClickable = week.trades > 0 ? 'clickable' : '';
        mobileSummaryHtml += `
            <div class="mobile-week-card ${weekClickable}" onclick="${weekClickable ? `navigateToTradesByWeek(${JSON.stringify(weekDates).replace(/"/g, "'")},'Week ${week.weekNum}')` : ''}">
                <span class="mobile-week-title">Week ${week.weekNum}</span>
                <span class="mobile-week-pnl ${pnlClass}">${formatMoney(week.pnl).replace('.00', '')}</span>
                <span class="mobile-week-trades">${week.trades} trade${week.trades !== 1 ? 's' : ''}</span>
            </div>
        `;
    });
    mobileSummaryHtml += '</div>';
    html += mobileSummaryHtml;

    calendarGrid.innerHTML = html;
}

// Week summaries are now rendered inline with calendar

// Navigate to trades by date
function handleCalendarDayClick(dateStr) {
    if (analyticsMode === 'daily') {
        // In daily mode: select the day and refresh stats cards without leaving the page
        selectedAnalyticsDay = dateStr;
        updateAnalytics();
        renderCalendar(); // re-render so the selected ring updates
        // Scroll stats cards into view
        const statsGrid = document.querySelector('.stats-grid');
        if (statsGrid) statsGrid.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else {
        // In monthly mode: keep the original behaviour (navigate to journal)
        navigateToTradesByDate(dateStr);
    }
}

function navigateToTradesByDate(dateStr) {
    // Navigate to journal page
    navigateToPage('journal');

    // Clear existing filters
    document.getElementById('search-trades').value = '';
    document.getElementById('filter-direction').value = 'all';
    document.getElementById('filter-result').value = 'all';

    // Filter trades by date
    filteredTrades = trades.filter(trade => trade.date === dateStr);
    renderTrades();

    // Scroll to trades table and highlight
    setTimeout(() => {
        const tradesTable = document.querySelector('.trades-table-card');
        if (tradesTable) {
            tradesTable.scrollIntoView({ behavior: 'smooth', block: 'start' });

            // Add highlight effect to matching rows
            const rows = document.querySelectorAll('.trade-row');
            rows.forEach(row => {
                row.classList.add('highlight-trade');
            });

            // Fade out highlight after 3 seconds
            setTimeout(() => {
                rows.forEach(row => {
                    row.classList.add('fade-out');
                });
                // Remove classes after fade completes
                setTimeout(() => {
                    rows.forEach(row => {
                        row.classList.remove('highlight-trade', 'fade-out');
                    });
                }, 500);
            }, 3000);
        }
    }, 300);
}

// Navigate to trades by week
function navigateToTradesByWeek(weekDates, weekLabel) {
    // Navigate to journal page
    navigateToPage('journal');

    // Clear existing filters
    document.getElementById('search-trades').value = '';
    document.getElementById('filter-direction').value = 'all';
    document.getElementById('filter-result').value = 'all';

    // Filter trades by week dates
    filteredTrades = trades.filter(trade => weekDates.includes(trade.date));
    renderTrades();

    // Scroll to trades table and highlight
    setTimeout(() => {
        const tradesTable = document.querySelector('.trades-table-card');
        if (tradesTable) {
            tradesTable.scrollIntoView({ behavior: 'smooth', block: 'start' });

            // Add highlight effect to matching rows
            const rows = document.querySelectorAll('.trade-row');
            rows.forEach(row => {
                row.classList.add('highlight-trade');
            });

            // Fade out highlight after 3 seconds
            setTimeout(() => {
                rows.forEach(row => {
                    row.classList.add('fade-out');
                });
                // Remove classes after fade completes
                setTimeout(() => {
                    rows.forEach(row => {
                        row.classList.remove('highlight-trade', 'fade-out');
                    });
                }, 500);
            }, 3000);
        }
    }, 300);
}

// Navigate to trades by symbol
function navigateToTradesBySymbol(symbol) {
    // Navigate to journal page
    navigateToPage('journal');

    // Clear existing filters
    document.getElementById('search-trades').value = '';
    document.getElementById('filter-direction').value = 'all';
    document.getElementById('filter-result').value = 'all';

    // Get trades for current calendar month and filter by symbol
    const monthTrades = getTradesForMonth(currentCalendarDate.getFullYear(), currentCalendarDate.getMonth());
    filteredTrades = monthTrades.filter(trade => trade.symbol === symbol);
    renderTrades();

    // Scroll to trades table and highlight
    setTimeout(() => {
        const tradesTable = document.querySelector('.trades-table-card');
        if (tradesTable) {
            tradesTable.scrollIntoView({ behavior: 'smooth', block: 'start' });

            // Add highlight effect to matching rows
            const rows = document.querySelectorAll('.trade-row');
            rows.forEach(row => {
                row.classList.add('highlight-trade');
            });

            // Fade out highlight after 3 seconds
            setTimeout(() => {
                rows.forEach(row => {
                    row.classList.add('fade-out');
                });
                // Remove classes after fade completes
                setTimeout(() => {
                    rows.forEach(row => {
                        row.classList.remove('highlight-trade', 'fade-out');
                    });
                }, 500);
            }, 3000);
        }
    }, 300);
}

function changeMonth(delta) {
    currentCalendarDate.setMonth(currentCalendarDate.getMonth() + delta);
    // Reset selected day when navigating to a different month
    selectedAnalyticsDay = null;
    renderCalendar();
    updateAnalytics();

    // Update symbol stats if panel is open
    const panel = document.getElementById('symbol-stats-panel');
    if (panel && panel.style.display !== 'none') {
        updateSymbolStats();
    }
}

function goToCurrentMonth() {
    currentCalendarDate = new Date();
    selectedAnalyticsDay = null;
    renderCalendar();
    updateAnalytics();

    // Update symbol stats if panel is open
    const panel = document.getElementById('symbol-stats-panel');
    if (panel && panel.style.display !== 'none') {
        updateSymbolStats();
    }
}

function initializeDatePicker() {
    const yearSelect = document.getElementById('year-select');
    const currentYear = new Date().getFullYear();

    if (yearSelect) {
        yearSelect.innerHTML = '';
        for (let year = 2020; year <= currentYear + 5; year++) {
            const option = document.createElement('option');
            option.value = year;
            option.textContent = year;
            yearSelect.appendChild(option);
        }
    }

    // Unified click-outside handler
    document.addEventListener('click', function (e) {
        // Analytics Calendar
        const dropdown = document.getElementById('date-picker-dropdown');
        const title = document.getElementById('calendar-month-year');
        if (dropdown && dropdown.style.display !== 'none' && !dropdown.contains(e.target) && !title.contains(e.target)) {
            dropdown.style.display = 'none';
        }

        // Diary Calendar
        const diaryDropdown = document.getElementById('diary-date-picker-dropdown');
        const diaryTitle = document.getElementById('diary-month-year');
        if (diaryDropdown && diaryDropdown.style.display !== 'none' && !diaryDropdown.contains(e.target) && !diaryTitle.contains(e.target)) {
            diaryDropdown.style.display = 'none';
        }
    });
}

function updateDatePickerValues(year, month) {
    const yearSelect = document.getElementById('year-select');
    const monthSelect = document.getElementById('month-select');

    if (yearSelect && monthSelect) {
        yearSelect.value = year;
        monthSelect.value = month;
    }
}

function toggleDatePicker(e) {
    if (e) e.stopPropagation();
    const dropdown = document.getElementById('date-picker-dropdown');
    const isHidden = dropdown.style.display === 'none';
    dropdown.style.display = isHidden ? 'block' : 'none';

    // Ensure selectors match current date
    if (isHidden) {
        updateDatePickerValues(currentCalendarDate.getFullYear(), currentCalendarDate.getMonth());
    }
}

function updateCalendarFromPicker() {
    const year = parseInt(document.getElementById('year-select').value);
    const month = parseInt(document.getElementById('month-select').value);

    currentCalendarDate = new Date(year, month, 1);
    selectedAnalyticsDay = null;
    renderCalendar();
    updateAnalytics();

    // Update symbol stats if panel is open
    const panel = document.getElementById('symbol-stats-panel');
    if (panel && panel.style.display !== 'none') {
        updateSymbolStats();
    }

    // Close dropdown
    document.getElementById('date-picker-dropdown').style.display = 'none';
}

// Add notification animations to CSS dynamically
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(400px);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(400px);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

// Annual Report Functions
let currentAnnualYear = new Date().getFullYear();
let annualCharts = {
    monthly: null,
    cumulative: null
};

function initializeAnnualReport() {
    const yearSelect = document.getElementById('annual-year-select');
    const currentYear = new Date().getFullYear();

    // Generate years from 2020 to current year + 1
    for (let year = 2020; year <= currentYear + 1; year++) {
        const option = document.createElement('option');
        option.value = year;
        option.textContent = year;
        if (year === currentYear) option.selected = true;
        yearSelect.appendChild(option);
    }

    currentAnnualYear = currentYear;
}

function changeAnnualYear(delta) {
    currentAnnualYear += delta;
    document.getElementById('annual-year-select').value = currentAnnualYear;
    updateAnnualReport();
}

function goToCurrentYear() {
    currentAnnualYear = new Date().getFullYear();
    document.getElementById('annual-year-select').value = currentAnnualYear;
    updateAnnualReport();
}

function updateAnnualReport() {
    currentAnnualYear = parseInt(document.getElementById('annual-year-select').value);

    // Get all trades for the year
    const yearTrades = trades.filter(trade => {
        const tradeDate = new Date(trade.date);
        return tradeDate.getFullYear() === currentAnnualYear;
    });

    if (yearTrades.length === 0) {
        resetAnnualReport();
        return;
    }

    // Calculate annual statistics
    const stats = calculateAnnualStats(yearTrades);
    updateAnnualStatsCards(stats);
    renderAnnualCalendar(stats.monthlyData);
    updateAnnualCharts(stats);
}

function calculateAnnualStats(yearTrades) {
    const wins = yearTrades.filter(t => t.pnl > 0);
    const losses = yearTrades.filter(t => t.pnl < 0);
    const totalPnl = yearTrades.reduce((sum, t) => sum + t.pnl, 0);
    const winRate = yearTrades.length > 0 ? (wins.length / yearTrades.length) * 100 : 0;
    const avgPnl = yearTrades.length > 0 ? totalPnl / yearTrades.length : 0;

    // Calculate profit factor
    const totalWins = wins.reduce((sum, t) => sum + t.pnl, 0);
    const totalLosses = Math.abs(losses.reduce((sum, t) => sum + t.pnl, 0));
    const profitFactor = totalLosses > 0 ? totalWins / totalLosses : totalWins > 0 ? 999 : 0;

    // Monthly breakdown
    const monthlyData = {};
    for (let month = 0; month < 12; month++) {
        const monthTrades = yearTrades.filter(trade => {
            const tradeDate = new Date(trade.date);
            return tradeDate.getMonth() === month;
        });

        const monthPnl = monthTrades.reduce((sum, t) => sum + t.pnl, 0);
        monthlyData[month] = {
            trades: monthTrades.length,
            pnl: monthPnl,
            wins: monthTrades.filter(t => t.pnl > 0).length,
            losses: monthTrades.filter(t => t.pnl < 0).length
        };
    }

    // Find best and worst months
    const monthsWithTrades = Object.entries(monthlyData).filter(([_, data]) => data.trades > 0);
    let bestMonth = { month: -1, pnl: -Infinity };
    let worstMonth = { month: -1, pnl: Infinity };

    monthsWithTrades.forEach(([month, data]) => {
        if (data.pnl > bestMonth.pnl) {
            bestMonth = { month: parseInt(month), pnl: data.pnl };
        }
        if (data.pnl < worstMonth.pnl) {
            worstMonth = { month: parseInt(month), pnl: data.pnl };
        }
    });

    // Find best strategy
    const strategyStats = {};
    yearTrades.forEach(trade => {
        const strategy = trade.tags || 'Untagged';
        if (!strategyStats[strategy]) {
            strategyStats[strategy] = { wins: 0, total: 0, pnl: 0 };
        }
        strategyStats[strategy].total++;
        strategyStats[strategy].pnl += trade.pnl;
        if (trade.pnl > 0) strategyStats[strategy].wins++;
    });

    let bestStrategy = { name: 'N/A', winRate: 0, pnl: 0, trades: 0 };
    Object.keys(strategyStats).forEach(strategy => {
        const stats = strategyStats[strategy];
        const winRate = (stats.wins / stats.total) * 100;
        if (stats.pnl > bestStrategy.pnl) {
            bestStrategy = {
                name: strategy,
                winRate: winRate,
                pnl: stats.pnl,
                trades: stats.total
            };
        }
    });

    return {
        total: yearTrades.length,
        wins: wins.length,
        losses: losses.length,
        winRate,
        totalPnl,
        totalWins,
        totalLosses,
        avgPnl,
        profitFactor,
        monthlyData,
        bestMonth,
        worstMonth,
        bestStrategy
    };
}

function updateAnnualStatsCards(stats) {
    const symbol = getCurrencySymbol();
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    // 1. Total Wins
    const winsEl = document.getElementById('annual-total-wins');
    if (winsEl) {
        const totalWinsAmt = stats.totalWins || 0;
        winsEl.textContent = `${symbol}${totalWinsAmt.toFixed(2)}`;
    }
    const winsCountEl = document.getElementById('annual-total-wins-count');
    if (winsCountEl) winsCountEl.textContent = `${stats.wins} winning trade${stats.wins !== 1 ? 's' : ''}`;

    // 2. Total P/L
    const pnlElement = document.getElementById('annual-pnl');
    if (pnlElement) {
        pnlElement.textContent = `${stats.totalPnl >= 0 ? '' : '-'}${symbol}${Math.abs(stats.totalPnl).toFixed(2)}`;
        pnlElement.className = 'stat-value ' + (stats.totalPnl >= 0 ? 'positive' : 'negative');
    }
    const changeElement = document.getElementById('annual-pnl-change');
    if (changeElement) changeElement.textContent = stats.totalPnl >= 0 ? '↑ Profitable Year' : '↓ Loss Year';

    // 3. Total Losses
    const lossesEl = document.getElementById('annual-total-losses');
    if (lossesEl) {
        const totalLossesAmt = stats.totalLosses || 0;
        lossesEl.textContent = `-${symbol}${Math.abs(totalLossesAmt).toFixed(2)}`;
    }
    const lossesCountEl = document.getElementById('annual-total-losses-count');
    if (lossesCountEl) lossesCountEl.textContent = `${stats.losses} losing trade${stats.losses !== 1 ? 's' : ''}`;

    // 4. Win Rate
    const wrEl = document.getElementById('annual-winrate');
    if (wrEl) wrEl.textContent = `${stats.winRate.toFixed(1)}%`;
    const wrDetailEl = document.getElementById('annual-winrate-detail');
    if (wrDetailEl) wrDetailEl.textContent = `${stats.wins} wins / ${stats.losses} losses`;

    // 5. Total Trades
    const totalEl = document.getElementById('annual-total');
    if (totalEl) totalEl.textContent = stats.total;
    const totalDetailEl = document.getElementById('annual-total-detail');
    if (totalDetailEl) totalDetailEl.textContent = `trade${stats.total !== 1 ? 's' : ''} this year`;

    // 6. Best Month
    if (stats.bestMonth && stats.bestMonth.month >= 0) {
        const bmEl = document.getElementById('annual-best-month');
        if (bmEl) bmEl.textContent = monthNames[stats.bestMonth.month];
        const bmPnlEl = document.getElementById('annual-best-month-pnl');
        if (bmPnlEl) bmPnlEl.textContent = `${symbol}${stats.bestMonth.pnl.toFixed(2)}`;
    } else {
        const bmEl = document.getElementById('annual-best-month');
        if (bmEl) bmEl.textContent = '--';
        const bmPnlEl = document.getElementById('annual-best-month-pnl');
        if (bmPnlEl) bmPnlEl.textContent = '$0.00';
    }

    // 7. Worst Month
    if (stats.worstMonth && stats.worstMonth.month >= 0) {
        const wmEl = document.getElementById('annual-worst-month');
        if (wmEl) wmEl.textContent = monthNames[stats.worstMonth.month];
        const wmPnlEl = document.getElementById('annual-worst-month-pnl');
        if (wmPnlEl) wmPnlEl.textContent = `${stats.worstMonth.pnl < 0 ? '-' : ''}${symbol}${Math.abs(stats.worstMonth.pnl).toFixed(2)}`;
    } else {
        const wmEl = document.getElementById('annual-worst-month');
        if (wmEl) wmEl.textContent = '--';
        const wmPnlEl = document.getElementById('annual-worst-month-pnl');
        if (wmPnlEl) wmPnlEl.textContent = '$0.00';
    }

    // 8. Best Strategy
    const bsEl = document.getElementById('annual-best-strategy');
    if (bsEl) bsEl.textContent = stats.bestStrategy.name || 'N/A';
    const bsDetailEl = document.getElementById('annual-best-strategy-detail');
    if (bsDetailEl) bsDetailEl.textContent =
        stats.bestStrategy.winRate ? `${stats.bestStrategy.winRate.toFixed(0)}% WR · ${stats.bestStrategy.trades} trades` : '';
}

function resetAnnualReport() {
    const safe = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

    safe('annual-total-wins', '$0.00');
    safe('annual-total-wins-count', '0 winning trades');
    safe('annual-pnl', '$0.00');
    safe('annual-pnl-change', '--');
    safe('annual-total-losses', '$0.00');
    safe('annual-total-losses-count', '0 losing trades');
    safe('annual-winrate', '0%');
    safe('annual-winrate-detail', '0 wins / 0 losses');
    safe('annual-total', '0');
    safe('annual-total-detail', 'trades this year');
    safe('annual-best-month', '--');
    safe('annual-best-month-pnl', '$0.00');
    safe('annual-worst-month', '--');
    safe('annual-worst-month-pnl', '$0.00');
    safe('annual-best-strategy', 'N/A');
    safe('annual-best-strategy-detail', '');

    const cal = document.getElementById('annual-calendar');
    if (cal) cal.innerHTML = '<p style="text-align: center; color: var(--text-secondary);">No trades for this year</p>';

    if (annualCharts.monthly) annualCharts.monthly.destroy();
    if (annualCharts.cumulative) annualCharts.cumulative.destroy();
}

function renderAnnualCalendar(monthlyData) {
    const calendar = document.getElementById('annual-calendar');
    const symbol = getCurrencySymbol();
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'];

    let html = '';

    for (let month = 0; month < 12; month++) {
        const data = monthlyData[month];
        const pnlClass = data.pnl >= 0 ? 'positive' : 'negative';
        const cardClass = data.trades > 0 ? (data.pnl >= 0 ? 'profit' : 'loss') : 'no-trades';
        const clickable = data.trades > 0 ? `onclick="navigateToAnnualMonth(${month})"` : '';

        html += `
            <div class="annual-month-card ${cardClass}" ${clickable}>
                <div class="annual-month-name">${monthNames[month]}</div>
                <div class="annual-month-trades">${data.trades} trade${data.trades !== 1 ? 's' : ''}</div>
                ${data.trades > 0 ? `<div class="annual-month-pnl ${pnlClass}">${symbol}${data.pnl.toFixed(2)}</div>` : '<div class="annual-month-pnl">--</div>'}
            </div>
        `;
    }

    calendar.innerHTML = html;
}

function navigateToAnnualMonth(month) {
    // Set the calendar to this month
    currentCalendarDate = new Date(currentAnnualYear, month, 1);

    // Navigate to analytics page
    navigateToPage('analytics');

    // Update analytics and calendar
    setTimeout(() => {
        renderCalendar();
        updateAnalytics();
    }, 100);
}

function updateAnnualCharts(stats) {
    const symbol = getCurrencySymbol();
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    // Monthly P/L Chart
    const monthlyCtx = document.getElementById('annual-monthly-chart');
    if (monthlyCtx) {
        if (annualCharts.monthly) annualCharts.monthly.destroy();

        const monthlyPnls = Object.values(stats.monthlyData).map(d => d.pnl);
        const colors = monthlyPnls.map(p => p >= 0 ? '#10B981' : '#EF4444');

        annualCharts.monthly = new Chart(monthlyCtx, {
            type: 'bar',
            data: {
                labels: monthNames,
                datasets: [{
                    label: `P/L (${symbol})`,
                    data: monthlyPnls,
                    backgroundColor: colors
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: { color: 'rgba(0, 0, 0, 0.05)' }
                    },
                    x: {
                        grid: { display: false }
                    }
                }
            }
        });
    }

    // Cumulative Performance Chart
    const cumulativeCtx = document.getElementById('annual-cumulative-chart');
    if (cumulativeCtx) {
        if (annualCharts.cumulative) annualCharts.cumulative.destroy();

        let cumulative = 0;
        const cumulativeData = Object.values(stats.monthlyData).map(d => {
            cumulative += d.pnl;
            return cumulative;
        });

        annualCharts.cumulative = new Chart(cumulativeCtx, {
            type: 'line',
            data: {
                labels: monthNames,
                datasets: [{
                    label: `Cumulative P/L (${symbol})`,
                    data: cumulativeData,
                    borderColor: '#3B82F6',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: { color: 'rgba(0, 0, 0, 0.05)' }
                    },
                    x: {
                        grid: { display: false }
                    }
                }
            }
        });
    }
}

async function exportAnnualPDF() {
    const yearTrades = trades.filter(trade => {
        const tradeDate = new Date(trade.date);
        return tradeDate.getFullYear() === currentAnnualYear;
    });

    if (yearTrades.length === 0) {
        showNotification('No trades for this year', 'warning');
        return;
    }

    showNotification('Preparing PDF...', 'info');
    await window._loadJsPDF();

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const stats = calculateAnnualStats(yearTrades);
    const symbol = getCurrencySymbol();

    // Title
    doc.setFontSize(20);
    doc.text(`Annual Trading Review ${currentAnnualYear}`, 20, 20);

    // Date
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, 20, 30);

    // Statistics
    doc.setFontSize(14);
    doc.text('Annual Performance Summary', 20, 45);

    doc.setFontSize(10);
    let y = 55;
    const lineHeight = 7;

    doc.text(`Total Trades: ${stats.total}`, 20, y);
    y += lineHeight;
    doc.text(`Win Rate: ${stats.winRate.toFixed(1)}% (${stats.wins} wins, ${stats.losses} losses)`, 20, y);
    y += lineHeight;
    doc.text(`Total P/L: ${symbol}${stats.totalPnl.toFixed(2)}`, 20, y);
    y += lineHeight;
    doc.text(`Average P/L: ${symbol}${stats.avgPnl.toFixed(2)}`, 20, y);
    y += lineHeight;
    doc.text(`Profit Factor: ${stats.profitFactor.toFixed(2)}`, 20, y);
    y += lineHeight;
    doc.text(`Best Strategy: ${stats.bestStrategy.name}`, 20, y);

    doc.save(`annual-review-${currentAnnualYear}.pdf`);
    showNotification('Annual PDF review exported successfully!', 'success');
}

function exportAnnualCSV() {
    const yearTrades = trades.filter(trade => {
        const tradeDate = new Date(trade.date);
        return tradeDate.getFullYear() === currentAnnualYear;
    });

    if (yearTrades.length === 0) {
        showNotification('No trades for this year', 'warning');
        return;
    }

    const headers = ['Date', 'Symbol', 'Direction', 'Entry', 'Exit', 'Entry Time', 'Exit Time', 'Lot Size', 'Positions', 'P/L', 'Tags', 'Notes'];
    const rows = yearTrades.map(t => [
        t.date,
        t.symbol,
        t.direction,
        t.entry,
        t.exit,
        t.entryTime || '',
        t.exitTime || '',
        t.size,
        t.positions || 1,
        t.pnl.toFixed(2),
        t.tags || '',
        t.notes || ''
    ]);

    let csv = headers.join(',') + '\n';
    rows.forEach(row => {
        csv += row.map(cell => `"${cell}"`).join(',') + '\n';
    });

    downloadFile(csv, `annual-trades-${currentAnnualYear}.csv`, 'text/csv');
    showNotification('Year CSV exported successfully!', 'success');
}

// Note: initializeAnnualReport and initializeDiary are called via requestIdleCallback
// in the main DOMContentLoaded handler above — no duplicate call needed here.

// Diary Functions
let diaryEntries = {};
let currentDiaryDate = new Date();
let selectedDiaryDate = null;

async function initializeDiary() {
    try {
        const response = await fetch('api/get_diary.php');
        const result = await response.json();
        if (result.success) {
            diaryEntries = result.entries;
        }
    } catch (error) {
        const saved = localStorage.getItem('sparkjournal_diary');
        if (saved) diaryEntries = JSON.parse(saved);
    }

    // Initialize diary year selector
    const yearSelect = document.getElementById('diary-year-select');
    const currentYear = new Date().getFullYear();

    for (let year = 2020; year <= currentYear + 5; year++) {
        const option = document.createElement('option');
        option.value = year;
        option.textContent = year;
        if (year === currentYear) option.selected = true;
        yearSelect.appendChild(option);
    }
}

function renderDiaryCalendar() {
    const year = currentDiaryDate.getFullYear();
    const month = currentDiaryDate.getMonth();

    // Update title
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'];
    document.getElementById('diary-month-year').textContent = `${monthNames[month]} ${year}`;

    // Update date picker
    document.getElementById('diary-month-select').value = month;
    document.getElementById('diary-year-select').value = year;

    const grid = document.getElementById('diary-calendar-grid');
    let firstDay = new Date(year, month, 1).getDay();
    // Adjust for Monday start (0 = Sunday, so we need to shift)
    firstDay = firstDay === 0 ? 6 : firstDay - 1;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = new Date();

    let html = '';

    // Add day headers (Monday to Sunday)
    const dayHeaders = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    dayHeaders.forEach(day => {
        html += `<div class="diary-day-header">${day}</div>`;
    });

    // Add empty cells for days before the first day of the month
    for (let i = 0; i < firstDay; i++) {
        html += '<div class="diary-day empty"></div>';
    }

    // Add days of the month
    for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const isToday = today.getDate() === day && today.getMonth() === month && today.getFullYear() === year;
        const hasEntry = diaryEntries[dateStr] && diaryEntries[dateStr].text.trim() !== '';

        const classes = ['diary-day'];
        if (isToday) classes.push('today');
        if (hasEntry) classes.push('has-entry');

        html += `
            <div class="${classes.join(' ')}" onclick="openDiaryEntry('${dateStr}')">
                <div class="diary-day-number">${day}</div>
            </div>
        `;
    }

    grid.innerHTML = html;
}

function openDiaryEntry(dateStr) {
    selectedDiaryDate = dateStr;
    const date = new Date(dateStr + 'T00:00:00');
    const formattedDate = date.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });

    document.getElementById('diary-entry-date').textContent = formattedDate;
    document.getElementById('diary-entry-section').style.display = 'block';

    // Load existing entry if it exists
    const entry = diaryEntries[dateStr];
    if (entry) {
        document.getElementById('diary-entry-text').value = entry.text;
        document.getElementById('delete-diary-btn').style.display = 'flex';

        // Show metadata
        const created = new Date(entry.created).toLocaleString();
        const updated = entry.updated ? new Date(entry.updated).toLocaleString() : null;
        document.getElementById('diary-entry-meta').textContent =
            `Created: ${created}${updated ? ` • Last updated: ${updated}` : ''}`;
    } else {
        document.getElementById('diary-entry-text').value = '';
        document.getElementById('delete-diary-btn').style.display = 'none';
        document.getElementById('diary-entry-meta').textContent = '';
    }

    // Scroll to entry section
    document.getElementById('diary-entry-section').scrollIntoView({ behavior: 'smooth' });
}

function closeDiaryEntry() {
    document.getElementById('diary-entry-section').style.display = 'none';
    selectedDiaryDate = null;
}

async function saveDiaryEntry() {
    if (!selectedDiaryDate) return;

    const text = document.getElementById('diary-entry-text').value;

    if (text.trim() === '') {
        showNotification('Please write something before saving', 'warning');
        return;
    }

    const now = new Date().toISOString();

    if (diaryEntries[selectedDiaryDate]) {
        // Update existing entry
        diaryEntries[selectedDiaryDate].text = text;
        diaryEntries[selectedDiaryDate].updated = now;
    } else {
        // Create new entry
        diaryEntries[selectedDiaryDate] = {
            text: text,
            created: now,
            updated: null
        };
    }

    // Update cloud storage
    try {
        const response = await fetch('api/save_diary.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                date: selectedDiaryDate,
                text: text
            })
        });
        const result = await response.json();

        if (result.success) {
            // Update calendar to show the entry indicator
            renderDiaryCalendar();
            showNotification('Diary entry synced to cloud!', 'success');
        }
    } catch (error) {
        console.error('Diary sync error:', error);
    }

    // Update metadata display
    const created = new Date(diaryEntries[selectedDiaryDate].created).toLocaleString();
    const updated = diaryEntries[selectedDiaryDate].updated ?
        new Date(diaryEntries[selectedDiaryDate].updated).toLocaleString() : null;
    document.getElementById('diary-entry-meta').textContent =
        `Created: ${created}${updated ? ` • Last updated: ${updated}` : ''}`;

    document.getElementById('delete-diary-btn').style.display = 'flex';
}

async function deleteDiaryEntry() {
    if (!selectedDiaryDate) return;

    if (!confirm('Are you sure you want to delete this diary entry? This action cannot be undone.')) {
        return;
    }

    delete diaryEntries[selectedDiaryDate];

    try {
        await fetch('api/delete_diary.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ date: selectedDiaryDate })
        });
    } catch (error) {
        console.error('Delete diary error:', error);
    }

    renderDiaryCalendar();
    closeDiaryEntry();

    showNotification('Diary entry deleted', 'success');
}

function changeDiaryMonth(delta) {
    currentDiaryDate.setMonth(currentDiaryDate.getMonth() + delta);
    renderDiaryCalendar();
}

function goToDiaryToday() {
    currentDiaryDate = new Date();
    renderDiaryCalendar();
}

function toggleDiaryDatePicker(e) {
    if (e) e.stopPropagation();
    const dropdown = document.getElementById('diary-date-picker-dropdown');
    const isHidden = dropdown.style.display === 'none';
    dropdown.style.display = isHidden ? 'block' : 'none';

    // Update selectors to current diary date
    if (isHidden) {
        const year = currentDiaryDate.getFullYear();
        const month = currentDiaryDate.getMonth();
        document.getElementById('diary-year-select').value = year;
        document.getElementById('diary-month-select').value = month;
    }
}

function updateDiaryCalendarFromPicker() {
    const year = parseInt(document.getElementById('diary-year-select').value);
    const month = parseInt(document.getElementById('diary-month-select').value);

    currentDiaryDate = new Date(year, month, 1);
    renderDiaryCalendar();

    document.getElementById('diary-date-picker-dropdown').style.display = 'none';
}

// ==========================================
// IMPACT NEWS & SIGNALS LOGIC
// ==========================================

let newsData = [];
let newsFilter = 'all';
let newsRefreshInterval = null;

const supportedPairs = [
    'XAUUSD', 'XAGUSD', 'BTCUSD', 'ETHUSD', 'USDJPY', 'JPYUSD', 'US30', 'GBPUSD', 'GBPJPY',
    'EURUSD', 'EURJPY', 'AUDUSD', 'USDCAD', 'NAS100', 'DAX40', 'USDCHF'
];

/**
 * Initialize News Feed
 */
function initializeNews() {
    fetchNews();
    // Refresh news every 5 minutes
    if (newsRefreshInterval) clearInterval(newsRefreshInterval);
    newsRefreshInterval = setInterval(fetchNews, 5 * 60 * 1000);
}

/**
 * Fetch News from real-time source or fallback to high-quality simulation
 */
async function fetchNews() {
    try {
        // Attempt to fetch from a known public Forex Factory JSON feed (via fair economy)
        // Note: In a real browser, this might hit CORS. If it fails, we use our robust simulator.
        const response = await fetch('https://nfs.faireconomy.media/ff_calendar_thisweek.json');
        if (!response.ok) throw new Error('API unreachable');

        const data = await response.json();
        processNewsData(data);
    } catch (error) {
        console.warn('Real-time news fetch failed, using high-impact simulated feed:', error.message);
        generateSimulatedNews();
    }
}

/**
 * Process raw news data and add prediction logic
 */
function processNewsData(data) {
    // Filter for High/Medium impact events
    newsData = data
        .filter(item => item.impact === 'High' || item.impact === 'Medium' ||
            (item.title.includes('CPI') || item.title.includes('NFP') || item.title.includes('Speech')))
        .map(item => {
            const newsTime = new Date(item.date);
            const now = new Date();
            const timeDiffMin = (newsTime - now) / (60 * 1000);

            // Assign default selected pair based on country
            let defaultPair = 'XAUUSD';
            if (item.country === 'EUR') defaultPair = 'EURUSD';
            if (item.country === 'GBP') defaultPair = 'GBPUSD';
            if (item.country === 'JPY') defaultPair = 'USDJPY';
            if (item.country === 'AUD') defaultPair = 'AUDUSD';
            if (item.country === 'CAD') defaultPair = 'USDCAD';

            return {
                id: item.id || Math.random().toString(36).substr(2, 9),
                title: item.title,
                country: item.country,
                impact: item.impact,
                time: newsTime,
                forecast: item.forecast || '--',
                previous: item.previous || '--',
                actual: item.actual || '--',
                prediction: calculatePrediction(item, timeDiffMin),
                timeUntil: timeDiffMin,
                selectedPair: defaultPair
            };
        });

    updateNewsUI();
}

/**
 * Robust News Simulator for demonstration/fallback
 * Guarantees the user sees the "30min before" and "Real-time override" features
 */
function generateSimulatedNews() {
    const now = new Date();

    const mockEvents = [
        {
            title: 'USD Initial Jobless Claims',
            country: 'USD',
            impact: 'High',
            time: new Date('2026-02-26T13:30:00Z'),
            forecast: '217K',
            previous: '206K',
            actual: '212K'
        },
        {
            title: 'Fed Member Bowman Speech',
            country: 'USD',
            impact: 'High',
            time: new Date('2026-02-26T18:00:00Z'),
            forecast: 'Neutral',
            previous: 'Hawkish'
        },
        {
            title: 'USD Core CPI m/m (Inflation)',
            country: 'USD',
            impact: 'High',
            time: new Date('2026-02-27T13:30:00Z'),
            forecast: '0.3%',
            previous: '0.2%'
        },
        {
            title: 'EUR Consumer Price Index (YoY)',
            country: 'EUR',
            impact: 'High',
            time: new Date('2026-02-27T10:00:00Z'),
            forecast: '2.4%',
            previous: '2.6%'
        }
    ];

    newsData = mockEvents.map(event => {
        const timeDiffMin = (event.time - now) / (60 * 1000);

        return {
            id: 'real-' + event.title.replace(/\s/g, '-'),
            title: event.title,
            country: event.country,
            impact: event.impact,
            time: event.time,
            forecast: event.forecast,
            previous: event.previous,
            actual: event.actual || '--',
            prediction: calculatePrediction(event, timeDiffMin),
            timeUntil: timeDiffMin
        };
    });

    updateNewsUI();
}

/**
 * Core Prediction Logic
 * 1. Activates 30 mins before the event.
 * 2. Compares Forecast vs Previous.
 * 3. Overrides based on real-time "Actual" if it arrives early.
 */
function calculatePrediction(item, timeUntil) {
    // Prediction only active within 30 mins of event (or if it just happened)
    if (timeUntil > 30) return { signal: 'Neutral', reason: 'Waiting for 30m window' };

    // If event has passed and we have actual data, that's the "Current" reality
    if (timeUntil < 0 && item.actual !== '--') {
        return handleActualData(item);
    }

    // High Impact Prediction Logic (NFP, CPI)
    const title = item.title.toUpperCase();
    const forecast = parseFloat(item.forecast);
    const previous = parseFloat(item.previous);

    if (isNaN(forecast) || isNaN(previous)) {
        return { signal: 'Neutral', reason: 'Dynamic Sentiment' };
    }

    // Logic: Stronger Growth/Inflation = Bullish for Currency
    if (title.includes('CPI') || title.includes('NFP') || title.includes('GDP') || title.includes('SALES')) {
        if (forecast > previous) {
            return { signal: 'Buy', reason: `Bullish: Forecast (${item.forecast}) > Previous (${item.previous})` };
        } else if (forecast < previous) {
            return { signal: 'Sell', reason: `Bearish: Forecast (${item.forecast}) < Previous (${item.previous})` };
        }
    }

    // Logic: Jobless Claims (Lower is Bullish)
    if (title.includes('CLAIMS') || title.includes('UNEMPLOYMENT')) {
        if (forecast < previous) {
            return { signal: 'Buy', reason: `Bullish: Forecast (${item.forecast}) < Previous (${item.previous})` };
        } else if (forecast > previous) {
            return { signal: 'Sell', reason: `Bearish: Forecast (${item.forecast}) > Previous (${item.previous})` };
        }
    }

    // Interest Rate Logic
    if (title.includes('RATE')) {
        if (forecast > previous) return { signal: 'Buy', reason: 'Rate Hike Forecast' };
        if (forecast < previous) return { signal: 'Sell', reason: 'Rate Cut Forecast' };
    }

    return { signal: 'Neutral', strength: 'Neutral', reason: 'Market Awaiting Volatility' };
}

function handleActualData(item) {
    const title = item.title.toUpperCase();
    const actual = parseFloat(item.actual);
    const forecast = parseFloat(item.forecast);

    if (isNaN(actual) || isNaN(forecast)) {
        return { signal: 'Neutral', strength: 'Neutral', reason: 'Dynamic Sentiment' };
    }

    // Typical rule for Jobs/Inflation/GDP
    if (title.includes('CPI') || title.includes('NFP') || title.includes('GDP') || title.includes('SALES')) {
        if (actual > forecast) {
            return { signal: 'Buy', strength: 'Strong', reason: `Stronger than Forecast: ${item.actual} vs ${item.forecast} (Bullish for ${item.country})` };
        } else if (actual < forecast) {
            return { signal: 'Sell', strength: 'Weak', reason: `Weaker than Forecast: ${item.actual} vs ${item.forecast} (Bearish for ${item.country})` };
        }
    }

    if (title.includes('CLAIMS') || title.includes('UNEMPLOYMENT')) {
        if (actual < forecast) {
            return { signal: 'Buy', strength: 'Strong', reason: `Stronger than Forecast: ${item.actual} vs ${item.forecast} (Bullish for ${item.country})` };
        } else if (actual > forecast) {
            return { signal: 'Sell', strength: 'Weak', reason: `Weaker than Forecast: ${item.actual} vs ${item.forecast} (Bearish for ${item.country})` };
        }
    }

    return { signal: 'Neutral', strength: 'Neutral', reason: 'Consolidating...' };
}

/**
 * BI Decision Support: Get direction for a specific pair
 */
function getPairSignal(newsCurrency, newsStrength, pair) {
    if (newsStrength === 'Neutral' || !newsStrength) return 'Neutral';

    // Index & Stocks have global sentiment
    if (['US30', 'NAS100', 'DAX40'].includes(pair)) {
        // High Impact Strength = Bullish for Equities usually
        return newsStrength === 'Strong' ? 'Buy' : 'Sell';
    }

    // Commodity specific (USD News)
    if (newsCurrency === 'USD') {
        if (pair === 'XAUUSD' || pair === 'XAGUSD' || pair === 'BTCUSD' || pair === 'ETHUSD') {
            // USD Stronger -> Precious Metals / Crypto Sell
            return newsStrength === 'Strong' ? 'Sell' : 'Buy';
        }
    }

    const base = pair.substring(0, 3).toUpperCase();
    const quote = pair.substring(3).toUpperCase();

    if (base === newsCurrency) {
        // Base is the news currency (e.g., USD and USDJPY)
        return newsStrength === 'Strong' ? 'Buy' : 'Sell';
    } else if (quote === newsCurrency) {
        // Quote is the news currency (e.g., USD and EURUSD)
        return newsStrength === 'Strong' ? 'Sell' : 'Buy';
    }

    return 'Neutral';
}

function updateCardPair(newsId, newPair) {
    const news = newsData.find(n => n.id == newsId);
    if (!news) return;

    news.selectedPair = newPair;
    updateNewsUI(); // Re-render to show updated signal
}

function handleActualData(item) {
    const actual = parseFloat(item.actual);
    const forecast = parseFloat(item.forecast);
    const title = item.title.toUpperCase();

    if (isNaN(actual) || isNaN(forecast)) return { signal: 'Neutral', reason: 'Result as Expected' };

    // For Claims/Unemployment, LOWER is BETTER for currency
    if (title.includes('CLAIMS') || title.includes('UNEMPLOYMENT')) {
        if (actual < forecast) return { signal: 'Buy', reason: `Actual (${item.actual}) < Forecast (${item.forecast}) - Stronger USD` };
        if (actual > forecast) return { signal: 'Sell', reason: `Actual (${item.actual}) > Forecast (${item.forecast}) - Weaker USD` };
    } else {
        // For Growth/Inflation, HIGHER is BETTER for currency
        if (actual > forecast) return { signal: 'Buy', reason: `Actual (${item.actual}) > Forecast (${item.forecast}) - Stronger Currency` };
        if (actual < forecast) return { signal: 'Sell', reason: `Actual (${item.actual}) < Forecast (${item.forecast}) - Weaker Currency` };
    }
    return { signal: 'Neutral', reason: 'Result as Expected' };
}

/**
 * Filter News by impact or timing
 */
function filterNews(filter) {
    newsFilter = filter;

    // Update active filter chip UI
    document.querySelectorAll('.filter-chip').forEach(chip => {
        chip.classList.remove('active');
    });
    document.getElementById(`news-filter-${filter}`).classList.add('active');

    updateNewsUI();
}

/**
 * Render news cards to the container
 */
function updateNewsUI() {
    const container = document.getElementById('news-container');
    const nextNewsName = document.getElementById('next-news-name');
    const nextNewsTimer = document.getElementById('next-news-timer');
    const signalCountEl = document.getElementById('active-signals-count');

    if (!container) return;

    let filtered = [...newsData];
    if (newsFilter === 'high') filtered = filtered.filter(n => n.impact === 'High');
    if (newsFilter === 'upcoming') filtered = filtered.filter(n => n.timeUntil > 0 && n.timeUntil <= 30);

    // Sort by time
    filtered.sort((a, b) => a.time - b.time);

    // Update Top Stats
    const nextHigh = filtered.find(n => n.impact === 'High' && n.timeUntil > 0);
    if (nextHigh) {
        nextNewsName.textContent = nextHigh.title;
        updateTimer(nextHigh.time, nextNewsTimer);
    } else {
        nextNewsName.textContent = 'No upcoming High Impact';
        nextNewsTimer.textContent = '00:00:00';
    }

    const activeSignals = filtered.filter(n => n.prediction.signal !== 'Neutral').length;
    signalCountEl.textContent = activeSignals;

    // Render Cards
    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="empty-state" style="grid-column: 1 / -1; padding: 4rem; text-align: center;">
                <h3>No events found for this filter.</h3>
                <p style="color: var(--text-secondary);">Check back later for more signals.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = filtered.map(news => {
        const impactClass = news.impact.toLowerCase();
        const newsStrength = news.prediction.strength || news.prediction.signal; // Fallback
        const pairSignal = getPairSignal(news.country, newsStrength, news.selectedPair);
        const predClass = `prediction-${pairSignal.toLowerCase()}`;

        const timeStr = news.time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const dateStr = news.time.toLocaleDateString([], { month: 'short', day: 'numeric' });

        return `
            <div class="news-card ${news.impact === 'High' ? 'high-impact' : ''}">
                <div class="news-card-header" style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 1rem;">
                    <div>
                        <span class="news-impact-tag impact-${impactClass}">${news.impact}</span>
                        <h3 style="margin-top: 0.5rem; margin-bottom: 0;">${news.title}</h3>
                    </div>
                    <div class="pair-selector-container">
                        <label style="font-size: 0.65rem; display: block; margin-bottom: 2px; color: var(--text-tertiary);">Analyzing Pair</label>
                        <select onchange="updateCardPair('${news.id}', this.value)" style="background: var(--bg-primary); border: 1px solid var(--border-color); color: var(--text-primary); border-radius: 4px; padding: 2px 4px; font-size: 0.8rem; outline: none; cursor: pointer;">
                            ${supportedPairs.map(p => `
                                <option value="${p}" ${p === news.selectedPair ? 'selected' : ''}>${p}</option>
                            `).join('')}
                        </select>
                    </div>
                </div>
                
                <div class="news-meta">
                    <span class="news-currency">${news.country}</span>
                    <span class="news-time">${dateStr} @ ${timeStr}</span>
                </div>

                <div class="news-values">
                    <div class="value-item">
                        <span class="value-label">Previous</span>
                        <span class="value-val">${news.previous}</span>
                    </div>
                    <div class="value-item">
                        <span class="value-label">Forecast</span>
                        <span class="value-val">${news.forecast}</span>
                    </div>
                    <div class="value-item">
                        <span class="value-label">Actual</span>
                        <span class="value-val" style="${news.actual !== '--' ? 'color: var(--primary); font-weight: 800;' : ''}">${news.actual}</span>
                    </div>
                </div>

                <div class="prediction-box ${predClass}">
                    <div class="prediction-header">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                            <path d="M12 2v20M17 5l-5-3-5 3M17 19l-5 3-5-3" />
                        </svg>
                        <span>${news.selectedPair} Signal:</span>
                    </div>
                    <div class="prediction-signal">${pairSignal}</div>
                </div>
                <div style="font-size: 0.75rem; color: var(--text-tertiary); margin-top: 0.5rem; text-align: right;">
                    ${news.prediction.reason}
                </div>
            </div>
        `;
    }).join('');
}

function updateTimer(targetTime, element) {
    const now = new Date();
    const diff = targetTime - now;

    if (diff <= 0) {
        element.textContent = '00:00:00';
        return;
    }

    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);

    element.textContent = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

// Start auto-update for signals and timers
setInterval(() => {
    // Only update UI if we are on the news page
    const newsPage = document.getElementById('page-impact-news');
    if (newsPage && newsPage.classList.contains('active')) {
        // Recalculate time-based predictions
        newsData.forEach(item => {
            const now = new Date();
            item.timeUntil = (item.time - now) / (60 * 1000);
            item.prediction = calculatePrediction(item, item.timeUntil);
        });
        updateNewsUI();
    }
}, 1000);

/* =========================================
   Captured Diary Feature
   ========================================= */

let capturedDiaryEntries = [];
let cdSelectedFile = null;

// Initialize when navigating to page
function initializeCapturedDiary() {
    loadCapturedDiary();
}

async function loadCapturedDiary() {
    try {
        const response = await fetch('api/get_captured_diary.php');
        const result = await response.json();
        if (result.success) {
            capturedDiaryEntries = result.entries;
            renderCapturedDiary();
        } else {
            console.error('Failed to load captured diary:', result.message);
        }
    } catch (error) {
        console.error('Network error loading captured diary:', error);
    }
}

// Ensure load occurs when navigating to these pages
const originalNavigateToPage = navigateToPage;
window.navigateToPage = function(page) {
    originalNavigateToPage(page);
    if (page === 'captured-diary' || page === 'favorites') {
        loadCapturedDiary();
    }
};

// Modal Logic
function openUploadModal() {
    document.getElementById('upload-modal-overlay').classList.add('active');
    resetUploadForm();
}

function closeUploadModal() {
    document.getElementById('upload-modal-overlay').classList.remove('active');
}

// Drag and Drop Logic
const uploadZone = document.getElementById('upload-zone');
if (uploadZone) {
    uploadZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadZone.classList.add('dragover');
    });
    uploadZone.addEventListener('dragleave', () => {
        uploadZone.classList.remove('dragover');
    });
    uploadZone.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadZone.classList.remove('dragover');
        if (e.dataTransfer.files.length) {
            handleFile(e.dataTransfer.files[0]);
        }
    });
}

function handleFileSelect(event) {
    if (event.target.files.length) {
        handleFile(event.target.files[0]);
    }
}

function handleFile(file) {
    // Validate file type
    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
        showNotification('Invalid file type. Please use JPG, PNG, or WEBP.', 'error');
        return;
    }
    // Validate size (10MB)
    if (file.size > 10 * 1024 * 1024) {
        showNotification('File exceeds 10MB limit.', 'error');
        return;
    }

    cdSelectedFile = file;

    // Show preview
    const reader = new FileReader();
    reader.onload = function(e) {
        document.getElementById('preview-img').src = e.target.result;
        
        // Get image dimensions
        const img = new Image();
        img.onload = function() {
            const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
            document.getElementById('preview-info').innerHTML = `
                <strong>${file.name}</strong><br>
                ${sizeMB} MB &bull; ${this.width} &times; ${this.height} px
            `;
            document.getElementById('upload-prompt').style.display = 'none';
            document.getElementById('upload-preview').style.display = 'block';
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

function removeSelectedFile(e) {
    e.stopPropagation(); // prevent clicking upload zone
    cdSelectedFile = null;
    document.getElementById('screenshot-file').value = '';
    document.getElementById('upload-preview').style.display = 'none';
    document.getElementById('upload-prompt').style.display = 'block';
}



// Form Submission
const uploadForm = document.getElementById('upload-screenshot-form');
if (uploadForm) {
    uploadForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        if (!cdSelectedFile) {
            showNotification('Please select an image first.', 'error');
            return;
        }

        const formData = new FormData();
        formData.append('image', cdSelectedFile);
        formData.append('title', document.getElementById('screenshot-title').value);
        formData.append('caption', document.getElementById('screenshot-caption').value);
        formData.append('category', document.getElementById('screenshot-category').value);

        const submitBtn = document.getElementById('save-screenshot-btn');
        const originalText = submitBtn.textContent;
        submitBtn.textContent = 'Saving...';
        submitBtn.disabled = true;

        try {
            const response = await fetch('api/save_captured_diary.php', {
                method: 'POST',
                body: formData
            });
            const result = await response.json();
            
            if (result.success) {
                showNotification('Screenshot saved successfully!', 'success');
                closeUploadModal();
                loadCapturedDiary(); // Refresh list
            } else {
                showNotification(result.message || 'Failed to save screenshot.', 'error');
            }
        } catch (error) {
            console.error('Error saving screenshot:', error);
            showNotification('Network error saving screenshot.', 'error');
        } finally {
            submitBtn.textContent = originalText;
            submitBtn.disabled = false;
        }
    });
}

function resetUploadForm() {
    if(uploadForm) uploadForm.reset();
    removeSelectedFile({stopPropagation: () => {}});
}

// Render Logic
function filterCapturedDiary() {
    renderCapturedDiary();
}

function renderCapturedDiary() {
    const isFavoritesPage = document.getElementById('page-favorites').classList.contains('active');
    const searchTerm = document.getElementById('captured-diary-search')?.value.toLowerCase() || '';
    const timeFilter = document.getElementById('captured-diary-filter-time')?.value || 'all';
    const categoryFilter = document.getElementById('captured-diary-filter-category')?.value || 'all';

    const gridId = isFavoritesPage ? 'favorites-grid' : 'captured-diary-grid';
    const grid = document.getElementById(gridId);
    if (!grid) return;

    let filtered = capturedDiaryEntries;

    if (isFavoritesPage) {
        filtered = filtered.filter(e => e.is_favorite);
    } else {
        // Search
        if (searchTerm) {
            filtered = filtered.filter(e => 
                (e.title && e.title.toLowerCase().includes(searchTerm)) ||
                (e.caption && e.caption.toLowerCase().includes(searchTerm))
            );
        }
        
        // Category
        if (categoryFilter !== 'all') {
            filtered = filtered.filter(e => e.category === categoryFilter);
        }

        // Time
        if (timeFilter !== 'all') {
            const now = new Date();
            filtered = filtered.filter(e => {
                const itemDate = new Date(e.created_at);
                if (timeFilter === 'today') {
                    return itemDate.toDateString() === now.toDateString();
                } else if (timeFilter === 'week') {
                    const diffTime = Math.abs(now - itemDate);
                    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
                    return diffDays <= 7;
                } else if (timeFilter === 'month') {
                    return itemDate.getMonth() === now.getMonth() && itemDate.getFullYear() === now.getFullYear();
                }
                return true;
            });
        }
    }

    if (filtered.length === 0) {
        grid.innerHTML = `
            <div class="empty-state" style="grid-column: 1 / -1; padding: 4rem; text-align: center;">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin-bottom: 1rem; color: var(--text-tertiary);">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                    <circle cx="8.5" cy="8.5" r="1.5"></circle>
                    <polyline points="21 15 16 10 5 21"></polyline>
                </svg>
                <h3>No screenshots found</h3>
                <p style="color: var(--text-secondary);">Upload a new screenshot to see it here.</p>
            </div>
        `;
        return;
    }

    grid.innerHTML = filtered.map(entry => {
        const dateStr = new Date(entry.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        const isFav = Boolean(Number(entry.is_favorite));
        const favClass = isFav ? 'is-favorite' : '';
        
        return `
            <div class="cd-card" onclick="openViewEntryModal('${entry.id}')">
                <div class="cd-card-image-wrap">
                    <img class="cd-card-image" src="${entry.image_path}" alt="${entry.title}" loading="lazy">
                    <span class="category-badge overlay-badge">${entry.category || 'Other'}</span>
                </div>
                <div class="cd-card-content">
                    <div class="cd-card-title-row">
                        <h4 class="cd-card-title" title="${entry.title}">${entry.title}</h4>
                        <button class="favorite-btn ${favClass}" onclick="toggleFavorite(event, '${entry.id}')" title="${isFav ? 'Remove Favorite' : 'Mark Favorite'}">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="${isFav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
                                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
                            </svg>
                        </button>
                    </div>
                    <p class="cd-card-caption">${entry.caption || 'No caption provided'}</p>
                    <div class="cd-card-meta">
                        <span class="upload-date">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="display: inline-block; vertical-align: middle; margin-right: 4px;">
                                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                                <line x1="16" y1="2" x2="16" y2="6"></line>
                                <line x1="8" y1="2" x2="8" y2="6"></line>
                                <line x1="3" y1="10" x2="21" y2="10"></line>
                            </svg>
                            ${dateStr}
                        </span>
                        <span class="view-details-link">View Entry &rarr;</span>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// View Modal
function openViewEntryModal(id) {
    const entry = capturedDiaryEntries.find(e => e.id == id);
    if (!entry) return;

    document.getElementById('view-entry-title').textContent = entry.title;
    document.getElementById('view-entry-img').src = entry.image_path;
    document.getElementById('view-entry-caption').textContent = entry.caption || '';
    document.getElementById('view-entry-category').textContent = entry.category || 'Other';
    
    const dateStr = new Date(entry.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    document.getElementById('view-entry-date').textContent = dateStr;



    // Set up actions
    const favBtn = document.getElementById('view-entry-favorite-btn');
    favBtn.textContent = entry.is_favorite ? 'Unfavorite' : 'Favorite';
    favBtn.onclick = () => {
        toggleFavorite(null, entry.id);
    };

    const delBtn = document.getElementById('view-entry-delete-btn');
    delBtn.onclick = () => deleteCapturedEntry(entry.id);

    const downBtn = document.getElementById('view-entry-download-btn');
    downBtn.onclick = () => {
        const a = document.createElement('a');
        a.href = entry.image_path;
        const mime = (entry.image_path.match(/^data:image\/([a-z]+)/) || [])[1];
        const baseName = (entry.title || 'screenshot').replace(/[^\w\- ]+/g, '').trim() || 'screenshot';
        a.download = mime ? `${baseName}.${mime === 'jpeg' ? 'jpg' : mime}` : entry.image_path.split('/').pop();
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    };

    document.getElementById('view-entry-modal-overlay').classList.add('active');
}

function closeViewEntryModal() {
    document.getElementById('view-entry-modal-overlay').classList.remove('active');
}

async function toggleFavorite(e, id) {
    if (e) e.stopPropagation();
    
    const entry = capturedDiaryEntries.find(e => e.id == id);
    if (!entry) return;

    const newStatus = entry.is_favorite ? 0 : 1;
    
    try {
        const response = await fetch('api/toggle_favorite_captured_diary.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: id, is_favorite: newStatus })
        });
        const result = await response.json();
        
        if (result.success) {
            entry.is_favorite = newStatus;
            
            // Update UI inside view modal if it's open
            const favBtn = document.getElementById('view-entry-favorite-btn');
            if (favBtn) favBtn.textContent = newStatus ? 'Unfavorite' : 'Favorite';
            
            renderCapturedDiary();
        } else {
            showNotification(result.message || 'Failed to toggle favorite', 'error');
        }
    } catch (error) {
        console.error('Error toggling favorite:', error);
        showNotification('Network error', 'error');
    }
}

async function deleteCapturedEntry(id) {
    if (!confirm('Are you sure you want to delete this screenshot?')) return;
    
    try {
        const response = await fetch('api/delete_captured_diary.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: id })
        });
        const result = await response.json();
        
        if (result.success) {
            capturedDiaryEntries = capturedDiaryEntries.filter(e => e.id != id);
            closeViewEntryModal();
            renderCapturedDiary();
            showNotification('Screenshot deleted', 'success');
        } else {
            showNotification(result.message || 'Failed to delete screenshot', 'error');
        }
    } catch (error) {
        console.error('Error deleting screenshot:', error);
        showNotification('Network error', 'error');
    }
}

