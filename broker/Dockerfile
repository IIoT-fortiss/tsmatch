FROM alpine:3.12

WORKDIR /opt

# update. upgrade packages and install nodejs and npm
RUN apk update && \
    apk upgrade && \
    apk add --no-cache openrc mosquitto && \
    mkdir ./broker

# change local date time to Europe/Berlin
RUN apk add tzdata && \
    cp /usr/share/zoneinfo/Europe/Berlin /etc/localtime && \
    echo "Europe/Berlin" > /etc/timezone

COPY entrypoint.sh .
RUN chmod +x entrypoint.sh

# expose broker TCP port
EXPOSE 1883

ENTRYPOINT [ "./entrypoint.sh" ]
