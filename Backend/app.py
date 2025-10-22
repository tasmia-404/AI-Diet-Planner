from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
import json
import sqlite3
from datetime import datetime, timedelta
import threading
import time
import schedule
from models import init_db, User, Condition, Meal, Alarm, Medicine
import os
from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
from ocr_handler import extract_medications_from_image
import base64
import json
from datetime import datetime, timedelta
import threading
import time
import schedule
import sqlite3

app = Flask(__name__)
CORS(app)

DATABASE = 'cardiac_diet.db'

def get_db():
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn

# Load diet conditions from JSON
def load_conditions():
    try:
        with open('custom_cardiac_conditions.json', 'r') as f:
            return json.load(f)
    except FileNotFoundError:
        return {}

conditions_data = load_conditions()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/diet_plan')
def diet_plan():
    return render_template('diet_plan_temp.html')

@app.route('/api/conditions', methods=['GET'])
def get_conditions():
    """Get all available cardiac conditions"""
    try:
        conditions = []
        for key, value in conditions_data.get('cardiac_conditions', {}).items():
            conditions.append({
                'id': key,
                'name': value.get('name'),
                'description': value.get('description'),
                'restrictions': value.get('restrictions', [])
            })
        return jsonify({'conditions': conditions})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/diet/<condition_id>', methods=['GET'])
