FROM alpine:latest

ENV TZ=Europe/Minsk
RUN ln -snf /usr/share/zoneinfo/$TZ /etc/localtime && echo $TZ > /etc/timezone

RUN apk update && \
  apk add --no-cache --update nodejs npm python3 make

# create installation directory
WORKDIR /opt

# copy sensor files
COPY temperature ./temperature-sensor
COPY co2 ./co2-sensor
COPY sound ./sound-sensor

# keep the container running in the background
RUN sleep infinity