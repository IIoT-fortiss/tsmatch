# IoT Thing

An implementation of an IoT Thing that consists of an RPI and 5 physical sensors; temperature, humidity, air quality, sound and particulate.

Sensors:
- [AdaFruit DHT22 Temperature + Humidity Sensor](https://www.adafruit.com/product/385) - Pin 22
- [Seed Studio sound sensor](https://www.conrad.de/de/p/seeed-studio-101020023-sound-sensor-1-st-1369545.html) - Analog input
- [Nova SDS011 air particulate matter sensor](https://www.berrybase.de/en/nova-fitness-sds011-feinstaub-sensor-inkl.-usb-adapter) - Analog input
- [Grove v1.3 air quality sensor](https://wiki.seeedstudio.com/Grove-Air_Quality_Sensor_v1.3/) - Analog input

## Prerequisites
- Docker
- Set environment variables inside [.env](.env) file

## How to run?
Two scripts are provided to start and stop the matchmaking module.

To start:
```
chmod +x start_thing.sh
./start_thing.sh
```
To stop:
```
chmod +x stop_thing.sh
./stop_thing.sh
```
