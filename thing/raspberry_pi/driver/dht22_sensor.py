"""
Copyright (C) 2021 fortiss GmbH
@author Erkan Karabulut – karabulut@fortiss.org
@version 1.0
A sensor driver that reads temperature and humidity from a DHT22 sensor.
Prints "<temperature> <humidity>" to stdout once per read cycle.
"""

import sys
import time
import board
import adafruit_dht

PIN_NUM = int(sys.argv[1]) if len(sys.argv) > 1 else 4

PIN_MAP = {
    4:  board.D4,
    17: board.D17,
    18: board.D18,
    22: board.D22,
    27: board.D27,
}

if PIN_NUM not in PIN_MAP:
    sys.stderr.write("Unsupported GPIO pin: {}\n".format(PIN_NUM))
    sys.exit(1)

dht = adafruit_dht.DHT22(PIN_MAP[PIN_NUM], use_pulseio=False)

while True:
    try:
        temperature = dht.temperature
        humidity = dht.humidity
        if temperature is not None and humidity is not None:
            print("{:.2f} {:.2f}".format(temperature, humidity))
            sys.stdout.flush()
    except RuntimeError as e:
        # DHT22 frequently fails reads — log to stderr, emit nothing to stdout
        # so the TypeScript side keeps its last known-good value instead of resetting to 0.
        sys.stderr.write("[DHT22] read error: {}\n".format(e))
    time.sleep(2)
