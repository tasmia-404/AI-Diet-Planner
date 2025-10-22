import pytesseract
from PIL import Image
import io
import re
import json
import os
from difflib import get_close_matches

def extract_medications_from_image(image_bytes):
    """
    Extract medication names from the prescription image bytes using OCR.
    Returns a list of medication names.
    """
    try:
        image = Image.open(io.BytesIO(image_bytes))
        text = pytesseract.image_to_string(image)
        print(f"OCR extracted text:\n{text}")

        # Load medicines whitelist from conditions_diet.json
        medicines_whitelist = set()
        try:
            with open(os.path.join(os.path.dirname(__file__), 'conditions_diet.json'), 'r') as f:
                data = json.load(f)
                for condition in data.get('cardiac_conditions', {}).values():
                    for med in condition.get('medicines', []):
                        medicines_whitelist.add(med.lower())
        except Exception as e:
            print(f"Error loading medicines whitelist: {e}")
        print(f"Medicines whitelist loaded: {medicines_whitelist}")

        meds = set()
        lines = text.split('\n')
        exclude_words = {'Hospital', 'Clinic', 'Pharmacy', 'Dr', 'MD', 'Address', 'Phone', 'Fax', 'Date', 'Patient', 'Name', 'HEALTH', 'Initiative', 'CENTRE', 'Trust', 'Layout', 'HSR', 'Educational'}
        for line in lines:
            # Extract words with letters and digits, ignoring short words
            words = re.findall(r'\b[A-Za-z0-9]{3,}\b', line)
            for word in words:
                word_lower = word.lower()
                # Use fuzzy matching to find close matches in medicines whitelist
                matches = get_close_matches(word_lower, medicines_whitelist, cutoff=0.8)
                if matches and word not in exclude_words:
                    meds.add(matches[0])
        return list(meds)
    except Exception as e:
        print(f"Error in OCR processing: {e}")
        return []
