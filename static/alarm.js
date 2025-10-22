// alarm.js - Enhanced Alarm System Module
class AlarmSystem {
    constructor() {
        this.alarms = [];
        this.notifications = [];
        this.isInitialized = false;
        this.notificationPermission = false;
        this.audioContext = null;
        this.init();
    }

    async init() {
        await this.requestNotificationPermission();
        this.initializeAudio();
        this.startAlarmChecker();
        this.isInitialized = true;
        console.log('Alarm System initialized successfully');
    }

    // Request notification permission
    async requestNotificationPermission() {
        if ('Notification' in window) {
            const permission = await Notification.requestPermission();
            this.notificationPermission = permission === 'granted';
            console.log('Notification permission:', permission);
        }
    }

    // Initialize audio context for alarm sounds
    initializeAudio() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        } catch (error) {
            console.warn('Audio context not supported:', error);
        }
    }

    // Set a new alarm
    async setAlarm(userId, type, itemName, time, enabled = true) {
        const alarm = {
            userId,
            type, // 'meal' or 'medicine'
            itemName,
            time,
            enabled
        };

        try {
            // Call backend API to set alarm
            const response = await fetch('/api/alarms', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(alarm)
            });

            if (!response.ok) {
                const errorData = await response.json();
                console.error('Failed to set alarm:', errorData.error);
                return null;
            }

            const savedAlarm = await response.json();

            // Update local alarms list
            this.alarms = this.alarms.filter(a =>
                !(a.userId === userId && a.type === type && a.itemName === itemName)
            );
            this.alarms.push({ id: savedAlarm.id, ...alarm });
            this.saveAlarmsToStorage();

            console.log(`Alarm set: ${type} - ${itemName} at ${time} for user ${userId}`);

            // Fetch and display meals and tablets for user
            this.fetchAndDisplayMealsTablets(userId);

            return savedAlarm;
        } catch (error) {
            console.error('Error setting alarm:', error);
            return null;
        }
    }

    // Fetch and display meals and tablets for a user
    async fetchAndDisplayMealsTablets(userId) {
        try {
            const response = await fetch(`/api/user/${userId}/diet`);
            if (!response.ok) {
                const errorData = await response.json();
                console.error('Failed to fetch meals and tablets:', errorData.error);
                return;
            }
            const dietData = await response.json();
            this.displayMealsTablets(dietData);
        } catch (error) {
            console.error('Error fetching meals and tablets:', error);
        }
    }

    // Display meals and tablets in the UI
    displayMealsTablets(dietData) {
        const container = document.getElementById('alarmMealsTablets');
        const content = document.getElementById('alarmMealsTabletsContent');

        let html = '';

        if (!dietData.meals && !dietData.medicines) {
            html = '<p>No meals or tablets data available.</p>';
        } else {
            if (dietData.meals) {
                html += '<h3>🍽️ Meals</h3>';
                Object.entries(dietData.meals).forEach(([mealType, meal]) => {
                    html += `<div class="meal-card">
                        <div class="meal-header">
                            <h4>${mealType.replace('_', ' ').toUpperCase()}</h4>
                            <span class="meal-time">${meal.time}</span>
                        </div>
                        <ul class="meal-items">
                            ${meal.items.map(item => `<li>${item}</li>`).join('')}
                        </ul>
                    </div>`;
                });
            }

            if (dietData.medicines) {
                html += '<h3>💊 Tablets</h3>';
                dietData.medicines.forEach(med => {
                    html += `<div class="medicine-card">
                        <div class="medicine-header">
                            <span class="medicine-name">${med.name}</span>
                            <span class="medicine-dosage">${med.dosage}</span>
                        </div>
                        <p>Frequency: ${med.frequency}</p>
                        <p>Time: ${med.time || med.times?.join(', ') || 'As prescribed'}</p>
                        <p>With food: ${med.with_food ? 'Yes' : 'No'}</p>
                    </div>`;
                });
            }
        }

        content.innerHTML = html;
        container.classList.remove('hidden');
    }

    // Remove alarm
    async removeAlarm(alarmId) {
        try {
            const response = await fetch(`/api/alarms/${alarmId}`, {
                method: 'DELETE'
            });

            if (!response.ok) {
                const errorData = await response.json();
                console.error('Failed to delete alarm:', errorData.error);
                return false;
            }

            this.alarms = this.alarms.filter(alarm => alarm.id !== alarmId);
            this.saveAlarmsToStorage();
            console.log(`Alarm removed: ${alarmId}`);
            return true;
        } catch (error) {
            console.error('Error deleting alarm:', error);
            return false;
        }
    }

    // Get alarms for a specific user
    async getUserAlarms(userId) {
        try {
            const response = await fetch(`/api/alarms/${userId}`);
            if (!response.ok) {
                const errorData = await response.json();
                console.error('Failed to get user alarms:', errorData.error);
                return [];
            }
            const data = await response.json();
            this.alarms = data.alarms;
            this.saveAlarmsToStorage();
            return this.alarms.filter(alarm => alarm.enabled);
        } catch (error) {
            console.error('Error getting user alarms:', error);
            return [];
        }
    }

    // Get all active alarms
    getActiveAlarms() {
        return this.alarms.filter(alarm => alarm.enabled);
    }

    // Check for alarms that should trigger
    checkAlarms() {
        const currentTime = new Date();
        const currentTimeStr = currentTime.toTimeString().slice(0, 5); // HH:MM format

        this.alarms.forEach(alarm => {
            if (alarm.enabled && alarm.time === currentTimeStr) {
                this.triggerAlarm(alarm);
            }
        });
    }

    // Trigger an alarm
    triggerAlarm(alarm) {
        console.log(`🔔 ALARM TRIGGERED: ${alarm.type} - ${alarm.itemName} at ${alarm.time}`);

        // Play alarm sound
        this.playAlarmSound(alarm.type);

        // Show browser notification
        this.showNotification(alarm);

        // Show visual alarm
        this.showVisualAlarm(alarm);

        // Store notification
        this.addNotification(alarm);

        // Send to server if available
        this.sendAlarmToServer(alarm);
    }

    // Play alarm sound
    playAlarmSound(type) {
        if (!this.audioContext) return;

        try {
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);

            // Different sounds for different types
            const frequency = type === 'medicine' ? 800 : 600;
            oscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime);
            oscillator.type = 'sine';

            gainNode.gain.setValueAtTime(0.3, this.audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.5);

            oscillator.start(this.audioContext.currentTime);
            oscillator.stop(this.audioContext.currentTime + 0.5);

            // Repeat sound 3 times
            setTimeout(() => this.playAlarmSound(type), 600);
        } catch (error) {
            console.warn('Error playing alarm sound:', error);
        }
    }

    // Show browser notification
    showNotification(alarm) {
        if (!this.notificationPermission) return;

        const icon = alarm.type === 'medicine' ? '💊' : '🍽️';
        const title = `${icon} ${alarm.type === 'medicine' ? 'Medicine' : 'Meal'} Reminder`;
        const body = `Time for: ${alarm.itemName}`;

        const notification = new Notification(title, {
            body,
            icon: '/favicon.ico',
            badge: '/badge.png',
            tag: `alarm-${alarm.id}`,
            requireInteraction: true,
            actions: [
                { action: 'taken', title: 'Mark as Taken' },
                { action: 'snooze', title: 'Snooze 5 min' }
            ]
        });

        notification.onclick = () => {
            window.focus();
            notification.close();
        };

        // Auto-close after 10 seconds
        setTimeout(() => notification.close(), 10000);
    }

    // Show visual alarm on page
    showVisualAlarm(alarm) {
        const alarmDiv = document.createElement('div');
        alarmDiv.className = 'alarm-popup';
        alarmDiv.innerHTML = `
            <div class="alarm-content">
                <div class="alarm-icon">${alarm.type === 'medicine' ? '💊' : '🍽️'}</div>
                <div class="alarm-title">${alarm.type === 'medicine' ? 'Medicine' : 'Meal'} Reminder</div>
                <div class="alarm-item">${alarm.itemName}</div>
                <div class="alarm-time">${alarm.time}</div>
                <div class="alarm-actions">
                    <button class="btn-taken" onclick="alarmSystem.markAsTaken('${alarm.id}')">
                        ✓ Taken
                    </button>
                    <button class="btn-snooze" onclick="alarmSystem.snoozeAlarm('${alarm.id}')">
                        ⏰ Snooze 5min
                    </button>
                    <button class="btn-dismiss" onclick="alarmSystem.dismissAlarm('${alarm.id}')">
                        ✕ Dismiss
                    </button>
                </div>
            </div>
        `;

        // Add CSS if not already present
        if (!document.querySelector('#alarm-popup-styles')) {
            const style = document.createElement('style');
            style.id = 'alarm-popup-styles';
            style.textContent = `
                .alarm-popup {
                    position: fixed;
                    top: 50%;
                    left: 50%;
                    transform: translate(-50%, -50%);
                    background: linear-gradient(135deg, #ff6b6b, #ee5a24);
                    color: white;
                    padding: 25px;
                    border-radius: 15px;
                    box-shadow: 0 10px 30px rgba(0,0,0,0.3);
                    z-index: 10000;
                    text-align: center;
                    animation: alarmPulse 1s infinite;
                    min-width: 300px;
                }

                @keyframes alarmPulse {
                    0%, 100% { transform: translate(-50%, -50%) scale(1); }
                    50% { transform: translate(-50%, -50%) scale(1.05); }
                }

                .alarm-icon {
                    font-size: 48px;
                    margin-bottom: 10px;
                }

                .alarm-title {
                    font-size: 24px;
                    font-weight: bold;
                    margin-bottom: 10px;
                }

                .alarm-item {
                    font-size: 18px;
                    margin-bottom: 10px;
                }

                .alarm-time {
                    font-size: 16px;
                    margin-bottom: 20px;
                    opacity: 0.9;
                }

                .alarm-actions {
                    display: flex;
                    gap: 10px;
                    justify-content: center;
                    flex-wrap: wrap;
                }

                .alarm-actions button {
                    padding: 8px 16px;
                    border: none;
                    border-radius: 8px;
                    cursor: pointer;
                    font-weight: bold;
                    transition: all 0.3s ease;
                }

                .btn-taken {
                    background: #4caf50;
                    color: white;
                }

                .btn-snooze {
                    background: #ff9800;
                    color: white;
                }

                .btn-dismiss {
                    background: #f44336;
                    color: white;
                }

                .alarm-actions button:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 5px 15px rgba(0,0,0,0.2);
                }
            `;
            document.head.appendChild(style);
        }

        document.body.appendChild(alarmDiv);

        // Auto-dismiss after 30 seconds
        setTimeout(() => {
            if (alarmDiv.parentNode) {
                alarmDiv.remove();
            }
        }, 30000);
    }

    // Mark alarm as taken
    markAsTaken(alarmId) {
        this.dismissAlarm(alarmId);
        this.addNotification({
            type: 'success',
            message: 'Marked as taken',
            timestamp: new Date().toISOString()
        });
    }

    // Snooze alarm for 5 minutes
    snoozeAlarm(alarmId) {
        const alarm = this.alarms.find(a => a.id == alarmId);
        if (!alarm) return;

        // Create new alarm 5 minutes from now
        const currentTime = new Date();
        currentTime.setMinutes(currentTime.getMinutes() + 5);
        const snoozeTime = currentTime.toTimeString().slice(0, 5);

        const snoozeAlarm = {
            ...alarm,
            id: Date.now() + Math.random(),
            time: snoozeTime,
            itemName: `${alarm.itemName} (Snoozed)`
        };

        this.alarms.push(snoozeAlarm);
        this.saveAlarmsToStorage();
        
        this.dismissAlarm(alarmId);
        this.addNotification({
            type: 'info',
            message: `Snoozed until ${snoozeTime}`,
            timestamp: new Date().toISOString()
        });
    }

    // Dismiss alarm
    dismissAlarm(alarmId) {
        const alarmPopup = document.querySelector('.alarm-popup');
        if (alarmPopup) {
            alarmPopup.remove();
        }
    }

    // Add notification to history
    addNotification(alarm) {
        const notification = {
            id: Date.now() + Math.random(),
            userId: alarm.userId,
            type: alarm.type,
            itemName: alarm.itemName,
            time: alarm.time,
            timestamp: new Date().toISOString(),
            read: false
        };

        this.notifications.unshift(notification);
        
        // Keep only last 50 notifications
        if (this.notifications.length > 50) {
            this.notifications = this.notifications.slice(0, 50);
        }
        
        this.saveNotificationsToStorage();
    }

    // Get notifications for user
    getUserNotifications(userId) {
        return this.notifications.filter(n => n.userId === userId);
    }

    // Mark notification as read
    markNotificationAsRead(notificationId) {
        const notification = this.notifications.find(n => n.id === notificationId);
        if (notification) {
            notification.read = true;
            this.saveNotificationsToStorage();
        }
    }

    // Send alarm to server
    async sendAlarmToServer(alarm) {
        try {
            const response = await fetch('/api/alarm-triggered', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    user_id: alarm.userId,
                    type: alarm.type,
                    item_name: alarm.itemName,
                    time: alarm.time,
                    timestamp: new Date().toISOString()
                })
            });

            if (!response.ok) {
                console.warn('Failed to send alarm to server');
            }
        } catch (error) {
            console.warn('Error sending alarm to server:', error);
        }
    }

    // Start alarm checker (runs every minute)
    startAlarmChecker() {
        this.checkAlarms();
        setInterval(() => {
            this.checkAlarms();
        }, 60000); // Check every minute
    }

    // Save alarms to localStorage
    saveAlarmsToStorage() {
        try {
            localStorage.setItem('cardiac_alarms', JSON.stringify(this.alarms));
        } catch (error) {
            console.warn('Error saving alarms to storage:', error);
        }
    }

    // Load alarms from localStorage
    loadAlarmsFromStorage() {
        try {
            const stored = localStorage.getItem('cardiac_alarms');
            if (stored) {
                this.alarms = JSON.parse(stored);
            }
        } catch (error) {
            console.warn('Error loading alarms from storage:', error);
        }
    }

    // Save notifications to localStorage
    saveNotificationsToStorage() {
        try {
            localStorage.setItem('cardiac_notifications', JSON.stringify(this.notifications));
        } catch (error) {
            console.warn('Error saving notifications to storage:', error);
        }
    }

    // Load notifications from localStorage
    loadNotificationsFromStorage() {
        try {
            const stored = localStorage.getItem('cardiac_notifications');
            if (stored) {
                this.notifications = JSON.parse(stored);
            }
        } catch (error) {
            console.warn('Error loading notifications from storage:', error);
        }
    }

    // Clear all alarms for a user
    clearUserAlarms(userId) {
        this.alarms = this.alarms.filter(alarm => alarm.userId !== userId);
        this.saveAlarmsToStorage();
    }

    // Get alarm statistics
    getAlarmStats(userId) {
        const userAlarms = this.alarms.filter(a => a.userId === userId);
        const userNotifications = this.notifications.filter(n => n.userId === userId);
        
        return {
            totalAlarms: userAlarms.length,
            activeAlarms: userAlarms.filter(a => a.enabled).length,
            mealAlarms: userAlarms.filter(a => a.type === 'meal').length,
            medicineAlarms: userAlarms.filter(a => a.type === 'medicine').length,
            totalNotifications: userNotifications.length,
            unreadNotifications: userNotifications.filter(n => !n.read).length
        };
    }

    // Test alarm system
    testAlarm() {
        const testAlarm = {
            id: 'test-' + Date.now(),
            userId: 'test-user',
            type: 'medicine',
            itemName: 'Test Medicine',
            time: new Date().toTimeString().slice(0, 5),
            enabled: true
        };

        this.triggerAlarm(testAlarm);
    }

    // Export alarms data
    exportAlarmsData() {
        const data = {
            alarms: this.alarms,
            notifications: this.notifications,
            exportDate: new Date().toISOString()
        };

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `cardiac-alarms-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
    }

    // Import alarms data
    async importAlarmsData(file) {
        try {
            const text = await file.text();
            const data = JSON.parse(text);
            
            if (data.alarms && Array.isArray(data.alarms)) {
                this.alarms = data.alarms;
                this.saveAlarmsToStorage();
            }
            
            if (data.notifications && Array.isArray(data.notifications)) {
                this.notifications = data.notifications;
                this.saveNotificationsToStorage();
            }
            
            console.log('Alarms data imported successfully');
            return true;
        } catch (error) {
            console.error('Error importing alarms data:', error);
            return false;
        }
    }
}

// Initialize global alarm system
const alarmSystem = new AlarmSystem();

// Load data on initialization
alarmSystem.loadAlarmsFromStorage();
alarmSystem.loadNotificationsFromStorage();

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AlarmSystem;
}
