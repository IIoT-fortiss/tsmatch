FROM alpine:3.10

WORKDIR /opt/thing

# change local date time to Europe/Berlin
RUN apk add tzdata && \
    cp /usr/share/zoneinfo/Europe/Berlin /etc/localtime && \
    echo "Europe/Berlin" > /etc/timezone

# update. upgrade packages and install nodejs and npm
RUN apk update && \
    apk upgrade && \
    apk add --no-cache linux-headers python3 py3-pip python3-dev make g++ nodejs npm curl sudo bash git && \
    pip3 install setuptools wheel pyserial adafruit-io

# install grove sensors' (air quality and sound) drivers
RUN git clone https://github.com/Seeed-Studio/grove.py && \
    cd grove.py && \
    pip3 install .

# copy sensor files
COPY .. .

# install dependencies, build and run the application
RUN npm install && \
    npm run build

CMD npm start
