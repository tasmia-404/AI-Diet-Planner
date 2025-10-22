import base64

def encode_image_to_base64(image_path):
    with open(image_path, "rb") as image_file:
        encoded_string = base64.b64encode(image_file.read()).decode('utf-8')
    return encoded_string

if __name__ == "__main__":
    import sys
    import os
    if len(sys.argv) != 2:
        print("Usage: python encode_prescription_image.py <image_path>")
        sys.exit(1)
    image_path = sys.argv[1]
    # Adjust path if relative to current working directory
    if not os.path.isabs(image_path):
        image_path = os.path.join(os.getcwd(), image_path)
    encoded = encode_image_to_base64(image_path)
    print(encoded)
