FROM alpine:3.12

# change local date time to Europe/Berlin
RUN apt-get install tzdata && \
    cp /usr/share/zoneinfo/Europe/Berlin /etc/localtime && \
    echo "Europe/Berlin" > /etc/timezone

RUN apk update && \
    apk upgrade && \
    apk add --no-cache nodejs npm sudo

WORKDIR /opt/tsmatchengine

COPY . .

RUN npm install && \
    npm run build

CMD npm run service
