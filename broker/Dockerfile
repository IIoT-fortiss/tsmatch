FROM alpine:3.18

# change local date time to Europe/Berlin
RUN apk add tzdata && \
    cp /usr/share/zoneinfo/Europe/Berlin /etc/localtime && \
    echo "Europe/Berlin" > /etc/timezone

# update. upgrade packages and install nodejs and npm
RUN apk update && \
    apk upgrade && \
    apk add --no-cache nano openrc build-base git openssl-dev c-ares-dev util-linux-dev libwebsockets-dev && \
    mkdir ./broker

WORKDIR /opt/broker

# create mosquitto user
RUN adduser -D mosquitto

# clone and build mosquitto with websockets feature (pinned to 2.0.18; 2.1+ requires cJSON)
RUN git clone --branch v2.0.18 --depth 1 https://github.com/eclipse/mosquitto.git && \
    cd mosquitto && \
    sed -i.bak s/WITH_WEBSOCKETS:=no/WITH_WEBSOCKETS:=yes/g config.mk && \
    sed -i.bak s/WITH_CJSON:=yes/WITH_CJSON:=no/g config.mk && \
    sed -i.bak s/WITH_DOCS:=yes/WITH_DOCS:=no/g config.mk && \
    make; exit 0 && \
    cd ..

COPY . .
RUN chmod +x entrypoint.sh

# expose broker TCP port
EXPOSE 1883
EXPOSE 9001

ENTRYPOINT [ "./entrypoint.sh" ]