def get_diet_by_condition(condition_id):
    """Get diet plan for specific condition"""
    try:
        print(f"DEBUG: Looking up diet for condition: {condition_id}")
        print(f"DEBUG: Available conditions: {list(conditions_data.get('cardiac_conditions', {}).keys())}")
        
        if condition_id not in conditions_data.get('cardiac_conditions', {}):
            print(f"DEBUG: Condition not found: {condition_id}")
            return jsonify({'error': 'Condition not found'}), 404
        
        condition_data = conditions_data['cardiac_conditions'][condition_id]
        diet_plan = {
            'condition': condition_data.get('name'),
            'description': condition_data.get('description'),
            'restrictions': condition_data.get('restrictions', []),
            'meals': condition_data.get('daily_meals', {}),
            'medicines': condition_data.get('medicines', [])
        }
        print(f"DEBUG: Found diet plan for condition: {condition_id}")
        return jsonify(diet_plan)
    except Exception as e:
        print(f"DEBUG: Error in get_diet_by_condition: {str(e)}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/user', methods=['POST'])
def create_user():
    """Create a new user"""
    try:
        data = request.get_json()
        user_id = data.get('user_id')
        name = data.get('name')
        condition_id = data.get('condition')
        
        if not all([user_id, name, condition_id]):
            return jsonify({'error': 'Missing required fields'}), 400
            
        conn = get_db()
        cursor = conn.cursor()
        
        # Check if user already exists
        cursor.execute('SELECT * FROM users WHERE user_id = ?', (user_id,))
        if cursor.fetchone():
            return jsonify({'error': 'User already exists'}), 400
        
        # Insert new user
        cursor.execute('''
            INSERT INTO users (user_id, name, condition_id, created_at)
            VALUES (?, ?, ?, ?)
        ''', (user_id, name, condition_id, datetime.now().isoformat()))
        
        conn.commit()
        conn.close()
        
        return jsonify({'message': 'User created successfully', 'user_id': user_id})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

import base64
import os
from ocr_handler import extract_medications_from_image

@app.route('/api/alarms', methods=['POST'])
def set_alarm():
    """Set meal or medicine alarm"""
    try:
        data = request.get_json()
        print(f"DEBUG: Received data: {data}")
        user_id = data.get('user_id')
        alarm_type = data.get('type')  # 'meal' or 'medicine'
        item_name = data.get('item_name')
        alarm_time = data.get('time')
        enabled = data.get('enabled', True)
        
        if not (user_id and alarm_type and alarm_time and item_name is not None):
            print("DEBUG: Missing required fields")
            return jsonify({'error': 'Missing required fields'}), 400
        
        # Log received data for debugging
        print(f"Received alarm data: user_id={user_id}, type={alarm_type}, item_name={item_name}, time={alarm_time}, enabled={enabled}")
        
        conn = get_db()
        cursor = conn.cursor()
        
        # Check if alarm already exists
        cursor.execute('SELECT id FROM alarms WHERE user_id = ? AND type = ? AND item_name = ?', (user_id, alarm_type, item_name))
        existing = cursor.fetchone()
        
        if existing:
            # Update existing alarm
            cursor.execute('UPDATE alarms SET time = ?, enabled = ? WHERE id = ?', (alarm_time, int(enabled), existing['id']))
            alarm_id = existing['id']
            print(f"Updated alarm with id: {alarm_id}")
        else:
            # Insert new alarm
            cursor.execute('INSERT INTO alarms (user_id, type, item_name, time, enabled) VALUES (?, ?, ?, ?, ?)', (user_id, alarm_type, item_name, alarm_time, int(enabled)))
            alarm_id = cursor.lastrowid
            print(f"Inserted new alarm with id: {alarm_id}")
        
        conn.commit()
        conn.close()
        
        return jsonify({'message': 'Alarm set successfully', 'id': alarm_id})
    except Exception as e:
        print(f"Error in set_alarm: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/alarms/<user_id>', methods=['GET'])
def get_user_alarms(user_id):
    """Get all alarms for a user"""
    try:
        print(f"DEBUG: Fetching alarms for user_id: {user_id}")
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('SELECT id, type, item_name, time, enabled FROM alarms WHERE user_id = ? AND enabled = 1 ORDER BY time', (user_id,))
        rows = cursor.fetchall()
        print(f"DEBUG: Rows fetched: {rows}")
        alarms = []
        for row in rows:
            alarms.append({
                '_id': row['id'],
                'type': row['type'],
                'item_name': row['item_name'],
                'time': row['time'],
                'enabled': bool(row['enabled'])
            })
        conn.close()
        print(f"DEBUG: Total alarms found: {len(alarms)}")
        return jsonify({'alarms': alarms})
    except Exception as e:
        print(f"Error in get_user_alarms: {e}")
        return jsonify({'error': str(e)}), 500

from bson.objectid import ObjectId

@app.route('/api/alarms/<alarm_id>', methods=['DELETE'])
def delete_alarm(alarm_id):
    """Delete an alarm"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('DELETE FROM alarms WHERE id = ?', (alarm_id,))
        if cursor.rowcount == 0:
            conn.close()
            return jsonify({'error': 'Alarm not found'}), 404
        conn.commit()
        conn.close()
        return jsonify({'message': 'Alarm deleted successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/user/<user_id>/diet', methods=['GET'])
def get_user_diet(user_id):
    """Get user's diet plan based on their condition"""
    try:
        print(f"DEBUG: Looking up diet for user: {user_id}")
        conn = get_db()
        cursor = conn.cursor()
        
        cursor.execute('SELECT condition_id FROM users WHERE user_id = ?', (user_id,))
        user = cursor.fetchone()
        
        if not user:
            print(f"DEBUG: User not found: {user_id}")
            return jsonify({'error': 'User not found'}), 404
        
        condition_id = user['condition_id']
        print(f"DEBUG: Found condition_id: {condition_id}")
        conn.close()
        
        # Get diet plan for user's condition
        return get_diet_by_condition(condition_id)
    except Exception as e:
        print(f"DEBUG: Error in get_user_diet: {str(e)}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/notifications', methods=['GET'])
def get_notifications():
    """Get active notifications for all users"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        
        current_time = datetime.now().strftime('%H:%M')
        
        cursor.execute("""
            SELECT a.*, u.name as user_name
            FROM alarms a
            JOIN users u ON a.user_id = u.user_id
            WHERE a.enabled = 1 AND a.time = ?
        """, (current_time,))
        
        notifications = []
        for row in cursor.fetchall():
            notifications.append({
                'user_id': row['user_id'],
                'user_name': row['user_name'],
                'type': row['type'],
                'item_name': row['item_name'],
                'time': row['time']
            })
        
        conn.close()
        return jsonify({'notifications': notifications})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# Alarm scheduler function
def check_alarms():
    """Check for alarms every minute"""
    while True:
        try:
            current_time = datetime.now().strftime('%H:%M')
            conn = get_db()
            cursor = conn.cursor()
            cursor.execute('SELECT user_id, type, item_name, time FROM alarms WHERE enabled = 1 AND time = ?', (current_time,))
            alarms = cursor.fetchall()
            for alarm in alarms:
                print(f"🔔 ALARM: {alarm['user_id']} - {alarm['type'].upper()}: {alarm['item_name']} at {alarm['time']}")
                # Here you can add push notifications, email notifications, etc.
            conn.close()
        except Exception as e:
            print(f"Error checking alarms: {e}")
        
        time.sleep(60)  # Check every minute

# Start alarm scheduler in background thread
alarm_thread = threading.Thread(target=check_alarms, daemon=True)
alarm_thread.start()

from models import init_db

if __name__ == '__main__':
    init_db()
    # Allow overriding the port with the PORT environment variable for flexibility
    try:
        port = int(os.environ.get('PORT', '4001'))
    except ValueError:
        port = 4000
    print(f"Starting Flask app on 0.0.0.0:{port} (debug={True})")
    app.run(debug=True, host='0.0.0.0', port=port)
