// ============================================
// STATS & SESSION HISTORY
// Depends on: config.js (CONFIG.history)
// ============================================

function formatDuration(seconds) {
    if (seconds < CONFIG.history.SECONDS_PER_MINUTE) return seconds + 's';
    return Math.floor(seconds / CONFIG.history.SECONDS_PER_MINUTE) + 'm ' + (seconds % CONFIG.history.SECONDS_PER_MINUTE) + 's';
}

function formatTotalTime(seconds) {
    if (seconds < CONFIG.history.SECONDS_PER_HOUR) return Math.floor(seconds / CONFIG.history.SECONDS_PER_MINUTE) + 'm';
    return Math.floor(seconds / CONFIG.history.SECONDS_PER_HOUR) + 'h ' + Math.floor((seconds % CONFIG.history.SECONDS_PER_HOUR) / CONFIG.history.SECONDS_PER_MINUTE) + 'm';
}

function loadSessions() {
    fetch('/api/sessions').then(r => r.json()).then(sessions => {
        const list = document.getElementById('historyList');
        if (sessions.length === 0) {
            list.innerHTML = '<div class="empty-history">No sessions recorded yet.</div>';
            return;
        }
        list.innerHTML = '';
        sessions.slice(0, CONFIG.history.MAX_DISPLAY_SESSIONS).forEach(s => {
            list.innerHTML += `<div class="session-record">
                <div class="session-info">
                    <span class="session-date">${new Date(s.start_time).toLocaleString()}</span>
                    <span class="session-meta">${s.day_of_week}</span>
                </div>
                <span class="session-duration">${formatDuration(s.duration_seconds)}</span>
            </div>`;
        });
    });
}

function loadStats() {
    fetch('/api/sessions/stats').then(r => r.json()).then(stats => {
        document.getElementById('statTotal').textContent = stats.total_sessions;
        document.getElementById('statAvg').textContent = formatDuration(Math.round(stats.avg_duration));
        document.getElementById('statToday').textContent = stats.today_count;
        document.getElementById('statTotalTime').textContent = formatTotalTime(stats.total_time_seconds);
    });
}

// Initial data fetch
loadSessions();
loadStats();
