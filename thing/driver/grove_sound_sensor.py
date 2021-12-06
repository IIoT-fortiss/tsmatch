"""
Copyright (C) 2021 fortiss GmbH
@author Erkan Karabulut – karabulut@fortiss.org
@version 1.0
A sensor driver that reads data from Grove sound/noise sensor
"""

# source: https://wiki.seeedstudio.com/Grove-Sound_Sensor/

import math
import sys
import time
from grove.adc import ADC

class GroveSoundSensor:
    def __init__(self, channel):
        self.channel = channel
        self.adc = ADC()

    @property
    def sound(self):
        value = self.adc.read(self.channel)
        return value

Grove = GroveSoundSensor

def main():
    if len(sys.argv) < 2:
        print('Usage: {} adc_channel'.format(sys.argv[0]))
        sys.exit(1)

    sensor = GroveSoundSensor(int(sys.argv[1]))

    print('Detecting sound...')
    while True:
        print(format(sensor.sound))
        time.sleep(1)
        sys.stdout.flush()


if __name__ == '__main__':
    main()
