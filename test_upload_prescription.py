import requests
import base64

with open('Backend/prescriptions/prescription_yulu_1753341369.png', 'rb') as image_file:
    encoded_string = base64.b64encode(image_file.read()).decode('utf-8')

image_data = f"data:image/png;base64,{encoded_string}"

payload = {
    "user_id": "testuser1",
    "type": "medicine",
    "item_name": "",
    "time": "12:00",
    "enabled": True,
    "image": image_data
}

response = requests.post("http://127.0.0.1:4001/api/alarms", json=payload)

print("Status Code:", response.status_code)
print("Response JSON:", response.json())
