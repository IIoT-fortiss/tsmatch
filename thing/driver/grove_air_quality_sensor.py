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
    sensorSoundSensor = GroveSensor(4)
    print('Detecting ...')
    while True:
        print(format(sensorSoundSensor.sound))
        time.sleep(1)
        sys.stdout.flush()


if __name__ == '__main__':
    main()
