"""
Copyright (C) 2021 fortiss GmbH
@author Erkan Karabulut – karabulut@fortiss.org
@version 1.0
A sensor driver that reads data from nova particulate sensor
"""

# source: https://www.raspberrypi.org/app/uploads/2019/07/carbon.png

import serial
import time
import sys
from Adafruit_IO import Client

ser = serial.Serial('/dev/ttyUSB0')


class NovaAirQualitySensor:
    # taken from official raspberry pi tutorials: // https://www.raspberrypi.org/app/uploads/2019/07/carbon.png
    def air_quality(self):
        data = []
        for index in range(0, 10):
            datum = ser.read()
            data.append(datum)

        pmtwofive = int.from_bytes(b''.join(data[2:4]), byteorder='little') / 10
        return pmtwofive


def main():
    sensor = NovaAirQualitySensor()

    print('Detecting air quality with nova sensor...')
    while True:
        print(format(sensor.air_quality()))
        time.sleep(1)
        sys.stdout.flush()


if __name__ == '__main__':
    main()
