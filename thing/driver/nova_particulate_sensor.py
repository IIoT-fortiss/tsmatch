import serial
import time
from ADAfruit_IO import Client

ser = serial.Serial('/dev/ttyUSB0')


class NovaAirQualitySensor:
    # taken from official raspberry pi tutorials: // https://www.raspberrypi.org/app/uploads/2019/07/carbon.png
    def air_quality(self):
        while True:
            data = []
            for index in range(0, 10):
                datum = ser.read()
                data.append(datum)

            pmtwofive = int.from_bytes(b''.join(data[2:4]), byteorder='little') / 10
            pmten = int.from_bytes(b''.join(data[2:4]), byteorder='little') / 10
            print(pmtwofive)
            print(pmten)
            return pmtwofive


def main():
    sensor = NovaAirQualitySensor()

    print('Detecting air quality with nova sensor...')
    while True:
        print(format(sensor.air_quality))
        time.sleep(1)
        sys.stdout.flush()


if __name__ == '__main__':
    main()
