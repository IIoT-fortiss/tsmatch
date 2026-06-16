"""
Copyright (C) 2021 fortiss GmbH
@author Erkan Karabulut – karabulut@fortiss.org
@version 1.0
A sensor driver that reads temperature and humidity from a DHT22 sensor.
Prints "<temperature> <humidity>" to stdout on successful reads only.
On transient read errors (common for DHT22) nothing is printed so the caller
keeps its last good value. Fatal errors exit non-zero so the caller can restart.
"""

import sys
import time

PIN_NUM = int(sys.argv[1]) if len(sys.argv) > 1 else 4

# ── Import libraries ──────────────────────────────────────────────────────────
try:
    import board
    import adafruit_dht
except Exception as e:
    sys.stderr.write("[DHT22] FATAL: cannot import adafruit libraries: {}\n".format(e))
    sys.stderr.write("[DHT22] Check that adafruit-circuitpython-dht and RPi.GPIO are installed.\n")
    sys.exit(1)

PIN_MAP = {
    4:  board.D4,
    17: board.D17,
    18: board.D18,
    22: board.D22,
    27: board.D27,
}

if PIN_NUM not in PIN_MAP:
    sys.stderr.write("[DHT22] FATAL: unsupported GPIO pin: {}\n".format(PIN_NUM))
    sys.exit(1)

# ── Initialise sensor ─────────────────────────────────────────────────────────
try:
    dht = adafruit_dht.DHT22(PIN_MAP[PIN_NUM], use_pulseio=False)
    sys.stderr.write("[DHT22] sensor initialised on GPIO{}\n".format(PIN_NUM))
except Exception as e:
    sys.stderr.write("[DHT22] FATAL: cannot initialise DHT22 on GPIO{}: {}\n".format(PIN_NUM, e))
    sys.exit(1)

# ── Read loop ─────────────────────────────────────────────────────────────────
consecutive_errors = 0
while True:
    try:
        temperature = dht.temperature
        humidity = dht.humidity
        if temperature is not None and humidity is not None:
            print("{:.2f} {:.2f}".format(temperature, humidity))
            sys.stdout.flush()
            consecutive_errors = 0
        else:
            sys.stderr.write("[DHT22] got None reading\n")
    except RuntimeError as e:
        consecutive_errors += 1
        sys.stderr.write("[DHT22] read error #{}: {}\n".format(consecutive_errors, e))
        if consecutive_errors >= 30:
            sys.stderr.write("[DHT22] FATAL: {} consecutive errors — check wiring on GPIO{}\n".format(
                consecutive_errors, PIN_NUM))
            sys.exit(1)
    except Exception as e:
        sys.stderr.write("[DHT22] FATAL: unexpected error: {}\n".format(e))
        sys.exit(1)
    time.sleep(2)
