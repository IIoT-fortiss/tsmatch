FROM alpine:3.10

WORKDIR /opt/thing

# change local date time to Europe/Berlin
RUN apt-get install tzdata && \
    cp /usr/share/zoneinfo/Europe/Berlin /etc/localtime && \
    echo "Europe/Berlin" > /etc/timezone

# update. upgrade packages and install nodejs and npm
RUN apk update && \
    apk upgrade && \
    apk add --no-cache python make g++ nodejs npm

# copy sensor files
COPY . .

# install dependencies, build and run the application
RUN npm install && \
    npm run build

CMD npm start
