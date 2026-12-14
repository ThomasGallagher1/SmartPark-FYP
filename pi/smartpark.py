import re, subprocess, sys, time
import cv2

PLATES=["C1231", "C1232", "C1233", "C1234"]
TRIGGER_MM = 150
EMPTY_MM = 200
CLOSE_READINGS = 3

def ocr(img):

    ok, png = cv2.imencode(".png", img)
    out = subprocess.run(["tesseract", "stdin", "stdout", "--psm", "7", "-c", "tessedit_char_whitelist=ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"], input=png.tobytes(), capture_output=True)
    return re.sub(r"[^A-Z0-9]", "", out.stdout.decode())

def read_plate(gray):
    edges = cv2.dilate(cv2.Canny(cv2.GaussianBlur(gray, (5,5), 0), 50, 150), None)
    contours, _ = cv2.findContours(edges, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
    texts = []
    for c in contours:
        x, y, w, h = cv2.boundingRect(c)
        if w < 40 or h < 12 or not 2.5 < w / h < 6.5:
            continue
        m = h // 8 + 2
        crop = gray[y + m:y + h - m, x + m:x + w - m]
        if crop.size == 0 or crop.mean() < 100:
            continue
        crop = cv2.resize(crop, None, fx=60 / crop.shape[0], fy=60 / crop.shape[0])
        _, bw = cv2.threshold(crop, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        text = ocr(cv2.copyMakeBorder(bw, 30, 30, 30, 30, cv2.BORDER_CONSTANT, value=255))
        matches = [p for p in PLATES if len(text) >= 4 and text in p]
        if len(matches) == 1:
            return matches[0]
        if len(text) >= 4:
            texts.append(text)
    return max(texts, key=len) if texts else ""

def report(plate):
    if plate in PLATES:
        print("PLATE", plate, "- PERMIT OK")
    elif plate:
        print("PLATE", plate, "- NOT REGISTERED")
    else: 
        print("NO PLATE READ")

if len(sys.argv) > 1:
    img = cv2.imread(sys.argv[1], 0)
    if img is None:
        sys.exit("Can't open" + sys.argv[1])
    report(read_plate(img))
    sys.exit()

from gpiozero import DistanceSensor
from picamera2 import Picamera2

cam = Picamera2()
cam.configure(cam.create_still_configuration(main={"size": (4608, 2592)}))
cam.start()
time.sleep(2)
sensor = DistanceSensor(echo=27, trigger=17, max_distance=1)
print("Smart Park ready - waiting for a car")
parked = False
close = 0
while True:
    mm = sensor.distance * 1000 - 10
    close = close + 1 if mm < TRIGGER_MM else 0 
    if not parked and close >= CLOSE_READINGS:
        parked = True
        print("Car detected at", round(mm), "mm")
        cam.autofocus_cycle()
        gray = cv2.cvtColor(cam.capture_array()[:, :, :3], cv2.COLOR_RGB2GRAY)
        cv2.imwrite("car_" + time.strftime("%H%M%S") + ".jpg", gray)
        report(read_plate(gray))
    elif parked and mm > EMPTY_MM:
        parked = False
        print("Bay empty - waiting for a car")
    time.sleep(0.1)