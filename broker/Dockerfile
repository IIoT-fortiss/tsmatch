FROM alpine:3.18

# change local date time to Europe/Berlin
RUN apk add tzdata && \
    cp /usr/share/zoneinfo/Europe/Berlin /etc/localtime && \
    echo "Europe/Berlin" > /etc/timezone

RUN apk update && \
    apk upgrade && \
    apk add --no-cache nano openrc build-base git cmake openssl-dev c-ares-dev util-linux-dev linux-headers && \
    mkdir ./broker

WORKDIR /opt/broker

RUN adduser -D mosquitto

# build libwebsockets with LWS_WITH_EXTERNAL_POLL so mosquitto WebSocket
# connections stay alive (Alpine's packaged libwebsockets omits this flag)
RUN git clone --depth 1 --branch v4.3.3 https://github.com/warmcat/libwebsockets.git && \
    mkdir -p libwebsockets/build && \
    cd libwebsockets/build && \
    cmake .. \
        -DLWS_WITH_EXTERNAL_POLL=ON \
        -DLWS_WITHOUT_TESTAPPS=ON \
        -DLWS_WITHOUT_EXTENSIONS=ON \
        -DLWS_WITH_SSL=ON && \
    make -j$(nproc) install && \
    cd ../..

# clone and build mosquitto against the custom libwebsockets (pinned to 2.0.18; 2.1+ requires cJSON)
RUN git clone --branch v2.0.18 --depth 1 https://github.com/eclipse/mosquitto.git && \
    cd mosquitto && \
    sed -i.bak s/WITH_WEBSOCKETS:=no/WITH_WEBSOCKETS:=yes/g config.mk && \
    sed -i.bak s/WITH_CJSON:=yes/WITH_CJSON:=no/g config.mk && \
    sed -i.bak s/WITH_DOCS:=yes/WITH_DOCS:=no/g config.mk && \
    make; exit 0 && \
    cd ..

COPY . .
RUN chmod +x entrypoint.sh

EXPOSE 1883
EXPOSE 9001

ENTRYPOINT [ "./entrypoint.sh" ]
