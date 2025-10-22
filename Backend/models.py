import sqlite3
from datetime import datetime

def init_db():
    """Initialize database with required tables"""
    conn = sqlite3.connect('cardiac_diet.db')
    cursor = conn.cursor()
    
    # Users table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL,
            condition_id TEXT NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # Conditions table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS conditions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            condition_id TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL,
            description TEXT,
            restrictions TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # Meals table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS meals (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            condition_id TEXT NOT NULL,
            meal_type TEXT NOT NULL,
            meal_time TEXT NOT NULL,
            items TEXT NOT NULL,
            calories INTEGER,
            sodium_mg INTEGER,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # Alarms table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS alarms (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL,
            type TEXT NOT NULL,
            item_name TEXT NOT NULL,
            time TEXT NOT NULL,
            enabled INTEGER DEFAULT 1,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users (user_id)
        )
    ''')
    
    # Medicines table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS medicines (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            condition_id TEXT NOT NULL,
            name TEXT NOT NULL,
            dosage TEXT NOT NULL,
            frequency TEXT NOT NULL,
            time TEXT,
            with_food INTEGER DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # Notifications table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS notifications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL,
            type TEXT NOT NULL,
            message TEXT NOT NULL,
            is_read INTEGER DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users (user_id)
        )
    ''')
    
    conn.commit()
    conn.close()
    print("Database initialized successfully!")

class User:
    def __init__(self, user_id, name, condition_id):
        self.user_id = user_id
        self.name = name
        self.condition_id = condition_id
        self.created_at = datetime.now().isoformat()

class Condition:
    def __init__(self, condition_id, name, description, restrictions):
        self.condition_id = condition_id
        self.name = name
        self.description = description
        self.restrictions = restrictions

class Meal:
    def __init__(self, condition_id, meal_type, meal_time, items, calories, sodium_mg):
        self.condition_id = condition_id
        self.meal_type = meal_type
        self.meal_time = meal_time
        self.items = items
        self.calories = calories
        self.sodium_mg = sodium_mg

class Alarm:
    def __init__(self, user_id, alarm_type, item_name, time, enabled=True):
        self.user_id = user_id
        self.type = alarm_type
        self.item_name = item_name
        self.time = time
        self.enabled = enabled
        self.created_at = datetime.now().isoformat()

class Medicine:
    def __init__(self, condition_id, name, dosage, frequency, time, with_food=False):
        self.condition_id = condition_id
        self.name = name
        self.dosage = dosage
        self.frequency = frequency
        self.time = time
        self.with_food = with_food