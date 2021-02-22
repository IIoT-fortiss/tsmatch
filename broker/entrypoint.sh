#!/bin/sh

# build mosquitto with websockets feature
cd mosquitto && make install

# create a file with broker username and password
# echo $BROKER_USERNAME':'$BROKER_PASSWORD >> passwordfile

# generate authentication with using authentication file
# mosquitto_passwd -U passwordfile

# move the file to mosquitto base folder
mkdir /etc/mosquitto/
# mv passwordfile /etc/mosquitto/

# update mosquitto configurations to not to allow anonymous logins and enable authentication
mv /opt/broker/mosquitto.conf /etc/mosquitto/mosquitto.conf

# create mosquitto user

# start mosquitto
/usr/local/sbin/mosquitto -c /etc/mosquitto/mosquitto.conf
