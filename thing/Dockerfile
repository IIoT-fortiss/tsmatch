FROM alpine:3.10

WORKDIR /opt/thing

# change local date time to Europe/Berlin
RUN apk add tzdata && \
    cp /usr/share/zoneinfo/Europe/Berlin /etc/localtime && \
    echo "Europe/Berlin" > /etc/timezone

# update. upgrade packages and install nodejs and npm
RUN apk update && \
    apk upgrade && \
    apk add --no-cache python python3-pip make g++ nodejs npm && \
    pip3 install setuptools wheel pyserial adafruit-io
# copy sensor files
COPY . .

# install dependencies, build and run the application
RUN npm install && \
    npm run build

CMD npm start
