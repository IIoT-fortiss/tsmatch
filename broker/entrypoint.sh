#!/bin/sh

# create a file with broker username and password
echo $BROKER_USERNAME':'$BROKER_PASSWORD >> authentication.txt

# generate authentication with using authentication file
mosquitto_passwd -U authentication.txt

# move the file to mosquitto base folder
mv authentication.txt /etc/mosquitto/

# update mosquitto configurations to not to allow anonymous logins and enable authentication
echo "allow_anonymous false" >> /etc/mosquitto/mosquitto.conf
echo "password_file /etc/mosquitto/authentication.txt" >> /etc/mosquitto/mosquitto.conf

# enable openrc for service related operations, e.g. restart mosquitto.service
mkdir /run/openrc
touch /run/openrc/softlevel

# restart mosquitto to enable authentication
mosquitto

