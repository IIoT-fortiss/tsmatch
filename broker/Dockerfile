FROM alpine:3.8

WORKDIR /opt

# update. upgrade packages and install nodejs and npm
RUN apk update && \
    apk upgrade && \
    apk add --no-cache openrc mosquitto && \
    mkdir ./broker

COPY entrypoint.sh .
RUN chmod +x entrypoint.sh

# expose broker TCP port
EXPOSE 1883

ENTRYPOINT [ "./entrypoint.sh" ]
