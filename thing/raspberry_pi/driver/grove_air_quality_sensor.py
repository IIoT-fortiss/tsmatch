"""
Copyright (C) 2021 fortiss GmbH
@author Erkan Karabulut – karabulut@fortiss.org
@version 1.0
A sensor driver that reads data from Grove air quality sensor
"""

# source: https://wiki.seeedstudio.com/Grove-Air_Quality_Sensor_v1.3/

import time, sys, math
from grove.adc import ADC

__all__ = ["GroveAirQualitySensor"]

class GroveSensor:
    def __init__(self, channel):
        self.channel = channel
        self.adc = ADC()
    @property
    def sound(self):
        return self.adc.read(self.channel)

Grove = GroveSensor

def main():
    if len(sys.argv) < 2:
        print('Usage: {} adc_channel'.format(sys.argv[0]))
        sys.exit(1)

    sensor = GroveSensor(int(sys.argv[1]))
    print('Detecting air quality...')
    while True:
        print(format(sensor.sound))
        time.sleep(1)
        sys.stdout.flush()


if __name__ == '__main__':
    main()
