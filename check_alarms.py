from pymongo import MongoClient

def check_alarms(user_id):
    client = MongoClient('mongodb://localhost:27017/')
    db = client['cardiac_diet_planner']
    alarms_collection = db['alarms']
    alarms = list(alarms_collection.find({'user_id': user_id}))
    if not alarms:
        print(f"No alarms found for user_id: {user_id}")
    else:
        print(f"Alarms for user_id: {user_id}")
        for alarm in alarms:
            print(alarm)

if __name__ == "__main__":
    check_alarms('yulo')
