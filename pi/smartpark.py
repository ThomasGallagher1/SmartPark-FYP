# smartpark.py – the Pi's plate reader. When the ultrasonic sensor sees a car close up, the camera
# takes a photo and the plate is read with OpenCV (finding the plate) and Tesseract (reading the text).
# For now it prints the result; sending it over MQTT comes in January.
# Test on a saved photo:  python3 smartpark.py photo.jpg
# Run for real on the Pi: python3 smartpark.py   (run it from inside the pi folder, so photos land there)
import re, subprocess, sys, time
import cv2
 
# Model-car plates with a permit (made up: no real plates until ethics approval).
PLATES=["C1231", "C1232", "C1233", "C1234"]
# Closer than 150 mm counts as a car; further than 200 mm counts as empty. The 50 mm gap stops
# it flicking between the two when a car sits right on the line.
TRIGGER_MM = 150
EMPTY_MM = 200
# A car must be close for 3 readings in a row (0.3 s) before it counts, so one bad echo can't trigger it.
CLOSE_READINGS = 3
 
# Reads the text in one plate-sized image with Tesseract, and returns only capital letters and digits.
def ocr(image):
 
    # Tesseract is a separate program: send it the image as PNG bytes and read back its text.
    ok, png = cv2.imencode(".png", image)
    # --psm 7: "the image is one line of text". The whitelist stops it guessing anything but A-Z and 0-9.
    result = subprocess.run(["tesseract", "stdin", "stdout", "--psm", "7", "-c", "tessedit_char_whitelist=ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"], input=png.tobytes(), capture_output=True)
    # Remove anything else (spaces, new lines) from what it printed.
    return re.sub(r"[^A-Z0-9]", "", result.stdout.decode())
 
# Finds plate-shaped rectangles in a greyscale photo and reads each one. Returns a permit plate as
# soon as one matches, otherwise the longest text it read, or "" if nothing.
def read_plate(gray):
    # Blur to remove noise (5x5), find edges (Canny, thresholds 50 and 150), then thicken them
    # (dilate) so a plate's outline joins up into one closed shape.
    edges = cv2.dilate(cv2.Canny(cv2.GaussianBlur(gray, (5,5), 0), 50, 150), None)
    # Every outline in the edge image.
    contours, _ = cv2.findContours(edges, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
    texts = []
    for contour in contours:
        # The smallest upright box around the outline: x, y = top-left corner, w, h = width and height.
        x, y, w, h = cv2.boundingRect(contour)
        # Skip anything too small (under 40 x 12 px) or the wrong shape: a plate is 2.5 to 6.5 times wider than tall.
        if w < 40 or h < 12 or not 2.5 < w / h < 6.5:
            continue
        # Trim a margin off every side (an eighth of the height, plus 2 px) to cut off the plate's border.
        margin = h // 8 + 2
        crop = gray[y + margin:y + h - margin, x + margin:x + w - margin]
        # Skip empty crops and dark ones (average brightness under 100 of 255): plates are light.
        if crop.size == 0 or crop.mean() < 100:
            continue
        # Scale it so it's 60 px tall, a size Tesseract reads well.
        crop = cv2.resize(crop, None, fx=60 / crop.shape[0], fy=60 / crop.shape[0])
        # Turn it pure black and white. Otsu picks the cut-off brightness by itself.
        _, black_white_crop = cv2.threshold(crop, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        # Add a 30 px white border, because Tesseract reads text poorly when it touches the edge.
        text = ocr(cv2.copyMakeBorder(black_white_crop, 30, 30, 30, 30, cv2.BORDER_CONSTANT, value=255))
        # A partial read counts only if it's at least 4 characters and fits exactly one permit plate.
        matches = [plate for plate in PLATES if len(text) >= 4 and text in plate]
        if len(matches) == 1:
            return matches[0]
        if len(text) >= 4:
            texts.append(text)
    # No permit plate found: give back the longest text read, so an unknown plate can still be reported.
    return max(texts, key=len) if texts else ""
 
# Prints the result: a permit plate, a plate that isn't registered, or nothing read.
def report(plate):
    if plate in PLATES:
        print("PLATE", plate, "- PERMIT OK")
    elif plate:
        print("PLATE", plate, "- NOT REGISTERED")
    else: 
        print("NO PLATE READ")
 
# Test mode: a photo was given, so read it and stop (no camera or sensor needed).
if len(sys.argv) > 1:
    # The 0 opens it in greyscale.
    image = cv2.imread(sys.argv[1], 0)
    if image is None:
        sys.exit("Can't open" + sys.argv[1])
    report(read_plate(image))
    sys.exit()
 
# Pi mode. These are only imported here because they only exist on the Pi.
from gpiozero import DistanceSensor
from picamera2 import Picamera2
 
# Camera Module 3 at its full resolution (4608 x 2592), so the plate has as many pixels as possible.
camera = Picamera2()
camera.configure(camera.create_still_configuration(main={"size": (4608, 2592)}))
camera.start()
# Give the camera 2 seconds to settle its exposure before the first photo.
time.sleep(2)
# HC-SR04 on GPIO 27 (echo) and 17 (trigger). max_distance=1 means it measures up to 1 metre.
sensor = DistanceSensor(echo=27, trigger=17, max_distance=1)
print("Smart Park ready - waiting for a car")
parked = False
# How many close readings in a row so far.
close_count = 0
# Check the distance 10 times a second, forever.
while True:
    # The sensor gives metres: turn it into mm, then take off a 10 mm calibration offset.
    distance_mm = sensor.distance * 1000 - 10
    # Count close readings in a row; any reading that isn't close starts the count again.
    close_count = close_count + 1 if distance_mm < TRIGGER_MM else 0 
    if not parked and close_count >= CLOSE_READINGS:
        # A car has arrived: focus, take a photo, save it, read the plate.
        parked = True
        print("Car detected at", round(distance_mm), "mm")
        camera.autofocus_cycle()
        # [:, :, :3] keeps the three colour channels (the camera gives four), then it's made greyscale.
        gray = cv2.cvtColor(camera.capture_array()[:, :, :3], cv2.COLOR_RGB2GRAY)
        # Saved as car_HHMMSS.jpg so results can be checked later (ignored by git).
        cv2.imwrite("car_" + time.strftime("%H%M%S") + ".jpg", gray)
        report(read_plate(gray))
    elif parked and distance_mm > EMPTY_MM:
        # The car has gone: wait for the next one.
        parked = False
        print("Bay empty - waiting for a car")
    time.sleep(0.1)