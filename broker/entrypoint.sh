#!/bin/sh

# create a file with broker username and password
echo $BROKER_USERNAME':'$BROKER_PASSWORD >> passwordfile

# generate authentication with using authentication file
mosquitto_passwd -U passwordfile

# move the file to mosquitto base folder
mv passwordfile /etc/mosquitto/

# update mosquitto configurations to not to allow anonymous logins and enable authentication
if ! grep -Fxq "allow_anonymous false" /etc/mosquitto/mosquitto.conf
then
    echo "allow_anonymous false" >> /etc/mosquitto/mosquitto.conf
fi

if ! grep -Fxq "password_file /etc/mosquitto/passwordfile" /etc/mosquitto/mosquitto.conf
then
    echo "password_file /etc/mosquitto/passwordfile" >> /etc/mosquitto/mosquitto.conf
fi

# enable openrc for service related operations, e.g. restart mosquitto.service
mkdir /run/openrc
touch /run/openrc/softlevel

# start mosquitto
mosquitto -c /etc/mosquitto/mosquitto.conf

